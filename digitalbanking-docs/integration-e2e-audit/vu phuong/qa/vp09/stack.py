"""Dedicated VP-09 stack; credentials never enter repository artifacts."""
import base64
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess
import time
import requests

ROOT = Path(__file__).resolve().parents[5]
HERE = Path(__file__).resolve().parent


def command(args, **kwargs):
    return subprocess.check_output(args, text=True, stderr=subprocess.PIPE, **kwargs).strip()


class Stack:
    def __init__(self, state):
        self.state = Path(state).resolve()
        assert ROOT not in self.state.parents and self.state != ROOT
        self.state.mkdir(mode=0o700, parents=True, exist_ok=True)
        path = self.state / 'config.json'
        if path.exists():
            self.config = json.loads(path.read_text())
        else:
            keys = ['APP_QA_PASSWORD', 'QA_SMS_TOKEN', 'DB_APP_PASSWORD', 'DB_MIGRATION_PASSWORD', 'POSTGRES_SUPERUSER_PASSWORD']
            values = {key: secrets.token_urlsafe(32) for key in keys}
            values.update({key: base64.b64encode(secrets.token_bytes(32)).decode() for key in ['APP_PII_AES_KEY_BASE64', 'APP_HMAC_KEY_BASE64']})
            self.config = {'project': 'banking-qa-vp09-' + secrets.token_hex(4), 'secrets': values}
            path.write_text(json.dumps(self.config));path.chmod(0o600)
        self.project = self.config['project']
        assert self.project.startswith('banking-qa-vp09-')
        self.a = self.project + '-backend-1';self.b = self.project + '-backend-b'
        jar = ROOT / 'digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar'
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(('APP_', 'DB_', 'QA_', 'POSTGRES_', 'SPRING_', 'COMPOSE_', 'BACKEND_', 'VP09_'))}
        self.env.update(self.config['secrets'], VP09_JAR=str(jar), VP09_JAVA_IMAGE='cloude-vp01-backend:bdee2c9',
                        BACKEND_PORT='18190', POSTGRES_PORT='15534', QA_SMS_PORT='18191', APP_COOKIE_SECURE='false',
                        APP_CORS_ALLOWED_ORIGINS='http://127.0.0.1:5189', APP_VERSION=command(['git','rev-parse','HEAD'],cwd=ROOT))
        be = ROOT / 'digitalbanking-backend'
        self.compose = ['docker','compose','-p',self.project,'--env-file','/dev/null','-f',str(be/'compose.yaml'),'-f',str(be/'compose.qa.yaml'),'-f',str(HERE/'compose.yaml')]
        self.runtime = {'project': self.project,'sourceSha':self.env['APP_VERSION'],'jarSha256':hashlib.sha256(jar.read_bytes()).hexdigest(),
                        'ports':{'backendA':18190,'backendB':18192,'postgres':15534,'sms':18191,'proxy':18193,'frontend':5189}}

    def up(self):
        command(self.compose+['up','--no-build','--pull','never','--wait','--wait-timeout','120'],env=self.env,cwd=ROOT)
        self.health(18190)
        image = command(['docker','inspect','--format','{{.Image}}',self.a]);self.runtime['imageId']=image
        env_file=self.state/'backend-b.env'
        env_file.write_text('\n'.join(json.loads(command(['docker','inspect','--format','{{json .Config.Env}}',self.a])))+'\n');env_file.chmod(0o600)
        command(['docker','create','--name',self.b,'--label','qa.task=VP-09','--network',self.project+'_banking-net',
                 '--env-file',str(env_file),'-p','127.0.0.1:18192:8080','-v',self.env['VP09_JAR']+':/vp09/app.jar:ro',
                 '--entrypoint','java',image,'-jar','/vp09/app.jar'])
        (self.state/'runtime.json').write_text(json.dumps(self.runtime,indent=2)+'\n')

    def health(self, port):
        until=time.monotonic()+100
        while time.monotonic()<until:
            try:
                r=requests.get(f'http://127.0.0.1:{port}/actuator/health',timeout=2)
                if r.status_code==200 and r.json().get('status')=='UP':return
            except requests.RequestException:pass
            time.sleep(.3)
        raise AssertionError('Backend health did not become UP')

    def start(self, name):
        command(['docker','start',name]);self.health(18190 if name==self.a else 18192)

    def down(self):
        subprocess.run(['docker','unpause',self.a],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        subprocess.run(['docker','rm','-f',self.b],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        command(self.compose+['down','--timeout','5'],env=self.env,cwd=ROOT)

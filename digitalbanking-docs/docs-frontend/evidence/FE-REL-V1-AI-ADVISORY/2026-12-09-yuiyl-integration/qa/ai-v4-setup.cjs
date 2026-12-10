const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto'),cp=require('child_process');
const root='C:/Users/ADMIN/.codex/worktrees/ai-v4-integration/cloude';
const dir=path.join(os.tmpdir(),'cloude-ai-v4-20261209');fs.mkdirSync(dir,{recursive:true});
const password=crypto.randomBytes(24).toString('hex'),token=crypto.randomBytes(24).toString('hex');
fs.writeFileSync(path.join(dir,'secrets.json'),JSON.stringify({password,token}));
fs.writeFileSync(path.join(dir,'qa.env'),`APP_QA_PASSWORD=${password}\nQA_SMS_TOKEN=${token}\nBACKEND_PORT=18390\nPOSTGRES_PORT=15742\nQA_SMS_PORT=18391\nAPP_CORS_ALLOWED_ORIGINS=http://localhost:5194\nAPP_LIMIT_POLICY_MAX_PER_TRANSACTION=50000000.00\nAPP_LIMIT_POLICY_MAX_DAILY=100000000.00\n`);
fs.writeFileSync(path.join(dir,'provider.py'),`import http.server,json,time
state={'score':0.9,'http':200,'delay':0,'invalid':False,'calls':0}
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_POST(self):
  data=json.loads(self.rfile.read(int(self.headers.get('Content-Length','0'))) or b'{}')
  if self.path=='/_mode':
   state.update({k:v for k,v in data.items() if k in ['score','http','delay','invalid']})
   self.send_response(200);self.end_headers();self.wfile.write(json.dumps({'calls':state['calls']}).encode());return
  state['calls']+=1;mode=state.copy();time.sleep(mode['delay'])
  self.send_response(mode['http']);self.send_header('Content-Type','application/json');self.end_headers()
  try:self.wfile.write(json.dumps({'answers':{}} if mode['invalid'] else {'answers':{'suspicious_transfer':{'type':'noul','noul':mode['score']}}}).encode())
  except BrokenPipeError:pass
http.server.ThreadingHTTPServer(('0.0.0.0',8445),Handler).serve_forever()
`);
const q=p=>(p.replaceAll('\\','/'));
fs.writeFileSync(path.join(dir,'override.yaml'),`services:
  backend:
    image: cloude-vp01-backend:bdee2c9
    entrypoint: ["java", "-Xmx512m", "-jar", "/qa/app.jar"]
    volumes:
      - ${q(root+'/digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar')}:/qa/app.jar:ro
    ports:
      - "127.0.0.1:18485:8445"
    environment:
      APP_QA_ADVISORY_DEMO: "true"
      APP_QA_ADVISORY_THIRD_CUSTOMER: "true"
      APP_QA_ADVISORY_HISTORY_FIXTURE: "true"
      APP_TRANSFER_ADVISORY_ENABLED: "true"
      APP_TRANSFER_ADVISORY_SCENARIOS_ENABLED: "true"
      APP_TRANSFER_ADVISORY_BUDGET_MILLIS: "4500"
      APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED: "true"
      APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL: "http://127.0.0.1:8445"
      APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY: "synthetic-provider-double"
      APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL: "synthetic-model"
      APP_TRANSFER_ADVISORY_SYSTEM_ONE_FALLBACK_MODELS: ""
      APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS: "4"
  provider:
    image: python:3.12-alpine
    network_mode: "service:backend"
    command: ["python", "/qa/provider.py"]
    volumes:
      - ${q(path.join(dir,'provider.py'))}:/qa/provider.py:ro
`);
const args=['compose','-p','cloude-ai-v4-20261209','--env-file',path.join(dir,'qa.env'),'-f',root+'/digitalbanking-backend/compose.yaml','-f',root+'/digitalbanking-backend/compose.qa.yaml','-f',path.join(dir,'override.yaml'),'up','-d','--wait','--no-build'];
const r=cp.spawnSync('docker',args,{stdio:'inherit'});process.exitCode=r.status;

#!/usr/bin/env python3
"""Real Chrome optional national ID and canonical Account status lifecycle on an isolated PostgreSQL stack."""
import argparse,hashlib,json,os,socket,subprocess,tempfile,time,urllib.request
from pathlib import Path
from datetime import datetime,timezone
HERE=Path(__file__).resolve().parent;QA=HERE.parent;ROOT=HERE.parents[4]
def main():
 os.umask(0o077);parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('output',type=Path);args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=False)
 private=Path(tempfile.mkdtemp(prefix='cloude-vp27-'));state=private/'state';log=private/'run.log';jar=ROOT/'digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar'
 report={'status':'FAIL','startedAtUtc':datetime.now(timezone.utc).isoformat(),'sourceSha':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'jarSha256':hashlib.sha256(jar.read_bytes()).hexdigest()};vite=None
 env=os.environ|{'VITE_API_MODE':'api','VITE_ENABLE_MOCKS':'false','VITE_API_BASE_URL':'/api/v1','API_PROXY_TARGET':'http://127.0.0.1:18190','VITE_QA_ROLE_EXACT_ID':'false','PYTHONDONTWRITEBYTECODE':'1'}
 print('Private logs:',private,flush=True)
 with log.open('w') as sink:
  try:
   for port in (18190,15534,18191,5189):
    with socket.socket() as probe:
     probe.settimeout(.2)
     if probe.connect_ex(('127.0.0.1',port))==0:raise RuntimeError('QA port already in use')
   subprocess.run(['python3.12',str(QA/'vp03/stack.py'),'up',str(state),'--jar',str(jar),'--image','cloude-vp01-backend:bdee2c9','--limit-writes','--trusted-devices'],env=env,stdout=sink,stderr=subprocess.STDOUT,check=True)
   vite=subprocess.Popen(['node','node_modules/vite/bin/vite.js','--mode','development','--host','localhost','--port','5189','--strictPort'],cwd=ROOT/'digitalbanking-frontend',env=env,stdout=sink,stderr=subprocess.STDOUT)
   deadline=time.monotonic()+30
   while True:
    try:
     with urllib.request.urlopen('http://localhost:5189/login',timeout=2) as response:assert response.status==200
     break
    except OSError:
     if time.monotonic()>deadline or vite.poll() is not None:raise RuntimeError('Vite unavailable')
     time.sleep(.2)
   result=subprocess.run(['node',str(HERE/'browser.mjs'),str(state),str(args.output/'observations')],env=env,stdout=sink,stderr=subprocess.STDOUT,timeout=480)
   report['exitCode']=result.returncode;report['status']='PASS' if result.returncode==0 else 'FAIL'
  except Exception as failure:report['errorType']=type(failure).__name__
  finally:
   if vite is not None:
    vite.terminate()
    try:vite.wait(timeout=10)
    except subprocess.TimeoutExpired:vite.kill();vite.wait(timeout=5)
   if (state/'runtime.json').exists():
    runtime=json.loads((state/'runtime.json').read_text());report['runtime']=runtime
    subprocess.run(['docker','logs',runtime['project']+'-backend-1'],env=env,stdout=sink,stderr=subprocess.STDOUT)
    result=subprocess.run(['python3.12',str(QA/'vp03/stack.py'),'down',str(state)],env=env,stdout=sink,stderr=subprocess.STDOUT);report['cleanupExitCode']=result.returncode
    if result.returncode:report['status']='FAIL'
   report['finishedAtUtc']=datetime.now(timezone.utc).isoformat();report['privateLogSha256']=hashlib.sha256(log.read_bytes()).hexdigest()
   if (state/'config.json').exists():
    secrets=json.loads((state/'config.json').read_text())['secrets']
    for artifact in args.output.rglob('*.json'):
     assert not any(value in artifact.read_text() for value in secrets.values()),'Private value in evidence'
   (args.output/'run.json').write_text(json.dumps(report,indent=2)+'\n')
 print(report['status'],report.get('exitCode'),flush=True);raise SystemExit(0 if report['status']=='PASS' else 1)
if __name__=='__main__':main()

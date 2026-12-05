#!/usr/bin/env python3
"""Crash/restart real VP-09 JVMs; scheduler is never invoked by the harness."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hashlib
import json
from pathlib import Path
import socket
import subprocess
import sys
import threading
import time
import uuid
import requests
from stack import Stack, ROOT, HERE, command
from db import Database, quote

state,output=map(lambda p:Path(p).resolve(),sys.argv[1:3])
output.mkdir(); stack=Stack(state);db=Database(stack)
report={'startedAt':datetime.now(timezone.utc).isoformat(),'assertions':[],'timeline':[],'status':'Running','mode':'precommit-crash' if '--crash-before-commit' in sys.argv else 'fixture-probe' if '--fixture-probe' in sys.argv else 'full'}
pool=ThreadPoolExecutor(max_workers=5);server=None;vite=None
sessions={};intents={}


def write(name,value):
    (output/name).write_text(json.dumps(value,indent=2)+'\n')


def event(name,**fields):
    report['timeline'].append({'at':datetime.now(timezone.utc).isoformat(),'event':name,**fields})
    write('progress.json',report)
    print(name,flush=True)


def check(name,condition):
    report['assertions'].append({'id':name,'status':'Pass' if condition else 'Fail'})
    assert condition,name


def wait(test,timeout=85):
    until=time.monotonic()+timeout
    while time.monotonic()<until:
        try:value=test()
        except requests.RequestException:value=False
        if value:return value
        time.sleep(.15)
    raise AssertionError('Expected QA condition was not observed within test observation bound')


def request(session,path,method='GET',body=None,headers=None,port=18190,timeout=25):
    r=session.request(method,f'http://127.0.0.1:{port}/api/v1'+path,json=body,headers=headers,timeout=timeout)
    return r


def login():
    session=requests.Session()
    response=request(session,'/auth/login','POST',{'username':'qa-sender','password':stack.config['secrets']['APP_QA_PASSWORD'],'deviceFingerprint':str(uuid.uuid4())})
    assert response.status_code==202,'Login must request OTP'
    corr=response.headers['X-Correlation-ID'].split(',')[0]
    def mailbox():
        messages=requests.get('http://127.0.0.1:18191/messages?destination=0900000011',headers={'X-QA-SMS-Token':stack.config['secrets']['QA_SMS_TOKEN']},timeout=3).json()
        return next((m['otp'] for m in messages if m['type']=='OTP' and m['correlationId']==corr),None)
    code=wait(mailbox,15)
    verified=request(session,'/auth/otp/verify','POST',{'challengeId':response.json()['challenge']['challengeId'],'otp':code})
    assert verified.status_code==200,'OTP verification must succeed'
    session_info=request(session,'/auth/session').json()
    return session,session_info['session']['csrfToken']


def intent(name):
    correlation='vp09-'+name+'-'+uuid.uuid4().hex[:10]
    value={'correlation':correlation,'key':str(uuid.uuid4()),'body':{'sourceAccountId':source,'destination':{'accountNumber':'000000000012'},'amount':'2000.00','currency':'VND','description':'VP-09 '+name}}
    intents[name]=value;return value


def post(value,port=18190):
    session,csrf=sessions['sender']
    return request(session,'/transfers','POST',value['body'],{'X-CSRF-Token':csrf,'Idempotency-Key':value['key'],'X-Correlation-ID':value['correlation']},port,timeout=220)


def snap(name,value):
    data=db.snapshot(value['correlation']);write(name+'.json',data);return data


def replay(value,expected=201,original=None):
    r=post(value)
    check('Replay '+value['correlation'].split('-')[1],r.status_code==expected and (expected!=201 or r.headers.get('Idempotent-Replayed')=='true'))
    if original is not None:check('Replay exact stored bytes',r.content==original)
    return r


def no_money(before,after):
    check('No partial money or ledger '+str(after['transfer']['id']),before['accounts']==after['accounts'] and not after['ledger'] and after['movement']==0 and not after['usage'] and after['outbox']==0)


def completed(before,after):
    from decimal import Decimal as D
    check('One balanced pair '+str(after['transfer']['id']),after['transfer']['status']=='COMPLETED' and len(after['ledger'])==2
          and [e['side'] for e in after['ledger']]==['DEBIT','CREDIT'] and all(e['amount']=='2000.00' for e in after['ledger'])
          and after['movement']==1 and len(after['usage'])==1 and after['usage'][0]['count']==1 and after['outbox']==1
          and after['idempotency']=={'status':'COMPLETED','http':201} and after['reservation']['state']=='SETTLED')
    for col in ['available_balance','ledger_balance']:
        check('Conserved '+col+' '+str(after['transfer']['id']),sum(D(a[col]) for a in before['accounts'])==sum(D(a[col]) for a in after['accounts']) and all(D(a[col])>=0 for a in after['accounts']))
    check('C1 exactly once '+str(after['transfer']['id']),[r['action'] for r in after['audit']]==['TRANSFER_CREATED','TRANSFER_COMPLETED'])


def crash_after_t1(name,key=730091):
    value=intent(name);holder=db.holder(key);table=db.gate(value['correlation'],'claim',key)
    future=pool.submit(post,value)
    try:
        wait(lambda:db.blocked(key),10)
        before=snap(name+'-before-kill',value)
        check('Durable T1 before JVM kill '+name,before['transfer']['state']=='IDLE' and before['idempotency']['status']=='RECEIVED' and not before['ledger'])
        event('KILL_AFTER_T1',case=name,container=stack.a,transfer=before['transfer']['id'])
        command(['docker','kill','--signal','KILL',stack.a])
    finally:
        db.release(holder);db.drop_gate(table)
    try:future.result(timeout=4)
    except requests.RequestException:pass
    return value,before


def await_terminal(value,state='COMPLETED',timeout=90):
    def observed():
        rows=db.transfer(value['correlation'])
        return rows and rows[0]['status']==state
    wait(observed,timeout)
    event('SCHEDULER_TERMINAL',correlation=value['correlation'],status=state)


def fault_pending(value):
    db.sql(f'''CREATE FUNCTION vp09.reject_claim() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF NEW.correlation_id={quote(value['correlation'])} AND NEW.attempt_state='CLAIMED' THEN
      RAISE EXCEPTION 'VP09 direct handoff fixture stop' USING ERRCODE='55P03';END IF;RETURN NEW;END $$;
      CREATE TRIGGER vp09_stop BEFORE UPDATE ON banking.transfer FOR EACH ROW EXECUTE FUNCTION vp09.reject_claim();''')
    try:
        response=post(value);durable=bool(db.transfer(value['correlation']))
        entry={'correlation':value['correlation'],'http':response.status_code,'code':response.json().get('code'),'durableT1':durable}
        report.setdefault('fixtureResponses',[]).append(entry);write('progress.json',report)
        check('Fixture durable T1 '+value['correlation'].split('-')[1],response.status_code>=500 and durable)
    finally:db.sql('DROP TRIGGER vp09_stop ON banking.transfer;DROP FUNCTION vp09.reject_claim();')



def bad_basis(missing,mismatch):
    db.sql(f'''CREATE FUNCTION vp09.bad_basis() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF NEW.correlation_id={quote(missing['correlation'])} THEN NEW.recovery_t1_policy:=NULL;NEW.recovery_t1_date:=NULL;
      ELSIF NEW.correlation_id={quote(mismatch['correlation'])} AND NEW.recovery_t1_date IS NOT NULL THEN NEW.recovery_t1_policy:='vp09-invalid-policy';END IF;RETURN NEW;END $$;
      CREATE TRIGGER vp09_bad_basis BEFORE INSERT OR UPDATE ON banking.transfer FOR EACH ROW EXECUTE FUNCTION vp09.bad_basis();''')



def crash_before_commit():
    value=intent('precommit');holder=db.holder(730093);table=db.gate(value['correlation'],'audit',730093)
    future=pool.submit(post,value)
    try:
        blocked=wait(lambda:db.blocked(730093),12);before=snap('precommit-before-kill',value)
        old_pid=int(command(['docker','inspect','--format','{{.State.Pid}}',stack.a]))
        event('SIGKILL_JVM_BEFORE_T2_COMMIT',oldPid=old_pid,backendPid=blocked[0]['pid'])
        command(['docker','kill','--signal','KILL',stack.a])
    finally:db.release(holder);db.drop_gate(table)
    try:future.result(timeout=8)
    except requests.RequestException:pass
    starts=[pool.submit(stack.start,name) for name in [stack.a,stack.b]]
    for f in starts:f.result(timeout=110)
    new_pid=int(command(['docker','inspect','--format','{{.State.Pid}}',stack.a]))
    check('Actual precommit JVM death and fresh process',new_pid>0 and new_pid!=old_pid)
    event('JVM_RESTARTED_AFTER_PRECOMMIT_CRASH',newPid=new_pid)
    after=snap('precommit-after-restart',value);no_money(before,after)
    check('Unknown precommit outcome stays pending',after['transfer']['status']=='PENDING' and after['transfer']['state'] in ['CLAIMED','MANUAL'])
    wait(lambda:db.transfer(value['correlation'])[0]['attemptState']=='MANUAL',205)
    after=snap('precommit-after-natural-expiry',value);no_money(before,after)
    check('Fresh schedulers quarantine expired direct claim',after['transfer']['status']=='PENDING' and after['transfer']['state']=='MANUAL' and after['transfer']['epoch']==1 and after['transfer']['count']==0)
    replay(value,409);event('PRECOMMIT_CRASH_VERIFIED')

def main():
    global source,server,vite
    stack.up();write('runtime.json',stack.runtime);wait(lambda:db.value("SELECT to_json(count(*)) FROM banking.app_user WHERE username LIKE 'qa-%';")>=6,30);db.install();event('QA_A_HEALTHY',runtime=stack.runtime)
    sessions['sender']=login()
    source=str(db.value("SELECT to_json(account_id::text) FROM banking.account WHERE account_no_last4='0011';"))
    if '--crash-before-commit' in sys.argv:
        crash_before_commit();report['status']='Completed';return
    if '--fixture-probe' in sys.argv:
        missing=intent('missing');mismatch=intent('mismatch');bad_basis(missing,mismatch)
        try:
            for value in [missing,mismatch]:fault_pending(value);snap(value['correlation'].split('-')[1]+'-fixture',value)
        finally:db.sql('DROP TRIGGER vp09_bad_basis ON banking.transfer;DROP FUNCTION vp09.bad_basis();')
        report['status']='Completed';return
    first,before=crash_after_t1('startup')
    # Both actual JVMs start on the same durable database and compete through the real scheduler.
    event('BOOT_TWO_JVMS',containers=[stack.a,stack.b])
    starts=[pool.submit(stack.start,name) for name in [stack.a,stack.b]]
    for future in starts:future.result(timeout=110)
    instances=[]
    for name in [stack.a,stack.b]:
        node=json.loads(command(['docker','inspect',name]))[0];env=dict(e.split('=',1) for e in node['Config']['Env'])
        instances.append({'name':name,'containerId':node['Id'],'imageId':node['Image'],'startedAt':node['State']['StartedAt'],'pid':node['State']['Pid'],
          'network':{k:v['IPAddress'] for k,v in node['NetworkSettings']['Networks'].items()},
          'configuration':{k:env.get(k) for k in ['APP_TRANSFER_RECOVERY_ENABLED','APP_NOTIFICATION_WORKER_ENABLED','DB_HOST','DB_APP_USER','APP_VERSION','SPRING_PROFILES_ACTIVE']}})
    write('instances-observed.json',instances)
    await_terminal(first);after=snap('startup-after',first);completed(before,after)
    check('One recovery claim across two processes',after['transfer']['count']==1 and len([t for t in after['trace'] if t['state']=='CLAIMED'])==1)
    replay(first)
    # B stays running: this recovery must be periodic polling, not another bootstrap.
    periodic,before=crash_after_t1('periodic')
    event('WAIT_REAL_PERIODIC_SCAN',container=stack.b)
    await_terminal(periodic);after=snap('periodic-after',periodic);completed(before,after)
    check('Periodic scheduler claimed once',after['transfer']['count']==1)
    stack.start(stack.a);replay(periodic)

    # Freeze a real JVM at the final T2 audit INSERT, sever its DB connection, then wait real lease + scan.
    stale=intent('stale');holder=db.holder(730092);table=db.gate(stale['correlation'],'audit',730092)
    future=pool.submit(post,stale)
    try:
        blocked=wait(lambda:db.blocked(730092),12);before=snap('stale-before-pause',stale)
        check('Claim committed before uncommitted T2',before['transfer']['state']=='CLAIMED' and before['transfer']['epoch']==1)
        command(['docker','pause',stack.a]);event('JVM_PAUSED_BEFORE_T2_COMMIT',backendPid=blocked[0]['pid'])
        db.sql(f"SELECT pg_terminate_backend({int(blocked[0]['pid'])});")
        event('T2_CONNECTION_TERMINATED_WHILE_JVM_PAUSED')
    finally:db.release(holder);db.drop_gate(table)
    wait(lambda:db.transfer(stale['correlation'])[0]['attemptState']=='MANUAL',205)
    event('B_QUARANTINED_EXPIRED_LEASE',transfer=before['transfer']['id'])
    after=snap('stale-after-owner-loss',stale);no_money(before,after)
    command(['docker','unpause',stack.a]);event('STALE_JVM_RESUMED')
    try:future.result(timeout=25)
    except requests.RequestException:pass
    again=snap('stale-after-old-jvm-resumed',stale);no_money(before,again)
    check('Stale process cannot terminalize',again['transfer']['state']=='MANUAL' and again['transfer']['status']=='PENDING' and again['transfer']['epoch']==1)
    replay(stale,409)

    # Missing/mismatched proof is injected in T1, never patched afterwards to manufacture a successful recovery.
    missing=intent('missing');mismatch=intent('mismatch')
    bad_basis(missing,mismatch)
    try:
        for value in [missing,mismatch]:fault_pending(value)
    finally:db.sql('DROP TRIGGER vp09_bad_basis ON banking.transfer;DROP FUNCTION vp09.bad_basis();')
    for value in [missing,mismatch]:
        before=snap(value['correlation'].split('-')[1]+'-before-scan',value)
        wait(lambda:db.transfer(value['correlation'])[0]['attemptState']=='MANUAL',90)
        after=snap(value['correlation'].split('-')[1]+'-after-scan',value);no_money(before,after);replay(value,409)
        event('UNSAFE_EVIDENCE_QUARANTINED',case=value['correlation'].split('-')[1])
    read_error=intent('readerror');db.sql('REVOKE SELECT ON banking.ledger_entry FROM banking_app;')
    try:
        fault_pending(read_error);before=snap('read-error-before',read_error)
        wait(lambda:db.transfer(read_error['correlation'])[0]['attemptState']=='MANUAL',90)
    finally:db.sql('GRANT SELECT ON banking.ledger_entry TO banking_app;')
    after=snap('read-error-after',read_error);no_money(before,after);replay(read_error,409);event('READ_ERROR_FAIL_CLOSED')

    # The browser loses the response only after this proxy has observed a real committed 201.
    done=threading.Event();proxy_failures=[]
    class Proxy(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):self.forward()
        def do_POST(self):self.forward()
        def forward(self):
            body=self.rfile.read(int(self.headers.get('Content-Length','0')))
            headers={k:v for k,v in self.headers.items() if k.lower() not in ['host','connection','content-length','accept-encoding']}
            response=requests.request(self.command,'http://127.0.0.1:18190'+self.path,data=body,headers=headers,timeout=35)
            if self.command=='POST' and self.path=='/api/v1/transfers' and response.status_code==201 and not done.is_set():
                done.set();corr=response.json()['correlationId'];value={'correlation':corr}
                write('lost-response-committed.json',db.snapshot(corr));event('201_COMMITTED_BEFORE_RESPONSE_DROP',reference=response.json()['reference'])
                command(['docker','kill','--signal','KILL',stack.a]);event('JVM_KILLED_AFTER_COMMIT_BEFORE_PROXY_RESPONSE')
                self.close_connection=True
                try:self.connection.shutdown(socket.SHUT_RDWR)
                except OSError:pass
                self.connection.close()
                def restore():
                    try:
                        stack.start(stack.a)
                        replayed=requests.post('http://127.0.0.1:18190'+self.path,data=body,headers=headers,timeout=20)
                        check('Lost response exact terminal replay after process restart',replayed.status_code==201 and replayed.headers.get('Idempotent-Replayed')=='true' and replayed.content==response.content)
                        write('lost-response-after-replay.json',db.snapshot(corr))
                        (state/'browser-restarted.json').write_text(json.dumps({'reference':response.json()['reference']}))
                        event('RESTARTED_AND_REPLAYED_ORIGINAL_INTENT')
                    except Exception as failure:proxy_failures.append(type(failure).__name__)
                threading.Thread(target=restore,daemon=True).start();return
            self.send_response(response.status_code)
            for k,v in response.headers.items():
                if k.lower() not in ['content-length','connection','transfer-encoding','content-encoding']:self.send_header(k,v)
            self.send_header('Content-Length',str(len(response.content)));self.end_headers();self.wfile.write(response.content)
    server=ThreadingHTTPServer(('127.0.0.1',18193),Proxy);threading.Thread(target=server.serve_forever,daemon=True).start()
    import os
    env=dict(os.environ,VITE_API_MODE='api',VITE_ENABLE_MOCKS='false',VITE_API_BASE_URL='/api/v1',API_PROXY_TARGET='http://127.0.0.1:18193')
    vite=subprocess.Popen(['node','node_modules/vite/bin/vite.js','--mode','development','--host','127.0.0.1','--port','5189','--strictPort'],cwd=ROOT/'digitalbanking-frontend',env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    wait(lambda:requests.get('http://127.0.0.1:5189',timeout=2).status_code==200,15)
    env['VP03_PLAYWRIGHT_MODULE']=os.environ.get('VP03_PLAYWRIGHT_MODULE','/Users/dllv/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs')
    browser=subprocess.run(['node',str(HERE/'browser.mjs'),str(state),str(output/'browser')],env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=180)
    check('Browser post-restart recovery flow',browser.returncode==0 and not proxy_failures)
    event('BROWSER_RECOVERY_COMPLETE')
    # Save allowlisted incident records from both real processes, including signal/restart boundaries.
    logs=[]
    for name in [stack.a,stack.b]:
        for line in command(['docker','logs',name]).splitlines():
            try:row=json.loads(line)
            except json.JSONDecodeError:continue
            if row.get('event') in ['TRANSFER_RECOVERY_INCIDENT','HTTP_REQUEST_COMPLETED']:
                logs.append({'instance':name,**{k:row[k] for k in ['timestamp','event','reason','transfer_id','correlation_id','request_id','status','method'] if k in row}})
    write('backend-events.json',logs)
    report['status']='Completed'

try:
    main()
except Exception as failure:
    report['status']='Failed';report['failure']={'type':type(failure).__name__,'message':str(failure).split('\n')[0][:160] if isinstance(failure,AssertionError) else 'See private runner log'}
    raise
finally:
    write('result.json',report)
    if server:server.shutdown()
    if vite:vite.terminate();vite.wait(timeout=10)
    pool.shutdown(wait=False,cancel_futures=True)
    try:
        import re
        retained=[]
        for name in [stack.a,stack.b]:
            try:lines=command(['docker','logs',name]).splitlines()
            except subprocess.CalledProcessError:continue
            for line in lines:
                try:row=json.loads(line)
                except json.JSONDecodeError:continue
                if row.get('event') in ['TRANSFER_RECOVERY_INCIDENT','HTTP_REQUEST_COMPLETED']:
                    retained.append({'instance':name,**{k:row[k] for k in ['timestamp','event','reason','transfer_id','correlation_id','request_id','status','method'] if k in row}})
        write('backend-events.json',retained)
        pg=subprocess.run(['docker','logs',stack.project+'-postgres-1'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
        write('constraint-diagnostics.json',sorted(set(re.findall(r'violates (?:check|foreign key) constraint "([a-zA-Z0-9_]+)"',pg.stdout+pg.stderr))))
    except Exception:pass
    try:stack.down();report['cleanup']='Task containers stopped; private volume retained'
    except Exception:report['cleanup']='Failed; inspect task-owned stack'
    write('result.json',report)

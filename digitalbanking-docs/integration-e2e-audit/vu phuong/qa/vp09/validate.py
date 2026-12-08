#!/usr/bin/env python3
"""Verify exported PostgreSQL snapshots, independently of the live HTTP runner."""
from datetime import datetime
from decimal import Decimal as D
import json
from pathlib import Path
import sys

root=Path(sys.argv[1]);checks=[]
read=lambda name:json.loads((root/name).read_text())

def check(name,condition):
    checks.append({'id':name,'status':'Pass' if condition else 'Fail'})
    assert condition,name


def success(name,before,after):
    old={a['account_id']:a for a in before['accounts']};new={a['account_id']:a for a in after['accounts']}
    delta={k:D(new[k]['ledger_balance'])-D(old[k]['ledger_balance']) for k in old}
    sources=[k for k,v in delta.items() if v==D('-2000')];destinations=[k for k,v in delta.items() if v==D('2000')]
    check(name+' exact account deltas',len(sources)==1 and len(destinations)==1)
    source,destination=sources[0],destinations[0]
    entries=after['ledger']
    check(name+' full ledger pair',len(entries)==2 and [(e['seq'],e['side'],e['account']) for e in entries]==[(1,'DEBIT',source),(2,'CREDIT',destination)]
          and all(e['amount']=='2000.00' and e['currency']=='VND' and D(e['balanceAfter'])==D(new[e['account']]['ledger_balance']) for e in entries))
    for col in ['available_balance','ledger_balance']:
        check(name+' '+col,all(D(new[k][col])-D(old[k][col])==delta[k] for k in old) and sum(D(a[col]) for a in old.values())==sum(D(a[col]) for a in new.values()) and all(D(a[col])>=0 for a in new.values()))
    check(name+' one effect across providers',after['movement']==1 and after['outbox']==1 and after['idempotency']=={'status':'COMPLETED','http':201}
          and after['reservation']=={'state':'SETTLED','amount':'2000.00'} and after['usage']==[{'scope':'CUSTOMER','count':1,'amount':'2000.00'}])
    corr=after['trace'][0]['correlation']
    check(name+' original C1 linkage',[a['action'] for a in after['audit']]==['TRANSFER_CREATED','TRANSFER_COMPLETED'] and all(a['correlation']==corr for a in after['audit']))


def unresolved(name,before,after):
    check(name+' money unchanged',before['accounts']==after['accounts'] and not after['ledger'] and not after['usage'] and after['movement']==0 and after['outbox']==0)
    check(name+' fail closed',after['transfer']['status']=='PENDING' and after['transfer']['state']=='MANUAL' and after['idempotency']=={'status':'RECEIVED','http':None} and [a['action'] for a in after['audit']]==['TRANSFER_CREATED'])



if read('result.json').get('mode')=='precommit-crash':
    result=read('result.json');before=read('precommit-before-kill.json');after=read('precommit-after-natural-expiry.json')
    check('Precommit runner complete',result['status']=='Completed' and all(a['status']=='Pass' for a in result['assertions']))
    unresolved('Real JVM crash before commit',before,after)
    check('Precommit ledger never committed',read('precommit-after-restart.json')['ledger']==[] and after['reservation']['state']=='PENDING')
    old=next(e for e in result['timeline'] if e['event']=='SIGKILL_JVM_BEFORE_T2_COMMIT')
    new=next(e for e in result['timeline'] if e['event']=='JVM_RESTARTED_AFTER_PRECOMMIT_CRASH')
    check('OS process identity changed',old['oldPid']>0 and new['newPid']>0 and old['oldPid']!=new['newPid'])
    finished=next(e for e in result['timeline'] if e['event']=='PRECOMMIT_CRASH_VERIFIED')
    check('Expired lease was not shortened',datetime.fromisoformat(finished['at'])>=datetime.fromisoformat(before['transfer']['leaseUntil']))
    check('No extra claim on expired direct attempt',after['transfer']['epoch']==1 and after['transfer']['count']==0 and after['transfer']['owner'] is None)
    (root/'snapshot-validation.json').write_text(json.dumps(checks,indent=2)+'\n')
    print(json.dumps({'assertions':len(checks),'failed':0}));raise SystemExit(0)

try:
    result=read('result.json');check('Live runner complete',result['status']=='Completed' and all(a['status']=='Pass' for a in result['assertions']))
    success('Startup recovery',read('startup-before-kill.json'),read('startup-after.json'))
    success('Periodic polling',read('periodic-before-kill.json'),read('periodic-after.json'))
    success('Commit then JVM death/replay',read('read-error-after.json'),read('lost-response-after-replay.json'))
    check('Replay unchanged provider snapshot',read('lost-response-committed.json')['ledger']==read('lost-response-after-replay.json')['ledger'] and read('lost-response-committed.json')['accounts']==read('lost-response-after-replay.json')['accounts'])
    before=read('stale-before-pause.json');unresolved('Expired owner',before,read('stale-after-owner-loss.json'));unresolved('Resumed old JVM',before,read('stale-after-old-jvm-resumed.json'))
    for case in ['missing','mismatch']:
        unresolved(case,read(case+'-before-scan.json'),read(case+'-after-scan.json'))
    unresolved('Read error',read('read-error-before.json'),read('read-error-after.json'))
    at=lambda s:datetime.fromisoformat(s.replace('Z','+00:00'))
    revoked=next(e for e in result['timeline'] if e['event']=='B_QUARANTINED_EXPIRED_LEASE')
    check('Natural lease expiry precedes quarantine',at(revoked['at'])>=at(before['transfer']['leaseUntil']))
    instances=read('instances-observed.json');b=next(i for i in instances if i['name'].endswith('backend-b'))
    ip=next(iter(b['network'].values()))
    check('Existing B scheduler owns periodic claim',any(t['client'].split('/')[0]==ip and t['count']==1 and t['state']=='CLAIMED' for t in read('periodic-after.json')['trace']))
    check('Both packaged JVMs have workers enabled',len(instances)==2 and len({i['imageId'] for i in instances})==1 and all(i['configuration']['APP_TRANSFER_RECOVERY_ENABLED']=='true' and i['configuration']['APP_NOTIFICATION_WORKER_ENABLED']=='true' and i['configuration']['DB_HOST']=='postgres' and i['configuration']['DB_APP_USER']=='banking_app' for i in instances))
    check('Browser recovery verified',read('browser/result.json')['status']=='Completed')
    incidents=[e for e in read('backend-events.json') if e.get('event')=='TRANSFER_RECOVERY_INCIDENT']
    check('Operator incident signals observed',len(incidents)>=4 and {'FENCE_UNSAFE','EVIDENCE_UNSAFE'}<=set(e.get('reason') for e in incidents))
finally:
    (root/'snapshot-validation.json').write_text(json.dumps(checks,indent=2)+'\n')
print(json.dumps({'assertions':len(checks),'failed':sum(c['status']=='Fail' for c in checks)}))

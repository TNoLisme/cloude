#!/usr/bin/env python3
"""Read-only application/evidence consistency checks; never replaces product tests."""
import argparse, datetime, gzip, hashlib, json, pathlib, re, subprocess, sys
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--private-root',type=pathlib.Path,action='append',default=[]);p.add_argument('--require-cleanup',action='store_true');args=p.parse_args();out=pathlib.Path(__file__).resolve().parent;root=out.parents[4];checks=[]
def read(path):return json.loads((out/path).read_text())
def check(name,ok,detail=None):
 checks.append({'name':name,'status':'PASS' if ok else 'FAIL',**({'detail':detail} if detail is not None else {})})
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def references(row,field='evidence'):return all((out/ref.split('#')[0]).exists() for ref in row[field])
def cases_ok(data):return data.get('status') in {'PASS','Completed'} and all(x.get('status') in {'PASS','Pass'} for x in data.get('checks',data.get('assertions',[])))
try:
 app=read('application-source-manifest.json');qa=read('qa-source-manifest.json');bad=[]
 for label,m in [('application',app),('qa',qa)]:
  for file,sha in m['files'].items():
   if not (root/file).is_file() or digest(root/file)!=sha:bad.append(file)
 check('All frozen application and declared QA bytes match',not bad,{'applicationInputs':len(app['files']),'qaInputs':len(qa['files']),'changed':bad})
 tracked=set(subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard','--',*app['paths']],cwd=root,text=True).splitlines());check('No undeclared application input',tracked==set(app['files']))
 check('Application bytes still match frozen commit',subprocess.run(['git','diff','--quiet',app['frozenRevision'],'--',*app['paths']],cwd=root).returncode==0)
 be=read('backend-final-full/summary.json');fe=read('frontend-final-full/summary.json');perf=read('backend-final-performance/summary.json');check('Fresh full backend no failures/skips',be['exitCode']==0 and be['total']>0 and be['counts']=={'Pass':be['total'],'Fail':0,'Skipped':0},be['counts']);check('Separate fresh performance suite',perf['exitCode']==0 and perf['total']>0 and perf['counts']=={'Pass':perf['total'],'Fail':0,'Skipped':0},perf['counts'])
 log=(out/'frontend-final-full/gate-output.txt').read_text();fe_count=int(re.search(r'Tests\s+(\d+)\s+passed',log)[1]);check('Frontend all six gates and tests',fe['exitCode']==0 and fe_count>0 and all((' '+gate+' /') in log for gate in ['lint','typecheck','api:check','format:check','test','build']),{'tests':fe_count})
 coverage=read('backend-final-full/coverage.json');check('Fresh coverage XML and line target',digest(out/'backend-final-full/jacoco.xml')==coverage['sourceSha256'] and coverage['counters']['LINE']['percent']>=80,coverage['counters'])
 expected={'smoke','auth','responsive','transfer','cutover','limits','reads','roles','fraud-boundary','fraud-review','audit-denials','audit','notifications','contract','lockout','admin-denials'};journeys=read('final-journeys/journeys.json')['scenarios'];check('All16 original scenarios and scoped cleanup',len(journeys)==16 and {r['scenario'] for r in journeys}==expected and all(r['status']=='PASS' and r['exitCode']==0 and r.get('cleanupExitCode')==0 for r in journeys))
 for name in ['final-feature-lifecycle','final-customer-account','final-accessibility','final-native-zoom','final-native-layout-surface-stable']:
  run=read(name+'/run.json');business=read(name+'/observations/result.json');check(name,run['status']=='PASS' and run['exitCode']==0 and run['cleanupExitCode']==0 and cases_ok(business),{'checks':len(business.get('checks',[]))})
 axe=read('final-accessibility/observations/result.json');check('Axe critical15 states zero violations',len(axe['screens'])==15 and all(not s['violations'] for s in axe['screens']) and (out/'accessibility-review.md').exists())
 for name in ['final-slow-notification','final-recovery-03','final-https-dr','final-load']:check(name+' complete',read(name+'/runner-summary.json')['status']=='PASS')
 slow=read('final-slow-notification/probe/result.json');check('Natural slow notification probe and cleanup',slow['status']=='PASS' and slow['exitCode']==0 and slow['cleanup'])
 for mode in ['full','precommit']:
  result=read('final-recovery-03/'+mode+'/result.json');snap=read('final-recovery-03/'+mode+'/snapshot-validation.json');check('Recovery '+mode,cases_ok(result) and len(snap)>0 and all(c['status']=='Pass' for c in snap))
 d4=read('final-https-dr/d4/result.json');groups={x['name']:x for x in d4['checks']};d4steps={x['name']:x for x in read('final-https-dr/runner-summary.json')['steps']}
 https_ok=(d4['status']=='PASS' and d4['mode']=='exercise' and d4steps['d4']['exitCode']==0 and len(groups)==11
  and groups['HTTPS ingress']['protocols']==['TLSv1.2','TLSv1.3'] and groups['HTTPS ingress']['securityHeaders']
  and groups['CSP style nonce']['violations']==0 and not groups['CSP style nonce']['evalEnabled']
  and all(groups['01 credential hashing and temporary lock']['hashes'].values()) and groups['01 credential hashing and temporary lock']['lockStatuses']==[401,401,401,401,423]
  and groups['02 cookie and CSRF']['flags']==['HttpOnly','Secure','SameSite=Strict','Path=/','Max-Age=28800'] and groups['02 cookie and CSRF']['apiTransfersBeforeStepUp']==0
  and groups['03 step-up and exact replay']['status']==[428,200,201,201,428] and groups['03 step-up and exact replay']['consumed'] and groups['03 step-up and exact replay']['transferCount']==1
  and groups['04 ownership denial']['status']==groups['05 staff boundary']['status']==403
  and groups['05 same actor cannot approve']['status']==409 and groups['05 same actor cannot approve']['approvalStatus']=='PENDING'
  and groups['rate limit and forwarded-header spoof']['status']==429 and groups['rate limit and forwarded-header spoof']['retryAfter']>0
  and all(groups['07 secret and log scan'][x] for x in ['application','ingress','problems']))
 check('HTTPS exercise11 recorded assertion groups',https_ok);dr=read('final-https-dr/dr/restore.json');check('Encrypted restore RTO/RPO and chain/tamper',dr['status']=='PASS' and dr['rtoSeconds']<=1800 and dr['rpoUpperBoundSeconds']<=300 and dr['financialSnapshotEqual'] and dr['chain']['status']=='PASS' and dr['databaseTamper']['status']=='MISMATCH')
 for mode in ['target','mixed']:
  load=read('final-load/'+mode+'/load.json');rec=read('final-load/'+mode+'/reconciliation.json');check('Load '+mode+' and financial reconciliation',load['status']==rec['status']=='PASS' and rec['chain']['status']=='PASS')
 target=read('final-load/target/load.json');t=target['stages']['target'];check('20RPS600s target latency/errors',target['config']['rps']==20 and target['config']['seconds']==600 and t['requests']==12000 and t['unexpectedRate']<0.01 and t['p95Ms']<=2000 and t['p99Ms']<=5000,t)
 inv=read('backend-final-dependency-audit/inventory.json');scan=read('backend-final-dependency-audit/summary.json');check('Packaged Java inventory complete and zero advisories',scan['status']=='NO_ADVISORIES' and scan['uniqueAdvisories']==0 and len(inv['packages'])==inv['packagedJarCount']==scan['packages'])
 for mode in ['all','production']:
  audit=read('frontend-final-dependency-audit/'+mode+'.json');check('Frontend '+mode+' dependency audit zero',all(n==0 for n in audit['metadata']['vulnerabilities'].values()))
 jar=root/'digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar';jarhash=digest(jar);observed=[]
 def jar_hashes(x):
  if isinstance(x,dict):
   for k,v in x.items():
    if k=='jarSha256':observed.append(v)
    else:jar_hashes(v)
  elif isinstance(x,list):
   for v in x:jar_hashes(v)
 for folder in ['backend-final-dependency-audit','final-journeys','final-feature-lifecycle','final-customer-account','final-accessibility','final-native-zoom','final-native-layout-surface-stable','backend-final-performance','final-slow-notification','final-recovery-03','final-https-dr','final-load']:
  for path in (out/folder).rglob('*.json'):jar_hashes(json.loads(path.read_text()))
 check('Every final recorded JAR hash equals current artifact',bool(observed) and set(observed)=={jarhash},{'jarSha256':jarhash,'observations':len(observed)})
 src=read('requirements-source.json');accept=read('acceptance-matrix.json');quality=read('quality-matrix.json');vectors=read('original-defect-vectors.json');check('Canonical53FR/34AC and complete47parts',len(src['FR'])==53 and len(src['AC'])==34 and len(accept)==47 and {r['id'] for r in accept}=={r['id'] for r in src['AC']} and {f for r in accept for f in r['FR']}==set(src['FR']))
 check('All70 quality axes and26 original vectors',len(quality)==70 and len(vectors)==26 and all(references(x,'freshEvidence') and x['retestStatus']=='Pass' for x in vectors))
 check('No open Must or unsubstantiated matrix reference',all(r['status'] in {'Pass','Hoãn'} and references(r) and (r['status']!='Hoãn' or r.get('deferredBy')=='DEC-GOLIVE-006' and all(v=='Should' for v in r.get('priorities',{}).values()) and r.get('priority','Should')=='Should') for r in accept+quality))
 link_errors=[];links=0
 for path in out.glob('*.md'):
  for target in re.findall(r'\]\(([^)]+)\)',path.read_text()):
   target=target.strip('<>').split('#')[0]
   if target and '://' not in target:
    links+=1
    if not (path.parent/target).exists() and not (path.parent==out and target=='package-validation.json'):link_errors.append([path.name,target])
 check('Local report links',not link_errors,{'checked':links,'missing':link_errors})
 secrets=set()
 def extract(x,key=''):
  if isinstance(x,dict):
   for k,v in x.items():
    if k=='secrets' and isinstance(v,dict):secrets.update(z for z in v.values() if isinstance(z,str) and len(z)>=12)
    else:extract(v,k)
  elif isinstance(x,str) and len(x)>=12 and re.search('password|token|key|secret',key,re.I):secrets.add(x)
 for base in args.private_root:
  for path in base.rglob('config.json'):
   try:extract(json.loads(path.read_text()))
   except (OSError,ValueError):pass
 leaks=[];files=0
 for path in out.rglob('*'):
  if path.is_file() and path.suffix.lower() in {'.gz','.json','.jsonl','.xml','.md','.txt','.log','.csv','.sql','.java','.html','.py'}:
   files+=1;raw=gzip.decompress(path.read_bytes()).decode('utf-8',errors='replace') if path.suffix.lower()=='.gz' else path.read_text(errors='replace')
   if any(value in raw for value in secrets):leaks.append(str(path.relative_to(out)))
 check('No copied private configs/keys or disposable secret value',bool(secrets) and not leaks and not list(out.rglob('config.json')) and not list(out.rglob('*.pem')) and not list(out.rglob('*.env')),{'privateValuesChecked':len(secrets),'textFilesChecked':files,'leakedFiles':leaks})
 if args.require_cleanup:
  cleanup=read('cleanup.json');check('No owned live QA containers/networks',cleanup['status']=='PASS' and not cleanup['ownedContainersRemaining'] and not cleanup['ownedNetworksRemaining'])
 artifacts=read('artifact-manifest.json');excluded=set(artifacts['excluded']);actual={str(p.relative_to(out)) for p in out.rglob('*') if p.is_file() and str(p.relative_to(out)) not in excluded}
 check('Every declared artifact hash and file set',actual==set(artifacts['files']) and all(digest(out/name)==h for name,h in artifacts['files'].items()),{'files':len(actual),'excluded':sorted(excluded)})
except Exception as failure:check('Validator finished all expected inputs',False,{'type':type(failure).__name__,'message':str(failure)})
report={'status':'PASS' if checks and all(c['status']=='PASS' for c in checks) else 'FAIL','checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'scope':'Artifact/source/link consistency, not human acceptance, cloud/AI or additional product testing','checks':checks};(out/'package-validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False,indent=2));sys.exit(0 if report['status']=='PASS' else 1)

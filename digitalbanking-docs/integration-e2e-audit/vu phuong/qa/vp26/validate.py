from pathlib import Path
from datetime import datetime,timezone
import argparse,json,hashlib,sys,subprocess
parser=argparse.ArgumentParser(description='Validate the frozen FINAL-FIX gate package, not product release approval.');parser.add_argument('output',type=Path);parser.add_argument('--retry',type=Path);parser.add_argument('--private-state',type=Path,action='append',default=[]);args=parser.parse_args()
root=Path(__file__).resolve().parents[5];out=args.output.resolve();checks=[]
assert out.is_relative_to(root/'digitalbanking-docs/integration-e2e-audit/evidence'), 'Evidence must be inside this workspace'
def check(name,passed,detail=None):checks.append({'name':name,'status':'PASS' if passed else 'FAIL',**({'detail':detail} if detail is not None else {})})
manifest=json.loads((out/'final-gate-inputs.json').read_text())['files']
changed=[name for name,sha in manifest.items() if not (root/name).is_file() or hashlib.sha256((root/name).read_bytes()).hexdigest()!=sha]
check('Frozen application/test inputs unchanged',not changed,{'count':len(manifest),'changed':changed})
extra=[]
for prefix in ['digitalbanking-backend/src','digitalbanking-frontend/src']:
 extra.extend(str(p.relative_to(root)) for p in (root/prefix).rglob('*') if p.is_file() and str(p.relative_to(root)) not in manifest)
check('No unexpected new source inputs',not extra,extra)
for name,count in [('backend-full-03',2499),('frontend-full-03',275)]:
 path=out/name/'summary.json'
 if not path.exists():check(name,False,'Not completed');continue
 data=json.loads(path.read_text());actual=data.get('total',data.get('tests'));passed=data['exitCode']==0 and actual==count
 if name.startswith('backend'):passed=passed and data['counts'].get('Fail')==0 and data['counts'].get('Skipped')==0
 check(name,passed,{'tests':actual,'exitCode':data['exitCode']})
journey=out/'final-journeys-03/journeys.json'
expected={'smoke','auth','responsive','transfer','cutover','limits','reads','roles','fraud-boundary','fraud-review','audit-denials','audit','notifications','contract','lockout','admin-denials'}
rows=json.loads(journey.read_text()).get('scenarios',[]) if journey.exists() else []
retries=json.loads(args.retry.read_text()).get('scenarios',[]) if args.retry else []
final_rows={r['scenario']:r for r in rows}
primary_failures=[r['scenario'] for r in rows if r.get('status')!='PASS']
for row in retries:
 if row['scenario'] in primary_failures:final_rows[row['scenario']]=row
check('All original 16 E2E journeys',len(rows)==16 and set(final_rows)==expected and all(r.get('status')=='PASS' and r.get('exitCode')==0 and r.get('cleanupExitCode')==0 for r in final_rows.values()),{'completed':len(rows),'primaryFailures':primary_failures,'retries':[{'scenario':r['scenario'],'status':r['status']} for r in retries]})
features=json.loads((out/'new-features-03/run.json').read_text());business=json.loads((out/'new-features-03/observations/result.json').read_text())
check('New feature browser flows',features['status']=='PASS' and features['exitCode']==0 and features.get('cleanupExitCode')==0 and business['status']=='PASS' and len(business['checks'])==15 and all(r['status']=='PASS' for r in business['checks']))
jar=root/'digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar';jarhash=hashlib.sha256(jar.read_bytes()).hexdigest()
check('Every final browser run uses the current JAR',features['jarSha256']==jarhash and all(r.get('jarSha256')==jarhash for r in rows+retries),{'jarSha256':jarhash})
# Only private QA configs created by this thread are consulted; no credentials are copied into evidence.
private_roots=[p.resolve() for p in args.private_state]
private_values=set()
for base in private_roots:
 if base.exists():
  for config in base.rglob('config.json'):
   try:private_values.update(v for v in json.loads(config.read_text()).get('secrets',{}).values() if isinstance(v,str) and len(v)>=12)
   except (OSError,ValueError):pass
leaks=[];files=list(p for p in out.rglob('*') if p.is_file())
for file in files:
 if file.suffix.lower() in {'.json','.jsonl','.xml','.md','.log','.txt','.csv','.sql','.java','.html'}:
  text=file.read_text(errors='replace')
  if any(value in text for value in private_values):leaks.append(str(file.relative_to(out)))
check('No disposable private QA value in text artifacts',bool(private_values) and not leaks,{'filesChecked':len(files),'privateValuesChecked':len(private_values),'leakedFiles':leaks})
check('No copied config.json',not list(out.rglob('config.json')))
result={'status':'PASS' if all(r['status']=='PASS' for r in checks) else 'FAIL','checkedAtUtc':datetime.now(timezone.utc).isoformat(),'checks':checks}
(out/'validation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,ensure_ascii=False,indent=2));sys.exit(0 if result['status']=='PASS' else 1)

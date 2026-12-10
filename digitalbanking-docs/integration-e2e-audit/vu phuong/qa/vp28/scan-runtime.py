#!/usr/bin/env python3
"""Inventory every BOOT-INF/lib JAR by hash against Gradle's coordinate cache; query OSV."""
import argparse, concurrent.futures, datetime, hashlib, io, json, re, urllib.request, zipfile
from pathlib import Path

def sha(data): return hashlib.sha256(data).hexdigest()
def request(url, body=None):
    data=None if body is None else json.dumps(body).encode()
    req=urllib.request.Request(url,data=data,headers={'Content-Type':'application/json','User-Agent':'cloude-release-runtime-audit/1'})
    with urllib.request.urlopen(req,timeout=60) as response:return json.load(response)
def save(path,value):path.write_text(json.dumps(value,indent=2)+'\n')
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('jar',type=Path);parser.add_argument('output',type=Path);args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=False)
    cache=Path.home()/'.gradle/caches/modules-2/files-2.1';by_name={}
    for path in cache.glob('*/*/*/*/*.jar'):by_name.setdefault(path.name,[]).append(path)
    packages=[];unmapped=[]
    with zipfile.ZipFile(args.jar) as archive:
        names=[n for n in archive.namelist() if n.startswith('BOOT-INF/lib/') and n.endswith('.jar')]
        for name in names:
            data=archive.read(name);digest=sha(data);found=set()
            for candidate in by_name.get(Path(name).name,[]):
                if sha(candidate.read_bytes())==digest:
                    group,artifact,version,_,_=candidate.relative_to(cache).parts;found.add((group+':'+artifact,version))
            if not found:
                with zipfile.ZipFile(io.BytesIO(data)) as inner:
                    # The Boot plugin can embed tools without exposing its artifact in the normal cache.
                    manifest=inner.read('META-INF/MANIFEST.MF').decode() if 'META-INF/MANIFEST.MF' in inner.namelist() else ''
                    title=re.search(r'^Implementation-Title: (.+)$',manifest,re.M);version=re.search(r'^Implementation-Version: (.+)$',manifest,re.M)
                    if title and version and title.group(1).strip()=='Spring Boot Jarmode Tools':
                        found.add(('org.springframework.boot:spring-boot-jarmode-tools',version.group(1).strip()))
            if len(found)!=1:unmapped.append({'jar':Path(name).name,'sha256':digest,'candidateCount':len(found)});continue
            coordinate,version=found.pop();packages.append({'name':coordinate,'version':version,'jar':Path(name).name,'sha256':digest})
    inventory={'jarSha256':sha(args.jar.read_bytes()),'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'packagedJarCount':len(names),'packages':packages,'unmapped':unmapped};save(args.output/'inventory.json',inventory)
    if unmapped:raise RuntimeError('Incomplete runtime mapping; see inventory.json')
    result=request('https://api.osv.dev/v1/querybatch',{'queries':[{'package':{'ecosystem':'Maven','name':p['name']},'version':p['version']} for p in packages]});save(args.output/'querybatch.json',result)
    assert len(result['results'])==len(packages)
    ids=sorted({v['id'] for item in result['results'] for v in item.get('vulns',[])})
    def detail(id):return id,request('https://api.osv.dev/v1/vulns/'+id)
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:details=dict(pool.map(detail,ids))
    save(args.output/'advisories.json',details)
    summary={'status':'NO_ADVISORIES' if not ids else 'TRIAGE_REQUIRED','packages':len(packages),'advisoryIds':ids,'uniqueAdvisories':len(ids),'scope':'Actual packaged Java runtime; not host JDK/OS/container image, frontend, build plugins or test-only dependency graph','source':'https://api.osv.dev','inventorySha256':sha((args.output/'inventory.json').read_bytes())};save(args.output/'summary.json',summary);print(json.dumps(summary));return 0
if __name__=='__main__':raise SystemExit(main())

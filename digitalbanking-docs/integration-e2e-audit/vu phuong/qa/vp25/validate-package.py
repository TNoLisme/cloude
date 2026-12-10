#!/usr/bin/env python3
"""Check VP25 traceability, local links, source hashes and final gate provenance."""
import ast
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
evidence = Path(sys.argv[1]).resolve()


def read(name):
    return json.loads((evidence / name).read_text())


def exists(reference, parent=evidence):
    return (parent / unquote(reference.split('#', 1)[0])).exists()


def requirement_ids(reference, kind):
    result = set()
    pattern = r'\b' + kind + r'-(\d{3})(?:\s*[–−-]\s*' + kind + r'-(\d{3}))?'
    for match in re.finditer(pattern, reference):
        result.update(kind + '-%03d' % i for i in range(int(match[1]), int(match[2] or match[1]) + 1))
    return sorted(result)


acceptance = read('acceptance-matrix.json')
quality = read('quality-matrix.json')
source = read('requirements-source.json')
assert len(source['FR']) == 53 and len(source['AC']) == 34
assert {row['id'] for row in acceptance} == {row['id'] for row in source['AC']}
assert {fr for row in acceptance for fr in row['FR']} == set(source['FR'])
canonical = {row['id']: row for row in source['AC']}
for row in source['AC']:
    assert row['FRDirect'] == requirement_ids(row['sourceReferences'], 'FR')
    assert row['NFR'] == requirement_ids(row['sourceReferences'], 'NFR')
for key in ['AC-030', 'AC-031', 'AC-032']:
    assert canonical[key]['FR'] == []
assert canonical['AC-031']['BR'] == canonical['AC-032']['BR'] == ['BR-042']
for row in acceptance:
    assert set(row['FR']) <= set(canonical[row['id']]['FR'])
    if 'FR-025' in row['FR']:
        assert row['id'] in {'AC-007', 'AC-008'}
    if row['id'] == 'AC-025' and row['status'] in {'Fail', 'Blocked'}:
        assert row['FR'] == ['FR-041']
for prefix, expected in [('FET-', 15), ('SEC-CHK-', 8), ('MONEY-', 10), ('NFR-', 32)]:
    rows = [row for row in quality if row['id'].startswith(prefix)]
    assert len(rows) == expected
    if prefix == 'NFR-':
        assert all(row['priority'] in {'Must', 'Should'} for row in rows)
assert {row['id'] for row in quality if re.fullmatch(r'D[1-5]', row['id'])} == {'D1','D2','D3','D4','D5'}
for row in acceptance + quality:
    assert row['status'] in {'Pass', 'Fail', 'Blocked', 'Chưa chạy', 'Hoãn'}, row
    assert all(exists(reference) for reference in row['evidence']), row
vectors = read('original-defect-vectors.json')
assert len(vectors) == 26
assert all(row['retestStatus'] != 'Pending' and all(exists(s) for s in row['freshEvidence']) for row in vectors)
manifest = read('application-source-manifest.json')
tracked = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '--', *manifest['paths']], cwd=ROOT, text=True).splitlines()
baseline_files = subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', manifest['baseline'], '--', *manifest['paths']], cwd=ROOT, text=True).splitlines()
relevant = lambda paths: {path for path in paths if not path.startswith('digitalbanking-backend/src/test/')}
assert relevant(tracked) == relevant(baseline_files) == set(manifest['files'])
for relative, expected in manifest['files'].items():
    actual = hashlib.sha256((ROOT / relative).read_bytes()).hexdigest()
    assert actual == expected, relative
    baseline = subprocess.check_output(['git', 'show', manifest['baseline'] + ':' + relative], cwd=ROOT)
    assert hashlib.sha256(baseline).hexdigest() == expected, relative
check = read('backend-full-02/summary.json')
assert check['exitCode'] == 0 and check['counts'] == {'Pass':2470,'Fail':0,'Skipped':0}
# The invocation captured the worktree diff with eight-character object IDs.
# Pin abbreviation so committing the same bytes cannot change the patch digest.
patch = subprocess.check_output(['git', 'diff', '--abbrev=8', manifest['baseline'], '--', 'digitalbanking-backend/src/test'], cwd=ROOT)
assert hashlib.sha256(patch).hexdigest() == check['testPatchSha256']
assert read('frontend-full-01/invocation.json')['exitCode'] == 0
frontend_log = (evidence / 'frontend-full-01/check.log').read_text()
frontend_count = int(re.search(r'\bTests\s+(\d+)\s+passed', frontend_log)[1])
assert frontend_count == 272
links = 0
for path in list(evidence.glob('*.md')) + [HERE / 'README.md']:
    for raw in re.findall(r'\]\(([^)]+)\)', path.read_text()):
        target = raw.strip().strip('<>')
        if '://' not in target and not target.startswith('#'):
            assert exists(target, path.parent), (str(path), target)
            links += 1
for path in HERE.glob('*.py'):
    ast.parse(path.read_text(), filename=str(path))
for path in HERE.glob('*.mjs'):
    subprocess.run(['node', '--check', str(path)], check=True, capture_output=True)
report = {'status':'PASS','applicationInputs':len(manifest['files']),'FR':53,'AC':34,'acceptanceParts':len(acceptance),
          'qualityAxes':len(quality),'originalVectors':26,'localLinksChecked':links,
          'testPatchMatchesFull02':True,'backendTests':check['counts']['Pass'],'frontendTests':frontend_count,
          'scope':'artifact/source/link consistency; does not turn failed product gates into Pass'}
(evidence / 'package-validation.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report))

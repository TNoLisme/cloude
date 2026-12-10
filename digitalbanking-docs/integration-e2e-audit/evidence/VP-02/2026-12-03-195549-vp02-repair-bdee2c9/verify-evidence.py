#!/usr/bin/env python3
"""Verify gate artifacts, final inputs, links and credential hygiene without printing secrets."""
import ast
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo

RUN = Path(__file__).resolve().parent
ROOT = RUN.parents[4]


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


verified = {}
phases = ['blockers-after', *[f'admin-race-{n:02}' for n in range(1, 6)],
          'backend-check-success', *[f'notification-due-{n:02}' for n in range(1, 6)], 'otp-restored',
          'transfer-candidate-after', *[f'transfer-jpa-repeat-{n:02}' for n in range(1, 4)]]
for phase in phases:
    data = json.loads((RUN / phase / 'summary.json').read_text())
    assert data['exitCode'] == 0 and data['tests'] > 0
    assert not any(data[key] for key in ['failures', 'errors', 'skipped'])
    totals = dict.fromkeys(['tests', 'failures', 'errors', 'skipped'], 0)
    for file in (RUN / phase / 'junit').glob('*.xml'):
        suite = ET.parse(file).getroot()
        assert not suite.findall('system-out') and not suite.findall('system-err')
        for key in totals:
            totals[key] += int(suite.attrib.get(key, 0))
    assert all(data[key] == value for key, value in totals.items())
    # Earlier focused runs predate the Admin transport change; compare their executed classes.
    for suite in data['suites']:
        name = 'digitalbanking-backend/src/test/java/' + suite['name'].split('$')[0].replace('.', '/') + '.java'
        assert digest(ROOT / name) == data['testSourceHashes'][name]
    if phase == 'backend-check-success':
        assert all(digest(ROOT / name) == sha for name, sha in data['testSourceHashes'].items())
        assert data['tests'] == 2439 and len(data['suites']) == 217
        expected = {'AdminMakerCheckerPostgreSqlIntegrationTest': 30,
                    'SessionCustomerAccountReadPostgreSqlIntegrationTest': 8,
                    'TransferT2PostgreSqlIntegrationTest': 63, 'TransferLimitPostgreSqlIntegrationTest': 13,
                    'LedgerPostingPostgresTest': 29, 'CanonicalMigrationChainPostgreSqlIntegrationTest': 3,
                    'TransferCompositionPostgreSqlIntegrationTest': 2, 'TransferJpaCandidatePostgresTest': 8,
                    'DeviceMfaLoginHttpIntegrationTest': 27, 'NotificationTransactionalOutboxIT': 16,
                    'AuditBoundaryArchTest': 3, 'ModuleBoundaryArchTest': 19, 'TransferBoundaryTest': 2}
        for name, count in expected.items():
            matches = [suite for suite in data['suites'] if suite['name'].endswith('.' + name)]
            assert len(matches) == 1 and matches[0]['tests'] == count, (name, count, matches)
    verified[phase] = {key: data[key] for key in ['tests', 'passed', 'failures', 'errors', 'skipped', 'exitCode']}

mutation = json.loads((RUN / 'otp-cas-mutant' / 'summary.json').read_text())
assert mutation['exitCode'] != 0 and mutation['tests'] > 0 and mutation['failures'] == 1
assert any('expected: OTP_DISPATCH_FAILED' in case['message'] and 'INVALID_STATE_TRANSITION' in case['message']
           for suite in mutation['suites'] for case in suite['failedCases'])
future = json.loads((RUN / 'notification-future-committed' / 'summary.json').read_text())
assert future['exitCode'] != 0 and future['failures'] == 1 and future['errors'] == 0
assert any('MeterNotFoundException' in case['type'] for suite in future['suites'] for case in suite['failedCases'])
pg_red = json.loads((RUN / 'transfer-jpa-connect-before/summary.json').read_text())
pg_green = json.loads((RUN / 'transfer-jpa-connect-after/summary.json').read_text())
pg_proof = json.loads((RUN / 'pg-startup-experiment.json').read_text())
assert pg_red['exitCode'] != 0 and pg_red['failures'] == 1
assert any('08001' in case['message'] for suite in pg_red['suites'] for case in suite['failedCases'])
assert pg_green['exitCode'] == 0 and pg_green['tests'] == 30 and pg_green['failures'] == pg_green['errors'] == pg_green['skipped'] == 0
assert pg_proof['faultRemoved'] and pg_proof['originalCandidateSha256'] == pg_proof['restoredCandidateSha256']
assert digest(ROOT / 'digitalbanking-backend/src/test/java/com/simulatedbank/banking/transfer/persistence/TransferJpaCandidatePostgresTest.java') == pg_proof['restoredCandidateSha256']
assert json.loads((RUN / 'frontend-check.json').read_text())['exitCode'] == 0
frontend = json.loads((RUN / 'frontend-input-manifest.json').read_text())['files']
assert all(digest(ROOT / name) == sha for name, sha in frontend.items())
source = json.loads((RUN / 'source-manifest.json').read_text())
assert all(digest(ROOT / name) == sha for name, sha in source.items())
assert json.loads((RUN / 'patch-reconstruction.json').read_text())['allFinalBeInputHashesMatch']
sql = json.loads((RUN / 'baseline.json').read_text())['migrationHashes']
assert len(sql) == 26 and all(digest(ROOT / 'digitalbanking-backend/src/main/resources/db/migration' / name) == sha
                            for name, sha in sql.items())

changed = [name.decode() for name in (git('diff', 'HEAD', '--name-only', '-z') +
    git('ls-files', '--others', '--exclude-standard', '-z')).split(b'\0') if name]
untracked = set(name.decode() for name in git('ls-files', '--others', '--exclude-standard', '-z').split(b'\0') if name)
secrets_path = Path.home() / '.local/share/cloude-qa/vp01/secrets.json'
secrets = json.loads(secrets_path.read_text())
leaks, token_patterns, missing = [], [], []
credential_patterns = [rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
                       rb'ghp_[A-Za-z0-9]{30,}', rb'github_pat_[A-Za-z0-9_]{30,}',
                       rb'AKIA[0-9A-Z]{16}']
for name in set(changed):
    path = ROOT / name
    if not path.is_file():
        continue
    content = path.read_bytes()
    if any(str(secret).encode() in content for secret in secrets.values()):
        leaks.append(name)
    if any(re.search(pattern, content) for pattern in credential_patterns):
        token_patterns.append(name)
    if path.suffix == '.py':
        ast.parse(content.decode(), filename=name)
    if path.suffix != '.md':
        continue
    additions = content.decode() if name in untracked else '\n'.join(line[1:] for line in
        git('diff', 'HEAD', '--unified=0', '--', name).decode().splitlines()
        if line.startswith('+') and not line.startswith('+++'))
    for match in re.finditer(r'\]\((<[^>]+>|[^)\n]+)\)', additions):
        url = match.group(1).strip('<>')
        parsed = urlsplit(url)
        if parsed.scheme or url.startswith(('#', '/')):
            continue
        target = path.parent / unquote(parsed.path)
        # This exact output is created below only after all assertions pass.
        if parsed.path and not target.exists() and target.resolve() != (RUN / 'verification.json').resolve():
            missing.append({'file': name, 'target': url})
assert not leaks, f'Credential match in {leaks}; no secret values printed'
assert not token_patterns, f'Credential pattern in {token_patterns}; inspect without printing values'
assert not missing, f'Missing new/changed links: {missing}'
subprocess.run(['git', 'diff', 'HEAD', '--check', '--', '.',
                ':(exclude)digitalbanking-docs/integration-e2e-audit/evidence/'], cwd=ROOT, check=True)
raw_whitespace = subprocess.run(['git', 'diff', 'HEAD', '--check', '--',
    'digitalbanking-docs/integration-e2e-audit/evidence/'], cwd=ROOT, capture_output=True, text=True)
raw_diagnostics = [line for line in raw_whitespace.stdout.splitlines()
                   if re.match(r'.+:\d+: ', line)]
result = {'checkedAt': datetime.now(ZoneInfo('Asia/Ho_Chi_Minh')).isoformat(),
          'headAtVerification': git('rev-parse', 'HEAD').decode().strip(), 'phases': verified,
          'mutationKilledByExpectedAssertion': True, 'finalBeInputHashesMatch': True,
          'patchReconstructsFinalBeInputs': True,
          'notificationFutureFixtureReproduced': True,
          'initialConnectionFaultProvedRedGreenAndRemoved': True,
          'unchangedMigrationFiles': len(sql), 'frontendCheckExitCode': 0,
          'frontendInputHashesMatch': True,
          'newOrChangedDocMissingLinks': missing, 'qaCredentialMatches': leaks,
          'credentialPatternMatches': token_patterns,
          'diffCheckExitCode': 0, 'pythonScriptsParsed': True}
result['diffCheckScope'] = 'Source and documentation outside captured evidence; raw logs, patches and archived scripts preserved verbatim.'
result['capturedEvidenceWhitespaceExitCode'] = raw_whitespace.returncode
result['capturedEvidenceWhitespaceDiagnostics'] = len(raw_diagnostics)
(RUN / 'verification.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(result, ensure_ascii=False, indent=2))

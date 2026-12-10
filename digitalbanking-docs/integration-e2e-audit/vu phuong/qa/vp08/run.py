#!/usr/bin/env python3
"""Run VP-08 suites and preserve a fresh, redacted JUnit set per invocation."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[5]
BACKEND = ROOT / 'digitalbanking-backend'
BASELINE = ['*TransferT2PostgreSqlIntegrationTest', '*TransferLimitPostgreSqlIntegrationTest',
            '*LedgerPostingPostgresTest', '*ModuleBoundaryArchTest', '*AuditBoundaryArchTest', '*TransferBoundaryTest']
FINAL = BASELINE + ['*TransferCandidateMigrationPostgresTest', '*ledger.contract.*', '*TransferCompositionPostgreSqlIntegrationTest']
STRESS = ['*TransferT2PostgreSqlIntegrationTest.' + name for name in [
    'twentyExecutorsObserveAuthoritativeBalanceUnderLock',
    'oppositePairsAndIndependentTransfersSettleTogether',
    'differentSourceAccountsCompeteForSharedCustomerDailyBudget',
    'tenConcurrentHttpRequestsKeepOneIntentAndReplayTheOriginalReceipt',
    'duplicateExecutorAndHttpRetryNeverWriteTwice']]
STRESS += ['*ModuleBoundaryArchTest', '*AuditBoundaryArchTest', '*TransferBoundaryTest']


def collect(output, private_log, exit_code, command, elapsed):
    output.mkdir(parents=True, exist_ok=True)
    junit = output / 'junit'
    junit.mkdir(exist_ok=True)
    cases = []
    raw = private_log.read_text(errors='replace')
    for source in sorted((BACKEND / 'build/test-results/test').glob('TEST-*.xml')):
        node = ET.parse(source).getroot()
        # Do not copy stale files from previously selected Gradle suites.
        selected = [a for a in command if a.startswith('*')]
        import fnmatch
        if not any(fnmatch.fnmatch(node.attrib['name'], p) or
                   any(fnmatch.fnmatch(node.attrib['name'] + '.' + c.attrib['name'].split('(')[0], p)
                       for c in node.findall('testcase')) for p in selected):
            continue
        source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
        for child in list(node):
            if child.tag != 'testcase':
                node.remove(child)
        for case in node.findall('testcase'):
            failures = case.findall('failure') + case.findall('error')
            cases.append({'suite': node.attrib['name'], 'name': case.attrib['name'],
                          'seconds': float(case.attrib.get('time', 0)),
                          'status': 'Fail' if failures else 'Skipped' if case.find('skipped') is not None else 'Pass',
                          'failureTypes': [f.attrib.get('type') for f in failures]})
            for child in list(case):
                if child.tag in ('system-out', 'system-err', 'properties'):
                    case.remove(child)
            for failure in failures:
                text = failure.text or ''
                failure.attrib['message'] = 'Redacted; inspect private Gradle log for diagnosis'
                failure.text = '\n'.join(line for line in text.splitlines() if line.lstrip().startswith('at '))
        node.set('originalXmlSha256', source_hash)
        ET.ElementTree(node).write(junit / source.name, encoding='utf-8', xml_declaration=True)
    safe_lines = [line.rstrip() for line in raw.splitlines() if
                  line.startswith(('> Task', 'BUILD ', 'FAILURE:', 'Execution failed', 'Gradle Test Executor')) or
                  re.match(r'^\S.* > .* (FAILED|SKIPPED)$', line)]
    (output / 'gradle.log').write_text('\n'.join(safe_lines).rstrip() + '\n')
    summary = {'command': command, 'exitCode': exit_code, 'elapsedSeconds': elapsed,
               'rawLogSha256': hashlib.sha256(private_log.read_bytes()).hexdigest(),
               'sqlStatesObserved': sorted({state for pair in re.findall(r'SQLState[:= ]+([0-9A-Z]{5})|SQLSTATE[:= ]+[\x27\x22]?([0-9A-Z]{5})', raw) for state in pair if state}),
               'counts': {name: sum(c['status'] == value for c in cases)
                          for name, value in [('passed', 'Pass'), ('failed', 'Fail'), ('skipped', 'Skipped')]},
               'cases': cases}
    summary['counts']['total'] = len(cases)
    (output / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['baseline', 'stress', 'final', 'diagnostic', 'archive-baseline'])
    parser.add_argument('output', type=Path)
    parser.add_argument('--rounds', type=int, default=5)
    args = parser.parse_args()
    assert 5 <= args.rounds <= 10
    args.output.mkdir(parents=True, exist_ok=True)
    patterns = STRESS if args.mode in ('stress', 'diagnostic') else FINAL if args.mode == 'final' else BASELINE
    command = ['bash', './gradlew', '--offline', '--no-daemon', '--max-workers=1', 'test', '--rerun-tasks']
    for pattern in patterns:
        command += ['--tests', pattern]
    if args.mode == 'archive-baseline':
        assert 'BUILD SUCCESSFUL' in Path('/tmp/cloude-vp08-baseline.log').read_text()
        result = collect(args.output / 'baseline', Path('/tmp/cloude-vp08-baseline.log'), 0, command, None)
        print(json.dumps({'baseline': result['counts']}), flush=True)
        return
    rounds = args.rounds if args.mode == 'stress' else 1
    for index in range(1, rounds + 1):
        output = args.output / (f'stress-{index:02}' if args.mode == 'stress' else args.mode)
        output.mkdir()  # Refuse to overwrite evidence.
        private = Path(tempfile.mkdtemp(prefix='cloude-vp08-', dir='/tmp'))
        env = dict(os.environ, VP08_EVIDENCE_DIR=str(output.resolve() / 'snapshots'))
        env.setdefault('JAVA_HOME', '/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home')
        env.setdefault('DOCKER_HOST', 'unix:///Users/dllv/.docker/run/docker.sock')
        started = time.monotonic()
        with (private / 'gradle.log').open('w') as log:
            result = subprocess.run(['caffeinate', '-i'] + command, cwd=BACKEND, env=env,
                                    stdout=log, stderr=subprocess.STDOUT)
        summary = collect(output, private / 'gradle.log', result.returncode, command, time.monotonic() - started)
        print(json.dumps({'run': output.name, 'exit': result.returncode, 'counts': summary['counts'],
                          'privateLog': str(private / 'gradle.log')}), flush=True)
        # Never hide an unstable round behind subsequent green rounds.
        if result.returncode or summary['counts']['failed'] or summary['counts']['skipped'] or not summary['cases']:
            raise SystemExit(1)


if __name__ == '__main__':
    main()

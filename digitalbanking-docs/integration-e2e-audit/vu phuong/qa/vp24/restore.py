#!/usr/bin/env python3
"""Restore the encrypted VP-24 source snapshot into a new QA database."""
import datetime
from decimal import Decimal
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import uuid

HERE = Path(__file__).resolve().parent
state, d4, output = (Path(value).resolve() for value in sys.argv[1:4])
runtime = json.loads((state / "runtime.json").read_text())
source = runtime["project"]
assert re.fullmatch(r"banking-qa-vp24-[a-f0-9]{8}", source)
restore = source + "-restore"
reference = json.loads((d4 / "result.json").read_text())
assert reference["status"] == "PASS"
rate_check = next((row for row in reference["checks"] if row["name"] == "rate limit and forwarded-header spoof"), None)
cooldown = (datetime.datetime.fromisoformat(reference["finishedAt"].replace("Z", "+00:00")).timestamp()
            + rate_check["retryAfter"] + 1) if rate_check else 0
assert cooldown <= time.time() + 62, "Unexpected QA login cooldown"
reference = reference["transfer"]["reference"]
assert re.fullmatch(r"TXN[0-9]{8}[A-Z0-9]{8,20}", reference)
report = {"status": "FAIL", "source": source, "restore": restore, "timeline": {}}
os.umask(0o077)
output.mkdir()
artifact = Path(tempfile.mkdtemp(prefix="backup-", dir=state))
secure = artifact / "key"
secure.write_text(secrets.token_urlsafe(48))
backup = artifact / "digital-banking.pgp"
# macOS Unix-domain socket paths cannot fit a long /var/folders state path.
keyring = Path(tempfile.mkdtemp(prefix="vp24-gpg-", dir="/tmp"))
node = os.environ.get("VP24_NODE", "node")


def execute(args, *, input_text=None, timeout=150):
    return subprocess.run(args, input=input_text, text=True, capture_output=True, check=True, timeout=timeout).stdout.strip()


def psql(project, statement, *, user="postgres", arguments=(), database="digital_banking"):
    return execute(["docker", "exec", "-i", project + "-postgres-1", "psql", "-qAtX", "-v", "ON_ERROR_STOP=1",
                    "-U", user, "-d", database, *arguments], input_text=statement)


def stack(action):
    subprocess.run(["python3", str(HERE / "stack.py"), action, str(state)], check=True)


def data_time(project):
    return psql(project, "SELECT clock_timestamp();")


def stamp(label):
    report["timeline"][label] = datetime.datetime.now(datetime.timezone.utc).isoformat()


def snapshot(project):
    account_ids = psql(project, "SELECT account_id FROM banking.account WHERE account_no_last4 IN ('0011','0012') ORDER BY account_no_last4;")
    a, b = account_ids.splitlines()
    document = json.loads(psql(project, (HERE.parent / "vp03" / "snapshot.sql").read_text(), arguments=("-v",
        f"source={a}", "-v", f"destination={b}", "-v", f"reference={reference}")))
    document.pop("capturedAt")
    document["usage"] = json.loads(psql(project, """
        BEGIN READ ONLY;
        SELECT coalesce(jsonb_agg(jsonb_build_object('customer',customer_id::text,'day',usage_date,
            'amount',used_amount::text,'count',transfer_count) ORDER BY usage_id),'[]') FROM banking.limit_usage;
        COMMIT;
        """))
    document["counts"] = json.loads(psql(project, """
        BEGIN READ ONLY;
        SELECT jsonb_build_object('transfers',(SELECT count(*) FROM banking.transfer),
            'ledger',(SELECT count(*) FROM banking.ledger_entry),
            'movement',(SELECT count(*) FROM banking.account_transfer_movement),
            'idempotency',(SELECT count(*) FROM banking.idempotency_record),
            'reservation',(SELECT count(*) FROM banking.limit_transfer_reservation),
            'usageEffects',(SELECT count(*) FROM banking.limit_transfer_usage_effect),
            'outbox',(SELECT count(*) FROM banking.notification),
            'audit',(SELECT count(*) FROM banking.audit_log));
        COMMIT;
        """))
    return document


def validate_money(document):
    transfer = document["transfer"]
    amount = Decimal(transfer["amount"])
    assert amount == Decimal("10000000.00") and transfer["status"] == "COMPLETED"
    accounts = {row["last4"]: row for row in document["accounts"]}
    source_account, destination_account = accounts["0011"], accounts["0012"]
    for account, expected in [(source_account, Decimal("50000000.00") - amount), (destination_account, amount)]:
        assert Decimal(account["available"]) == Decimal(account["ledger"]) == expected >= 0
    for line, account, kind, sequence in zip(document["ledger"], [source_account, destination_account],
                                              ["DEBIT", "CREDIT"], [1, 2], strict=True):
        assert line["accountId"] == account["id"] and line["type"] == kind and line["sequence"] == sequence
        assert Decimal(line["amount"]) == amount and line["currency"] == transfer["currency"] == "VND"
        assert line["correlationId"] == transfer["correlationId"] and line["balanceAfter"] == account["ledger"]
    assert document["movement"] == {"sourceAccountId": source_account["id"], "destinationAccountId": destination_account["id"],
        "amount": transfer["amount"], "currency": "VND"}
    assert document["idempotency"] == {"status": "COMPLETED", "responseStatus": 201}
    assert document["reservation"] == {"state": "SETTLED", "effectCount": 1, "amount": transfer["amount"]}
    assert document["usageEffects"] == [{"scope": "CUSTOMER", "amount": transfer["amount"], "count": 1}]
    assert len(document["usage"]) == 1 and Decimal(document["usage"][0]["amount"]) == amount
    assert document["usage"][0]["count"] == 1
    assert [row["action"] for row in document["audit"]] == ["TRANSFER_CREATED", "TRANSFER_COMPLETED"]
    assert all(row["correlationId"] == transfer["correlationId"] and row["outcome"] == "SUCCESS" for row in document["audit"])
    assert len(document["outbox"]) == 1
    notice = document["outbox"][0]
    assert notice["status"] == "SENT" and notice["reference"] == transfer["reference"]
    assert notice["correlationId"] == transfer["correlationId"]
    assert notice["accountMasked"] == "**** **** " + destination_account["last4"]
    for name, expected in [("transfers", 1), ("ledger", 2), ("movement", 1), ("idempotency", 1),
                           ("reservation", 1), ("usageEffects", 1), ("outbox", 1)]:
        assert document["counts"][name] == expected


def pipeline(producer, consumer):
    with subprocess.Popen(producer, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as upstream:
        with subprocess.Popen(consumer, stdin=upstream.stdout, stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL) as downstream:
            upstream.stdout.close()
            downstream_rc = downstream.wait(timeout=90)
        upstream_rc = upstream.wait(timeout=90)
    if (upstream_rc, downstream_rc) != (0, 0):
        raise RuntimeError(f"Backup or restore pipe failed: {(upstream_rc, downstream_rc)}")


def rejected_sql(project, table, role, statement):
    proc = subprocess.run(["docker", "exec", "-i", project + "-postgres-1", "psql", "-qAtX", "-v", "ON_ERROR_STOP=1",
                           "-U", role, "-d", "digital_banking"], input=f"BEGIN; {statement}; ROLLBACK;",
                          text=True, capture_output=True, timeout=10)
    error = proc.stderr.lower()
    assert proc.returncode != 0
    assert ("permission denied for table " + table) in error if role == "banking_app" else "append-only" in error
    return proc.returncode


gpg = ["gpg", "--homedir", str(keyring), "--batch", "--pinentry-mode", "loopback", "--passphrase-file", str(secure)]
try:
    # Preserve the production quota; let the D4 rate-limit window expire before
    # the backup/marker measurements instead of resetting or raising it.
    while time.time() < cooldown:
        time.sleep(min(1, cooldown - time.time()))
    before = snapshot(source)
    (output / "before.json").write_text(json.dumps(before, indent=2) + "\n")
    validate_money(before)
    assert before["transfer"]["status"] == "COMPLETED" and len(before["ledger"]) == 2
    assert before["outbox"][0]["status"] == "SENT"
    backup_time = data_time(source)
    stamp("backupStarted")
    pipeline(["docker", "exec", source + "-postgres-1", "pg_dump", "-U", "postgres", "-d", "digital_banking",
              "--format=custom"],
             gpg + ["--symmetric", "--cipher-algo", "AES256", "--output", str(backup), "-"])
    stamp("encryptedBackupCompleted")
    report["encryptedBackup"] = {"bytes": backup.stat().st_size, "format": "PG custom + GPG AES256",
        "snapshotLowerBound": backup_time}
    with backup.open("rb") as stream:
        report["encryptedBackup"]["sha256"] = hashlib.file_digest(stream, "sha256").hexdigest()

    execute([node, str(HERE / "d4.mjs"), str(state), str(output / "marker"), "marker"], timeout=45)
    marker = json.loads((output / "marker/result.json").read_text())["transfer"]["reference"]
    assert re.fullmatch(r"TXN[0-9]{8}[A-Z0-9]{8,20}", marker)
    assert psql(source, "SELECT status FROM banking.transfer WHERE reference_no=:'ref';", arguments=("-v", "ref=" + marker)) == "COMPLETED"
    fault_db_time = data_time(source)
    report["faultDbTime"] = fault_db_time
    report["lostMarkerReference"] = marker
    rpo = (datetime.datetime.fromisoformat(fault_db_time) - datetime.datetime.fromisoformat(backup_time)).total_seconds()
    assert 0 <= rpo <= 300
    report["rpoUpperBoundSeconds"] = round(rpo, 3)

    start = time.monotonic()
    stamp("faultInjected")
    stack("source-fault")
    trace = str(uuid.uuid4())
    probe = urllib.request.Request(runtime["origin"] + "/api/v1/health",
                                   headers={"X-Correlation-ID": trace})
    try:
        with urllib.request.urlopen(probe, timeout=10,
                context=ssl.create_default_context(cafile=state / "tls/cert.pem")) as response:
            raise AssertionError(f"Unexpected status after source fault: {response.status}")
    except urllib.error.HTTPError as denied:
        assert denied.code == 503
        assert denied.headers.get_all("X-Correlation-ID") == [trace]
        assert denied.headers["Retry-After"] == "2"
        failure = json.load(denied)
        assert failure["code"] == "SERVICE_UNAVAILABLE" and failure["correlationId"] == trace
        report["sourceFault"] = {"status": denied.code, "code": failure["code"], "correlation": trace}
    stack("source-stop")
    stack("restore-db")
    assert psql(restore, "SELECT to_regclass('banking.transfer') IS NULL;") == "t"
    pipeline(gpg + ["--decrypt", str(backup)],
             ["docker", "exec", "-i", restore + "-postgres-1", "pg_restore", "-U", "postgres",
              "-d", "digital_banking", "--clean", "--if-exists", "--single-transaction", "--exit-on-error"])
    stamp("restoreDatabaseCompleted")
    after = snapshot(restore)
    (output / "restored.json").write_text(json.dumps(after, indent=2) + "\n")
    validate_money(after)
    assert before == after
    assert psql(restore, "SELECT count(*) FROM banking.transfer WHERE reference_no=:'ref';",
                arguments=("-v", "ref=" + marker)) == "0"
    assert psql(source, "SELECT count(*) FROM banking.transfer WHERE reference_no=:'ref';",
                arguments=("-v", "ref=" + marker)) == "1"
    report["financialSnapshotEqual"] = True
    report["lostCommittedTransfers"] = 1

    report["appendOnly"] = {}
    for table in ("audit_log", "ledger_entry"):
        for verb in ("UPDATE", "DELETE", "TRUNCATE"):
            stmt = {"UPDATE": f"UPDATE banking.{table} SET created_at=created_at WHERE false",
                    "DELETE": f"DELETE FROM banking.{table} WHERE false", "TRUNCATE": f"TRUNCATE banking.{table}"}[verb]
            if table == "audit_log" and verb == "UPDATE":
                stmt = "UPDATE banking.audit_log SET recorded_at=recorded_at WHERE false"
            report["appendOnly"][table + ":" + verb] = rejected_sql(restore, table, "banking_app", stmt)
        # audit_log's trigger is FOR EACH ROW: a no-op DELETE cannot exercise it.
        rejected_sql(restore, table, "postgres", f"DELETE FROM banking.{table}")
    report["ownerTriggerDenies"] = ["audit_log", "ledger_entry"]
    stamp("financialValidationCompleted")

    with tempfile.TemporaryDirectory(prefix="vp24-audit-") as expanded:
        subprocess.run(["unzip", "-q", str(state / "app.jar"), "BOOT-INF/classes/*", "BOOT-INF/lib/*", "-d", expanded], check=True)
        classpath = str(Path(expanded) / "BOOT-INF/classes") + ":" + str(Path(expanded) / "BOOT-INF/lib/*")
        execute(["javac", "--release", "21", "--class-path", classpath, "-d", expanded,
                 str(HERE.parent / "vp22" / "AuditVerify.java")], timeout=60)
        # Run inside the private Docker network: Docker Desktop DB IPs are not host-routable.
        # Only this read-only verifier container sees the private config; no DB port is published.
        verifier = ["docker", "run", "--rm", "--user", "0:0",
            "--network", restore + "_banking-net", "--read-only", "--tmpfs", "/tmp",
            "--mount", f"type=bind,src={expanded},dst=/verify,readonly",
            "--mount", f"type=bind,src={state},dst=/state,readonly",
            "--entrypoint", "java", runtime["image"], "--class-path",
            "/verify:/verify/BOOT-INF/classes:/verify/BOOT-INF/lib/*", "AuditVerify", "/state", "postgres"]
        report["chain"] = json.loads(execute(verifier, timeout=60))
        # Tamper a separate database cloned before serving traffic. Keep the damaged
        # chain for investigation; never repair or rewrite the clean restored chain.
        psql(restore, "CREATE DATABASE vp24_tamper TEMPLATE digital_banking;")
        psql(restore, """BEGIN;
            ALTER TABLE banking.audit_log DISABLE TRIGGER USER;
            UPDATE banking.audit_log SET record_hash=repeat('0',64)
                WHERE audit_id=(SELECT min(audit_id) FROM banking.audit_log);
            ALTER TABLE banking.audit_log ENABLE TRIGGER USER;
            COMMIT;""", database="vp24_tamper")
        tampered = subprocess.run(verifier + ["vp24_tamper"], text=True, capture_output=True, timeout=60)
        assert tampered.returncode == 1
        report["databaseTamper"] = json.loads(tampered.stdout)
        assert report["databaseTamper"]["status"] == "MISMATCH" and report["databaseTamper"]["reason"] == "RECORD_HASH"
        assert json.loads(execute(verifier, timeout=60))["status"] == "PASS"
    assert report["chain"]["status"] == "PASS" and report["chain"]["tamperedHash"] == "RECORD_HASH"
    stamp("auditValidationCompleted")
    stack("restore-up")
    execute([node, str(HERE / "d4.mjs"), str(state), str(output / "smoke"), "restore-smoke"], timeout=50)
    stamp("httpsSmokeCompleted")
    report["rtoSeconds"] = round(time.monotonic() - start, 3)
    assert report["rtoSeconds"] <= 1800
    stamp("exerciseCompleted")
    report["status"] = "PASS"
finally:
    secure.unlink(missing_ok=True)
    shutil.rmtree(keyring)
    (output / "restore.json").write_text(json.dumps(report, indent=2) + "\n")

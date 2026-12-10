#!/usr/bin/env python3
"""Isolated module reproduction, using natural 30s leases and a 4s healthy port."""
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
output = Path(sys.argv[1]).resolve()
output.mkdir(exist_ok=False)
os.umask(0o077)
state = Path(tempfile.mkdtemp(prefix="cloude-vp25-notification-"))
project = "banking-qa-vp25-notification-" + secrets.token_hex(4)
config = {"DB_APP_PASSWORD": secrets.token_urlsafe(32), "POSTGRES_PASSWORD": secrets.token_urlsafe(32)}
(state / "config.json").write_text(json.dumps(config))
(state / "postgres.env").write_text("POSTGRES_PASSWORD=" + config["POSTGRES_PASSWORD"] + "\nPOSTGRES_DB=vp25_notification\n")
log = (state / "private.log").open("w")
report = {"project": project, "status": "FAIL", "cleanup": False,
          "cleanupScope": "container and network; private state and named data volume retained",
          "dataVolume": project + "-data", "volumeRetained": True,
          "probeSha256": hashlib.sha256((HERE / "SlowNotificationProbe.java").read_bytes()).hexdigest()}


def run(args, **kwargs):
    return subprocess.run(args, stdout=log, stderr=subprocess.STDOUT, check=True, **kwargs)


try:
    run(["docker", "network", "create", "--label", "qa.task=VP-25", project])
    run(["docker", "volume", "create", "--label", "qa.task=VP-25", project + "-data"])
    run(["docker", "run", "-d", "--name", project, "--network", project, "--network-alias", "postgres",
         "--label", "qa.task=VP-25", "--env-file", str(state / "postgres.env"),
         "--mount", f"type=volume,src={project}-data,dst=/var/lib/postgresql/data", "postgres:16-alpine"])
    deadline = time.monotonic() + 45
    # The image's temporary init server only listens on Unix sockets. Wait for
    # TCP so initialization cannot report ready just before its normal restart.
    while subprocess.run(["docker", "exec", project, "pg_isready", "-h", "127.0.0.1", "-U", "postgres", "-d", "vp25_notification"],
                         stdout=log, stderr=subprocess.STDOUT).returncode:
        if time.monotonic() > deadline:
            raise RuntimeError("Probe PostgreSQL did not start")
        time.sleep(0.25)
    schema = "CREATE ROLE banking_app LOGIN PASSWORD '" + config["DB_APP_PASSWORD"] + "'; CREATE SCHEMA banking; GRANT USAGE ON SCHEMA banking TO banking_app;\n"
    schema += (ROOT / "digitalbanking-backend/src/test/resources/notification/notification-schema.sql").read_text()
    schema += """INSERT INTO banking.notification(customer_id,transfer_id,notification_type,channel,template_code,payload_masked,correlation_id,next_retry_at)
        SELECT 1,g,'TRANSFER_RESULT','SMS','TRANSFER_SUCCESS','{}'::jsonb,'vp25-slow-'||g,clock_timestamp()-interval '1 second'
        FROM generate_series(1,50) g;"""
    run(["docker", "exec", "-i", project, "psql", "-qX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "vp25_notification"], input=schema, text=True)
    jar = ROOT / "digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar"
    report["jarSha256"] = hashlib.sha256(jar.read_bytes()).hexdigest()
    expanded = state / "classes"
    run(["unzip", "-q", str(jar), "BOOT-INF/classes/*", "BOOT-INF/lib/*", "-d", str(expanded)])
    run(["javac", "--release", "21", "--class-path", str(expanded / "BOOT-INF/classes") + ":" + str(expanded / "BOOT-INF/lib/*"),
         "-d", str(expanded), str(HERE / "SlowNotificationProbe.java")])
    result = subprocess.run(["docker", "run", "--rm", "--user", "0:0", "--read-only", "--tmpfs", "/tmp",
        "--network", project, "--mount", f"type=bind,src={expanded},dst=/verify,readonly",
        "--mount", f"type=bind,src={state},dst=/state,readonly", "--entrypoint", "java", "cloude-vp01-backend:bdee2c9",
        "--class-path", "/verify:/verify/BOOT-INF/classes:/verify/BOOT-INF/lib/*", "SlowNotificationProbe", "/state"],
        capture_output=True, text=True, timeout=250)
    log.write(result.stdout + result.stderr)
    report.update(json.loads(result.stdout.splitlines()[-1]))
    report["exitCode"] = result.returncode
finally:
    stop = subprocess.run(["docker", "rm", "-f", project], stdout=log, stderr=subprocess.STDOUT)
    network = subprocess.run(["docker", "network", "rm", project], stdout=log, stderr=subprocess.STDOUT)
    report["cleanup"] = stop.returncode == network.returncode == 0
    (output / "result.json").write_text(json.dumps(report, indent=2) + "\n")
    log.close()
print(json.dumps(report))
raise SystemExit(report.get("exitCode", 1) if report["cleanup"] else 1)

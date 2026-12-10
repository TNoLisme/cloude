#!/usr/bin/env python3
"""Read-only Flyway checksum validation on the fixed VP-01 database."""
import json
import os
from pathlib import Path
import subprocess
import sys

QA = Path(__file__).resolve().parent
ROOT = QA.parents[3]
java_home = os.environ["JAVA_HOME"]  # Select Java 21 per command, not machine-wide.
values = json.loads((Path.home() / ".local/share/cloude-qa/vp01/secrets.json").read_text())
env = dict(os.environ, DB_MIGRATION_PASSWORD=values["DB_MIGRATION_PASSWORD"])
classpath = subprocess.check_output([
    "./gradlew", "--offline", "--no-daemon", "--console=plain", "-q", "-I",
    str(QA / "validation.init.gradle"), "vp01RuntimeClasspath"],
    cwd=ROOT / "digitalbanking-backend", env=env, text=True).strip().splitlines()[-1]
proc = subprocess.run([str(Path(java_home) / "bin/java"), "--class-path", classpath,
    str(QA / "ValidateMigration.java"), str(ROOT / "digitalbanking-backend/src/main/resources/db/migration")],
    env=env, capture_output=True, text=True)
content = proc.stdout + proc.stderr
for value in values.values():
    content = content.replace(value, "[REDACTED]")
Path(sys.argv[1]).write_text(content + "\nexit=" + str(proc.returncode) + "\n")
for line in content.splitlines():
    if line.startswith("VP01_VALIDATION"):
        print(line)
raise SystemExit(proc.returncode)

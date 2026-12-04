#!/usr/bin/env python3
"""Run normal Gradle gates and preserve secret-minimized JUnit per phase."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[5]
RUN = Path(__file__).resolve().parent
phase, *patterns = sys.argv[1:]
assert re.fullmatch(r"[a-z0-9-]+", phase) and patterns
target = RUN / phase
target.mkdir(exist_ok=False)
backend = ROOT / "digitalbanking-backend"
full_check = patterns == ["--check-all"]
cmd = ["./gradlew", "--offline", "--no-daemon", "--max-workers=1", "check" if full_check else "test",
       *([] if full_check else [arg for pattern in patterns for arg in ["--tests", pattern]]),
       "--console=plain", "--rerun-tasks"]
# macOS can suspend local PostgreSQL/JVM while wall-clock HTTP deadlines keep advancing.
# The assertion belongs only to this process and is released when the command exits.
caffeinate = shutil.which("caffeinate") if sys.platform == "darwin" else None
execution_command = [caffeinate, "-i", *cmd] if caffeinate else cmd
env = dict(os.environ, JAVA_HOME="/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home")
input_hashes = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
    for p in sorted((backend / "src/test/java").rglob("*.java"))}
start = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).isoformat()
clock = time.monotonic()
with (target / "gradle.log").open("w") as log:
    proc = subprocess.run(execution_command, cwd=backend, env=env, stdout=log, stderr=subprocess.STDOUT)
summary = {"phase": phase, "startedAt": start, "finishedAt": datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).isoformat(),
           "durationSeconds": round(time.monotonic()-clock, 2), "command": cmd,
           "executionCommand": execution_command, "idleSleepGuard": bool(caffeinate),
           "cwd": str(backend), "javaHome": env["JAVA_HOME"], "exitCode": proc.returncode,
           "head": subprocess.check_output(["git","rev-parse","HEAD"],cwd=ROOT,text=True).strip(),
           "safeDiagnostics": [], "suites": [], "tests": 0, "failures": 0, "errors": 0, "skipped": 0}
junit = target / "junit"
junit.mkdir()
for source in sorted((backend / "build/test-results/test").glob("TEST-*.xml")):
    tree = ET.parse(source)
    suite = tree.getroot()
    for output in [*suite.findall("system-out"), *suite.findall("system-err")]:
        summary["safeDiagnostics"].extend(line for line in (output.text or "").splitlines()
            if line.startswith(("INT09_HTTP_SUMMARY ", "INT09_HTTP_TIMEOUT ")))
    for tag in ("system-out", "system-err"):
        for element in list(suite.iter(tag)):
            for parent in suite.iter():
                if element in list(parent):
                    parent.remove(element)
                    break
    tree.write(junit / source.name, encoding="utf-8", xml_declaration=True)
    row = {key: int(suite.attrib.get(key,0)) for key in ("tests","failures","errors","skipped")}
    row["name"] = suite.attrib["name"]
    row["failedCases"] = [{"name": case.attrib["name"],
        "message": failure.attrib.get("message",""), "type": failure.attrib.get("type","")}
        for case in suite.findall("testcase") for failure in [*case.findall("failure"),*case.findall("error")]]
    summary["suites"].append(row)
    for key in ("tests","failures","errors","skipped"):
        summary[key] += row[key]
summary["passed"] = summary["tests"]-summary["failures"]-summary["errors"]-summary["skipped"]
summary["testSourceHashes"] = input_hashes
(target / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2)+"\n")
print(json.dumps({k:v for k,v in summary.items() if k not in ("testSourceHashes","suites")},ensure_ascii=False),flush=True)
raise SystemExit(proc.returncode)


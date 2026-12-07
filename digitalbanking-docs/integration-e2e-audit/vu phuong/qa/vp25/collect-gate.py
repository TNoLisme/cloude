#!/usr/bin/env python3
"""Archive a fresh full Gradle gate without XML stdout, secrets or assertion bodies."""
import argparse
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[5]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
parser.add_argument("private_log", type=Path)
args = parser.parse_args()
invocation = json.loads((args.output / "invocation.json").read_text())
assert "exitCode" in invocation, "Do not collect while Gradle is still running"
start = datetime.fromisoformat(invocation["startedAtUtc"]).timestamp()
junit = args.output / "junit"
junit.mkdir(exist_ok=False)
cases = []
for path in sorted((ROOT / "digitalbanking-backend/build/test-results/test").glob("TEST-*.xml")):
    assert path.stat().st_mtime >= start, f"Stale JUnit: {path.name}"
    suite = ET.parse(path).getroot()
    for child in list(suite):
        if child.tag != "testcase":
            suite.remove(child)
    for case in suite.findall("testcase"):
        # Parameterized display names may contain synthetic OTP/provider secrets.
        name = re.sub(r"(\[\d+\])\s+.*", r"\1 <parameters redacted>", case.attrib["name"])
        case.set("name", name)
        failures = case.findall("failure") + case.findall("error")
        cases.append({"suite": suite.attrib["name"], "name": name,
            "seconds": float(case.attrib.get("time", 0)),
            "status": "Fail" if failures else "Skipped" if case.find("skipped") is not None else "Pass",
            "failureTypes": [failure.attrib.get("type") for failure in failures]})
        for child in list(case):
            if child.tag in {"system-out", "system-err", "properties"}:
                case.remove(child)
        for failure in failures:
            failure.set("message", "Redacted; see private Gradle diagnostic log")
            failure.text = "\n".join(line for line in (failure.text or "").splitlines() if line.lstrip().startswith("at "))
    suite.set("originalXmlSha256", hashlib.sha256(path.read_bytes()).hexdigest())
    ET.ElementTree(suite).write(junit / path.name, encoding="utf-8", xml_declaration=True)
raw = args.private_log.read_text(errors="replace")
assert cases or invocation["exitCode"] != 0, "A successful gate without fresh JUnit is not verified"
assert invocation["exitCode"] != 0 or all(case["status"] != "Fail" for case in cases), "Successful exit contradicts failing JUnit"
safe = [line for line in raw.splitlines() if line.startswith(("> Task", "BUILD ", "FAILURE:", "Execution failed"))]
(args.output / "gradle.log").write_text("\n".join(safe) + "\n")
summary = {**invocation, "rawLogSha256": hashlib.sha256(args.private_log.read_bytes()).hexdigest(),
           "counts": {status: sum(case["status"] == status for case in cases) for status in ["Pass", "Fail", "Skipped"]},
           "total": len(cases), "suites": len(list(junit.glob("*.xml"))), "cases": cases}
(args.output / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
print(json.dumps({key: summary[key] for key in ["exitCode", "counts", "total", "suites"]}))

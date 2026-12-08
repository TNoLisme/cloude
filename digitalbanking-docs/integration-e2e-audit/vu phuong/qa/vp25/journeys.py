#!/usr/bin/env python3
"""Rerun saved VP journeys on a fresh private database for every scenario."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import urllib.request

HERE = Path(__file__).resolve().parent
QA = HERE.parent
ROOT = HERE.parents[4]
SCENARIOS = {
    "smoke": ("vp03/browser.mjs", []),
    "auth": ("vp25/auth.mjs", []),
    "responsive": ("vp25/responsive.mjs", []),
    "transfer": ("vp07/browser.mjs", []),
    "cutover": ("vp12/browser-cutover.mjs", []),
    "limits": ("vp13/browser-fet09.mjs", []),
    "reads": ("vp14/browser.mjs", []),
    "roles": ("vp15/browser.mjs", []),
    "fraud-boundary": ("vp16/browser.mjs", []),
    "fraud-review": ("vp17/browser.mjs", []),
    "audit-denials": ("vp18/http-audit.mjs", []),
    "audit": ("vp19/browser.mjs", []),
    "notifications": ("vp20/browser.mjs", []),
    "contract": ("vp21/http-contract.mjs", ["after"]),
    "lockout": ("vp23/lockout.mjs", []),
    "admin-denials": ("vp25/admin-denials.mjs", []),
}


def stop_frontend(process, timeout=15):
    process.terminate()
    try:
        process.wait(timeout=timeout)
        return False
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait(timeout=5)
        return True


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("scenarios", nargs="+", choices=SCENARIOS)
    parser.add_argument("--advisory", action="store_true", help="Enable local-rule advisory in the fresh QA stacks")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    private = Path(tempfile.mkdtemp(prefix="cloude-vp25-journeys-"))
    manifest = {"sourceSha": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
                "startedAtUtc": datetime.now(timezone.utc).isoformat(), "scenarios": []}
    # Keep cleanup coordinates and raw logs outside Git; never copy config.json.
    (private / "output.txt").write_text(str(args.output.resolve()))
    print(f"Private QA logs: {private}", flush=True)
    env = os.environ | {"VITE_API_MODE": "api", "VITE_ENABLE_MOCKS": "false", "VITE_API_BASE_URL": "/api/v1",
                       "API_PROXY_TARGET": "http://127.0.0.1:18190", "VITE_QA_ROLE_EXACT_ID": "false",
                       "PYTHONDONTWRITEBYTECODE": "1"}
    jar = ROOT / "digitalbanking-backend/build/libs/digitalbanking-backend-0.1.0-SNAPSHOT.jar"
    stack_flags = ["--advisory"] if args.advisory else []
    for name in args.scenarios:
        state = private / name
        output = args.output / name
        output.mkdir()
        row = {"scenario": name, "status": "FAIL", "startedAtUtc": datetime.now(timezone.utc).isoformat(),
               "runner": SCENARIOS[name][0], "jarSha256": hashlib.sha256(jar.read_bytes()).hexdigest()}
        manifest["scenarios"].append(row)
        vite = None
        started = time.monotonic()
        with (private / (name + ".log")).open("w") as log:
            try:
                with socket.socket() as listener:
                    listener.settimeout(0.2)
                    if listener.connect_ex(("127.0.0.1", 5189)) == 0:
                        raise RuntimeError("The QA frontend port is already owned by another process")
                subprocess.run(["python3.12", str(QA / "vp03/stack.py"), "up", str(state), "--jar", str(jar),
                                "--image", "cloude-vp01-backend:bdee2c9", "--limit-writes", *stack_flags],
                               env=env, stdout=log, stderr=subprocess.STDOUT, check=True)
                vite = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", "--mode", "development",
                    "--host", "127.0.0.1", "--port", "5189", "--strictPort"], cwd=ROOT / "digitalbanking-frontend",
                    env=env, stdout=log, stderr=subprocess.STDOUT)
                deadline = time.monotonic() + 30
                while True:
                    try:
                        with urllib.request.urlopen("http://127.0.0.1:5189/login", timeout=2) as response:
                            assert response.status == 200
                        listeners = subprocess.check_output(["lsof", "-nP", "-iTCP:5189", "-sTCP:LISTEN", "-t"], text=True)
                        assert {int(pid) for pid in listeners.split()} == {vite.pid}, "Frontend listener is not the spawned Vite process"
                        row["frontendListenerMatchesSpawnedProcess"] = True
                        break
                    except OSError:
                        if time.monotonic() >= deadline or vite.poll() is not None:
                            raise RuntimeError("Vite did not become ready")
                        time.sleep(0.25)
                script, prefix = SCENARIOS[name]
                target = output / ("result.json" if name in {"contract", "lockout"} else "observations")
                command = ["node", str(QA / script), *prefix, str(state), str(target)]
                row["command"] = ["node", script, *prefix, "<private-state>", str(target.relative_to(args.output))]
                result = subprocess.run(command, env=env, stdout=log, stderr=subprocess.STDOUT, timeout=480)
                row["exitCode"] = result.returncode
                row["status"] = "PASS" if result.returncode == 0 else "FAIL"
                runtime = json.loads((state / "runtime.json").read_text())
                row["project"] = runtime["project"]
                (output / "runtime.json").write_text(json.dumps(runtime, indent=2) + "\n")
                raw = subprocess.run(["docker", "logs", runtime["project"] + "-backend-1"], capture_output=True, text=True, check=True)
                payload = raw.stdout + raw.stderr
                secrets = json.loads((state / "config.json").read_text())["secrets"]
                assert not any(value in payload for value in secrets.values()), "Private value found in backend log"
                events = []
                for line in payload.splitlines():
                    try:
                        entry = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    if entry.get("correlation_id"):
                        events.append({key: value for key, value in entry.items() if key in {
                            "timestamp", "event", "correlation_id", "request_id", "route", "status", "action", "outcome"}})
                (output / "http-events.jsonl").write_text("".join(json.dumps(entry) + "\n" for entry in events))
                for artifact in output.rglob("*"):
                    if artifact.is_file() and artifact.suffix in {".json", ".jsonl", ".csv"}:
                        assert not any(value in artifact.read_text() for value in secrets.values()), "Private value in artifact"
            except Exception as failure:
                row["errorType"] = type(failure).__name__
                row["status"] = "FAIL"
            finally:
                if vite is not None:
                    try:
                        row["frontendForcedKill"] = stop_frontend(vite)
                    except (OSError, subprocess.TimeoutExpired) as failure:
                        row["frontendCleanupErrorType"] = type(failure).__name__
                        row["status"] = "FAIL"
                if (state / "runtime.json").exists():
                    cleanup = subprocess.run(["python3.12", str(QA / "vp03/stack.py"), "down", str(state)],
                                             env=env, stdout=log, stderr=subprocess.STDOUT)
                    row["cleanupExitCode"] = cleanup.returncode
                    if cleanup.returncode:
                        row["status"] = "FAIL"
                row["elapsedSeconds"] = round(time.monotonic() - started, 3)
                (args.output / "journeys.json").write_text(json.dumps(manifest, indent=2) + "\n")
                print(name, row["status"], row.get("exitCode"), flush=True)
    raise SystemExit(0 if all(row["status"] == "PASS" for row in manifest["scenarios"]) else 1)


if __name__ == "__main__":
    main()

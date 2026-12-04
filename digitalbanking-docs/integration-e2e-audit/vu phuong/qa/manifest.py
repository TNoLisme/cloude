#!/usr/bin/env python3
"""Collect allowlisted VP-01 metadata. Never export Docker Config.Env in full."""
import hashlib
import json
import os
import re
from pathlib import Path
import subprocess
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[4]
OUT = Path(sys.argv[1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)


def command(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True).strip()


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


manifest = {"task": "VP-01", "recordedAt": datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).isoformat(),
            "worktree": str(ROOT), "branch": command("git", "branch", "--show-current"),
            "feSha": command("git", "rev-parse", "HEAD"), "beSha": command("git", "rev-parse", "HEAD"),
            "project": "banking-qa-vp01", "timezone": "Asia/Ho_Chi_Minh",
            "ports": {"backend": 18180, "postgres": 15532, "mailbox": 18181, "frontend": 5181},
            "frontendMode": {"VITE_API_MODE": "api", "VITE_ENABLE_MOCKS": "false", "VITE_API_BASE_URL": "/api/v1", "API_PROXY_TARGET": "http://127.0.0.1:18180"},
            "sources": {}, "containers": []}
manifest["workingTree"] = command("git", "status", "--short").splitlines()
for folder in ["digitalbanking-backend", "digitalbanking-frontend"]:
    files = command("git", "ls-files", "--", folder).splitlines()
    entries = [{"path": p, "sha256": digest(ROOT / p)} for p in files]
    sha = hashlib.sha256()
    for item in entries:
        sha.update((item["path"] + "\0" + item["sha256"] + "\n").encode())
    manifest["sources"][folder] = {"trackedFileCount": len(entries), "treeSha256": sha.hexdigest(), "files": entries}
api = ROOT / "digitalbanking-docs/openapi/digital-banking-v1.yaml"
manifest["openapi"] = {"path": str(api.relative_to(ROOT)), "version": re.search(r"^  version: (.+)$", api.read_text(), re.M).group(1), "sha256": digest(api)}
manifest["pnpmLockSha256"] = digest(ROOT / "digitalbanking-frontend/pnpm-lock.yaml")
manifest["host"] = {"docker": command("docker", "version", "--format", "{{.Client.Version}} / {{.Server.Version}}"), "compose": command("docker", "compose", "version")}
node = os.environ["VP01_NODE_BIN"]
manifest["toolchain"] = {"nodeBinary": node, "node": command(node, "--version"), "pnpm": command("corepack", "pnpm", "--version")}
assert manifest["toolchain"]["node"] == "v22.14.0"
assert manifest["toolchain"]["pnpm"] == "10.34.9"
allowed = {"SPRING_PROFILES_ACTIVE", "APP_VERSION", "APP_TIMEZONE", "DB_NAME", "DB_APP_USER",
           "APP_QA_SEED", "APP_CORS_ALLOWED_ORIGINS", "APP_COOKIE_SECURE", "APP_TRANSFER_RECOVERY_ENABLED",
           "APP_NOTIFICATION_WORKER_ENABLED", "APP_NOTIFICATION_SMS_ENABLED"}
for service in ["postgres", "sms", "backend"]:
    data = json.loads(command("docker", "inspect", "banking-qa-vp01-" + service + "-1"))[0]
    manifest["containers"].append({"service": service, "containerId": data["Id"], "imageId": data["Image"],
        "image": data["Config"]["Image"], "created": data["Created"], "status": data["State"]["Status"],
        "health": data["State"].get("Health", {}).get("Status"), "project": data["Config"]["Labels"]["com.docker.compose.project"],
        "environment": dict(x.split("=", 1) for x in data["Config"]["Env"] if x.split("=", 1)[0] in allowed)})
manifest["backendJava"] = subprocess.run(["docker", "exec", "banking-qa-vp01-backend-1", "java", "-version"], capture_output=True, text=True, check=True).stderr.strip().splitlines()
manifest["backendJarSha256"] = command("docker", "exec", "banking-qa-vp01-backend-1", "sha256sum", "/app/app.jar").split()[0]
manifest["feBuildFiles"] = [{"path": str(p.relative_to(ROOT)), "sha256": digest(p)} for p in sorted((ROOT / "digitalbanking-frontend/dist").rglob("*")) if p.is_file()]
manifest["qaScriptFiles"] = [{"path": str(p.relative_to(ROOT)), "sha256": digest(p)} for p in sorted(Path(__file__).parent.iterdir()) if p.is_file()]
manifest["volume"] = json.loads(command("docker", "volume", "inspect", "banking-qa-vp01_postgres-data"))[0]
(OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
print("Saved allowlisted manifest; images/JAR/FE build/contract/lock/source hashes and runtime flags.")

#!/usr/bin/env python3
"""Disposable VP-01 only. Secrets stay outside the repository, never in output."""
import argparse
import base64
import json
import os
from pathlib import Path
import secrets
import subprocess
import time

ROOT = Path(__file__).resolve().parents[4]
BACKEND = ROOT / "digitalbanking-backend"
PROJECT = "banking-qa-vp01"
STATE = Path.home() / ".local/share/cloude-qa/vp01"


def environment():
    STATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    STATE.chmod(0o700)
    path = STATE / "secrets.json"
    if not path.exists():
        values = {key: secrets.token_urlsafe(32) for key in (
            "APP_QA_PASSWORD", "QA_SMS_TOKEN", "DB_APP_PASSWORD",
            "DB_MIGRATION_PASSWORD", "POSTGRES_SUPERUSER_PASSWORD")}
        values.update({key: base64.b64encode(secrets.token_bytes(32)).decode()
                       for key in ("APP_PII_AES_KEY_BASE64", "APP_HMAC_KEY_BASE64")})
        with open(path, "x", opener=lambda p, flags: os.open(p, flags, 0o600)) as f:
            json.dump(values, f)
    values = json.loads(path.read_text())
    # No inherited .env or shell setting can redirect this project to a shared DB.
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(("APP_", "DB_", "QA_", "POSTGRES_", "SPRING_", "BACKEND_"))}
    env.update(values)
    env.update(BACKEND_PORT="18180", POSTGRES_PORT="15532", QA_SMS_PORT="18181",
               DB_NAME="digital_banking", DB_APP_USER="banking_app",
               DB_MIGRATION_USER="banking_migrator", APP_TIMEZONE="Asia/Ho_Chi_Minh",
               APP_CORS_ALLOWED_ORIGINS="http://127.0.0.1:5181",
               APP_COOKIE_SECURE="false", APP_VERSION="vp01-bdee2c9")
    return env, values


def compose_args():
    return ["docker", "compose", "-p", PROJECT, "--env-file", "/dev/null",
            "-f", str(BACKEND / "compose.yaml"), "-f", str(BACKEND / "compose.qa.yaml"),
            "-f", str(Path(__file__).with_name("compose.vp01.yaml"))]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["up", "status", "down", "reset", "logs"])
    parser.add_argument("--confirm-reset", default="")
    args = parser.parse_args()
    if args.action == "reset" and args.confirm_reset != PROJECT:
        parser.error("reset requires --confirm-reset=banking-qa-vp01; deletes only VP-01 volume")
    env, sensitive = environment()
    commands = {
        "up": ["up", "--build", "--wait", "--wait-timeout", "240"],
        "status": ["ps", "--format", "json"],
        "down": ["down"],
        "reset": ["down", "--volumes"],
        "logs": ["logs", "--no-color", "backend"],
    }
    proc = subprocess.Popen(compose_args() + commands[args.action], cwd=BACKEND, env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for line in proc.stdout:
        for value in sensitive.values():
            line = line.replace(value, "[REDACTED]")
        print(line, end="", flush=True)
    code = proc.wait()
    if code == 0 and args.action == "up":
        deadline = time.monotonic() + 60
        while True:
            seeded = subprocess.run([
                "docker", "exec", PROJECT + "-postgres-1", "psql", "-XAt", "-U", "postgres",
                "-d", "digital_banking", "-c",
                "SELECT count(*) FROM banking.app_user WHERE username LIKE 'qa-%'"],
                capture_output=True, text=True)
            if seeded.returncode == 0 and seeded.stdout.strip() == "6":
                print("PASS: LocalQaSeed committed 6 synthetic actors.")
                break
            if time.monotonic() >= deadline:
                raise SystemExit("QA seed not ready within 60s; inspect backend logs before retrying")
            time.sleep(0.5)
    raise SystemExit(code)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Start or stop the isolated VP-03 PostgreSQL/SMS stack around a built JAR."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess

ROOT = Path(__file__).resolve().parents[5]
BACKEND = ROOT / "digitalbanking-backend"
PORTS = {"backend": 18190, "postgres": 15534, "mailbox": 18191, "frontend": 5189}
ORIGIN = "http://127.0.0.1:5189"


def create_config(state):
    passwords = {key: secrets.token_urlsafe(32) for key in (
        "APP_QA_PASSWORD", "QA_SMS_TOKEN", "DB_APP_PASSWORD",
        "DB_MIGRATION_PASSWORD", "POSTGRES_SUPERUSER_PASSWORD",
    )}
    keys = {key: base64.b64encode(secrets.token_bytes(32)).decode() for key in (
        "APP_PII_AES_KEY_BASE64", "APP_HMAC_KEY_BASE64",
    )}
    config = {"project": f"banking-qa-vp03-{secrets.token_hex(4)}", "secrets": passwords | keys}
    with open(state / "config.json", "x", opener=lambda path, flags: os.open(path, flags, 0o600)) as output:
        json.dump(config, output)
    return config


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("up", "down"))
    parser.add_argument("state", type=Path)
    parser.add_argument("--jar", type=Path)
    parser.add_argument("--image")
    parser.add_argument("--limit-writes", action="store_true",
                        help="Configure the DEC-AUDIT-002 ceilings for maker–checker QA")
    parser.add_argument("--advisory", action="store_true", help="Enable advisory with the local rule scorer")
    parser.add_argument("--trusted-devices", action="store_true", help="Enable real WebAuthn on explicit localhost QA origin")
    args = parser.parse_args()
    state = args.state.resolve()
    if state == ROOT or ROOT in state.parents:
        parser.error("Use a private state directory outside the checkout")
    if args.action == "up" and (not args.jar or not args.jar.is_file() or not args.image):
        parser.error("up requires --jar and --image")
    state.mkdir(mode=0o700, parents=True, exist_ok=True)
    config_path = state / "config.json"
    runtime_path = state / "runtime.json"
    config = json.loads(config_path.read_text()) if config_path.exists() else create_config(state)
    if args.action == "up":
        jar = state / "app.jar"
        if args.jar.resolve() != jar:
            jar.write_bytes(args.jar.read_bytes())
        jar.chmod(0o644)
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
        runtime = {"project": config["project"], "sourceSha": head, "image": args.image,
                   "jarSha256": hashlib.sha256(jar.read_bytes()).hexdigest(), "ports": PORTS,
                   "limitWrites": args.limit_writes, "trustedDevices": args.trusted_devices,
                   "advisory": args.advisory}
        runtime_path.write_text(json.dumps(runtime, indent=2) + "\n")
    else:
        runtime = json.loads(runtime_path.read_text())
    env = {key: value for key, value in os.environ.items()
           if not key.startswith(("APP_", "DB_", "QA_", "VP03_", "POSTGRES_", "SPRING_", "BACKEND_", "COMPOSE_"))}
    env.update(config["secrets"], VP03_JAR=str(state / "app.jar"), VP03_JAVA_IMAGE=runtime["image"],
               BACKEND_PORT=str(PORTS["backend"]), POSTGRES_PORT=str(PORTS["postgres"]),
               QA_SMS_PORT=str(PORTS["mailbox"]), APP_CORS_ALLOWED_ORIGINS="http://localhost:5189" if runtime.get("trustedDevices") else ORIGIN,
               VP03_FIDO_ENABLED="true" if runtime.get("trustedDevices") else "false",
               VP03_ADVISORY_ENABLED="true" if runtime.get("advisory") else "false",
               APP_COOKIE_SECURE="false", APP_VERSION=runtime["sourceSha"], APP_TIMEZONE="Asia/Ho_Chi_Minh")
    if runtime.get("limitWrites"):
        env.update(APP_LIMIT_POLICY_MAX_PER_TRANSACTION="50000000.00",
                   APP_LIMIT_POLICY_MAX_DAILY="100000000.00")
    compose = ["docker", "compose", "-p", config["project"], "--env-file", "/dev/null",
               "-f", str(BACKEND / "compose.yaml"), "-f", str(BACKEND / "compose.qa.yaml"),
               "-f", str(Path(__file__).with_name("compose.yaml"))]
    action = ["up", "--no-build", "--pull", "never", "--wait", "--wait-timeout", "120"] \
        if args.action == "up" else ["down", "--timeout", "8"]
    subprocess.run(compose + action, cwd=BACKEND, env=env, check=True)


if __name__ == "__main__":
    main()

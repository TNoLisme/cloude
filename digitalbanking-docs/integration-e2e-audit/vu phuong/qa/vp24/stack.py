#!/usr/bin/env python3
"""Disposable VP-24 demo topology. Only Nginx publishes ports."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
reference = importlib.util.spec_from_file_location("vp03_stack", HERE.parent / "vp03" / "stack.py")
vp03 = importlib.util.module_from_spec(reference)
reference.loader.exec_module(vp03)
ORIGIN = "https://localhost:18443"


def manifest(root):
    digest = hashlib.sha256()
    for entry in sorted(root.rglob("*")):
        if entry.is_file():
            digest.update(str(entry.relative_to(root)).encode() + b"\0")
            with entry.open("rb") as payload:
                digest.update(hashlib.file_digest(payload, "sha256").digest())
    return digest.hexdigest()


def compose(state, stage, project, *command):
    config = json.loads((state / "config.json").read_text())
    runtime = json.loads((state / "runtime.json").read_text())
    if not re.fullmatch(r"banking-qa-vp24-[0-9a-f]{8}(?:-restore)?", project):
        raise ValueError("Use a VP-24 QA project")
    env = {key: value for key, value in os.environ.items()
           if not key.startswith(("APP_", "DB_", "QA_", "VP03_", "VP24_", "POSTGRES_", "SPRING_", "BACKEND_", "COMPOSE_"))}
    env.update(config["secrets"], VP03_JAR=str(state / "app.jar"), VP03_JAVA_IMAGE=runtime["image"],
               VP24_PHASE="local" if stage == "seed" else "demo", VP24_SEED="true" if stage == "seed" else "false",
               VP24_QA_PASSWORD=config["secrets"]["APP_QA_PASSWORD"] if stage == "seed" else "",
               VP24_TLS=str(state / "tls"), VP24_SPA=runtime["spa"], VP24_NGINX=str(HERE / "nginx.conf"),
               APP_CORS_ALLOWED_ORIGINS=ORIGIN, APP_VERSION=runtime["sourceSha"],
               APP_LIMIT_POLICY_MAX_PER_TRANSACTION="50000000.00", APP_LIMIT_POLICY_MAX_DAILY="100000000.00")
    args = ["docker", "compose", "-p", project, "--env-file", "/dev/null"]
    for override in [vp03.BACKEND / "compose.yaml", vp03.BACKEND / "compose.qa.yaml",
                     HERE.parent / "vp03" / "compose.yaml", HERE / "compose.yaml"]:
        args.extend(["-f", str(override)])
    subprocess.run(args + list(command), cwd=vp03.BACKEND, env=env, check=True)


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("up", "source-fault", "source-stop", "restore-db", "restore-up", "down"))
    parser.add_argument("state", type=Path)
    parser.add_argument("--jar", type=Path)
    parser.add_argument("--spa", type=Path)
    parser.add_argument("--image")
    args = parser.parse_args()
    state = args.state.resolve()
    if state == vp03.ROOT or vp03.ROOT in state.parents:
        parser.error("Use a private state directory outside the repo")
    if args.action == "up":
        if not args.jar or not args.jar.is_file() or not args.spa or not (args.spa / "index.html").is_file() or not args.image:
            parser.error("up requires the packaged JAR, compiled SPA and local runtime image")
        state.mkdir(exist_ok=True, parents=True, mode=0o700)
        if (state / "config.json").exists():
            parser.error("Use a fresh state directory for this exercise")
        config = vp03.create_config(state)
        config["project"] = "banking-qa-vp24-" + secrets.token_hex(4)
        (state / "config.json").write_text(json.dumps(config))
        jar = state / "app.jar"
        jar.write_bytes(args.jar.read_bytes())
        jar.chmod(0o644)
        tls = state / "tls"
        tls.mkdir()
        subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2",
                        "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost",
                        "-keyout", str(tls / "key.pem"), "-out", str(tls / "cert.pem")],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        source = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=vp03.ROOT, text=True).strip()
        runtime = {"project": config["project"], "sourceSha": source, "image": args.image,
                   "sourceDirty": bool(subprocess.check_output(["git", "status", "--porcelain"], cwd=vp03.ROOT)),
                   "javaImageId": subprocess.check_output(["docker", "image", "inspect", args.image,
                       "--format", "{{.Id}}"], text=True).strip(),
                   "jarSha256": hashlib.sha256(jar.read_bytes()).hexdigest(), "spa": str(args.spa.resolve()),
                   "spaSha256": manifest(args.spa), "origin": ORIGIN}
        (state / "runtime.json").write_text(json.dumps(runtime, indent=2) + "\n")
        project = runtime["project"]
        compose(state, "seed", project, "up", "--no-build", "--pull", "never", "--wait", "--wait-timeout", "120",
                "postgres", "sms", "backend")
        compose(state, "demo", project, "up", "--no-build", "--pull", "never", "--wait", "--wait-timeout", "120")
        return
    project = json.loads((state / "runtime.json").read_text())["project"]
    restore = project + "-restore"
    if args.action == "source-fault":
        compose(state, "demo", project, "stop", "--timeout", "8", "backend")
    elif args.action == "source-stop":
        compose(state, "demo", project, "stop", "--timeout", "8", "ingress", "backend")
    elif args.action in ("restore-db", "restore-up"):
        services = ("postgres",) if args.action == "restore-db" else ()
        compose(state, "demo", restore, "up", "--no-build", "--pull", "never", "--wait", "--wait-timeout", "120", *services)
    else:
        for name in (project, restore):
            compose(state, "demo", name, "down", "--timeout", "8")


if __name__ == "__main__":
    main()

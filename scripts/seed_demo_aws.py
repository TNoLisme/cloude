#!/usr/bin/env python3
"""Idempotent demo-data loader for the banking schema. Never contacts cloud APIs."""
from __future__ import annotations

import base64
import hashlib
import json
import os
import secrets
import sys
from datetime import datetime, timezone
from decimal import Decimal

import psycopg2
from argon2 import PasswordHasher as Argon2Verifier
from argon2.exceptions import VerificationError
from argon2.low_level import Type, hash_secret
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


# Demo-only credentials; existing username rows are never updated or reset.
CUSTOMERS = (
    ("demo_customer_1", "DemoCustomer#1", "Nguyen Minh An", "0900000101", "100000000101"),
    ("demo_customer_2", "DemoCustomer#2", "Tran Bao Chau", "0900000102", "100000000102"),
    ("demo_customer_3", "DemoCustomer#3", "Le Gia Huy", "0900000103", "100000000103"),
)
SUPPORT_USERS = (
    ("demo_maker", "DemoMaker#1", "STAFF", "OPERATIONS"),
    ("demo_checker", "DemoChecker#1", "STAFF", "ADMIN"),
)


def env(name: str, *, required: bool = True, default: str | None = None) -> str:
    value = os.environ.get(name, default)
    if required and not value:
        raise RuntimeError(f"Required environment variable is missing: {name}")
    return value or ""


def database_connection():
    # Names and defaults mirror application.yml/application-local.yml. Password has no default.
    return psycopg2.connect(
        host=env("DB_HOST", required=False, default="localhost"),
        port=env("DB_PORT", required=False, default="5432"),
        dbname=env("DB_NAME", required=False, default="digital_banking"),
        user=env("DB_APP_USER", required=False, default="banking_app"),
        password=env("DB_APP_PASSWORD"),
        options="-c search_path=banking,public",
        connect_timeout=5,
    )


def load_keys() -> tuple[bytes, bytes]:
    aes = base64.b64decode(env("APP_PII_AES_KEY_BASE64"), validate=True)
    hmac_key = base64.b64decode(env("APP_HMAC_KEY_BASE64"), validate=True)
    if len(aes) != 32 or len(hmac_key) != 32 or secrets.compare_digest(aes, hmac_key):
        raise RuntimeError("AES/HMAC keys must be distinct Base64-encoded 32-byte values")
    return aes, hmac_key


def password_hash(password: str) -> str:
    return hash_secret(
        password.encode("utf-8"), secrets.token_bytes(16), time_cost=3,
        memory_cost=65536, parallelism=4, hash_len=32, type=Type.ID,
    ).decode("ascii")


def encrypt_pii(aes_key: bytes, plaintext: str) -> bytes:
    nonce = secrets.token_bytes(12)
    return nonce + AESGCM(aes_key).encrypt(nonce, plaintext.encode("utf-8"), None)


def hmac_hex(hmac_key: bytes, value: str) -> str:
    import hmac
    return hmac.new(hmac_key, value.encode("utf-8"), hashlib.sha256).hexdigest()


def table_exists(cur, table: str) -> bool:
    cur.execute("SELECT to_regclass(%s) IS NOT NULL", (f"banking.{table}",))
    return cur.fetchone()[0]


def get_user(cur, username: str, password: str, user_type: str) -> int:
    cur.execute(
        "SELECT user_id,password_hash,status,user_type FROM banking.app_user WHERE username=%s",
        (username,),
    )
    row = cur.fetchone()
    if row is None:
        cur.execute(
            """INSERT INTO banking.app_user(username,password_hash,user_type)
               VALUES (%s,%s,%s) ON CONFLICT (username) DO NOTHING""",
            (username, password_hash(password), user_type),
        )
        cur.execute(
            "SELECT user_id,password_hash,status,user_type FROM banking.app_user WHERE username=%s",
            (username,),
        )
        row = cur.fetchone()
    if row is None:
        raise RuntimeError(f"Could not resolve demo user {username}")
    if row[2] != "ACTIVE" or row[3] != user_type:
        raise RuntimeError(f"Existing demo user {username} is not active with the expected type")
    try:
        Argon2Verifier().verify(row[1], password)
    except (VerificationError, ValueError):
        raise RuntimeError(f"Existing demo user {username} has a different password; it was not changed") from None
    return row[0]


def add_role(cur, user_id: int, role_code: str) -> None:
    cur.execute("SELECT role_id FROM banking.role WHERE role_code=%s", (role_code,))
    row = cur.fetchone()
    if row is None:
        raise RuntimeError(f"Required role is absent: {role_code}")
    cur.execute(
        """INSERT INTO banking.user_role(user_id,role_id) VALUES (%s,%s)
           ON CONFLICT DO NOTHING""", (user_id, row[0]),
    )


def seed_core(cur, aes_key: bytes, hmac_key: bytes) -> dict[str, int]:
    users: dict[str, int] = {}
    for username, password, user_type, role in SUPPORT_USERS:
        users[username] = get_user(cur, username, password, user_type)
        add_role(cur, users[username], role)
    for username, password, *_ in CUSTOMERS:
        users[username] = get_user(cur, username, password, "CUSTOMER")
        add_role(cur, users[username], "CUSTOMER")

    customer_ids: list[int] = []
    account_ids: list[int] = []
    for index, (username, _, full_name, phone, account_no) in enumerate(CUSTOMERS, 1):
        cur.execute(
            """INSERT INTO banking.customer(user_id,full_name_enc,phone_enc)
               VALUES (%s,%s,%s) ON CONFLICT (user_id) DO NOTHING""",
            (users[username], encrypt_pii(aes_key, full_name), encrypt_pii(aes_key, phone)),
        )
        cur.execute("SELECT customer_id FROM banking.customer WHERE user_id=%s", (users[username],))
        customer_id = cur.fetchone()[0]
        customer_ids.append(customer_id)
        cur.execute(
            """INSERT INTO banking.account
               (customer_id,account_no_enc,account_no_hash,account_no_last4,available_balance,ledger_balance)
               VALUES (%s,%s,%s,%s,0,0) ON CONFLICT (account_no_hash) DO NOTHING""",
            (customer_id, encrypt_pii(aes_key, account_no), hmac_hex(hmac_key, account_no), account_no[-4:]),
        )
        cur.execute("SELECT account_id FROM banking.account WHERE account_no_hash=%s",
                    (hmac_hex(hmac_key, account_no),))
        account_ids.append(cur.fetchone()[0])
    return {"users": users, "customers": customer_ids, "accounts": account_ids}


def seed_approvals(cur, ids: dict[str, int]) -> None:
    maker = ids["users"]["demo_maker"]
    proposals = (
        ("LIMIT_CHANGE", "CUSTOMER", str(ids["customers"][0]),
         {"perTransactionLimit": "15000000.00", "dailyLimit": "40000000.00"}),
        ("ROLE_CHANGE", "APP_USER", str(ids["users"]["demo_customer_2"]),
         {"targetUserId": str(ids["users"]["demo_customer_2"]), "operation": "ASSIGN_ROLE",
          "roleCode": "CUSTOMER", "reason": "Synthetic demo approval"}),
    )
    for request_type, target_type, target_id, payload in proposals:
        correlation = f"seed-approval-{request_type.lower()}-{target_id}"
        cur.execute("SELECT 1 FROM banking.approval_request WHERE correlation_id=%s LIMIT 1", (correlation,))
        if cur.fetchone():
            continue
        cur.execute(
            """INSERT INTO banking.approval_request
               (request_type,target_type,target_id,payload,status,maker_id,correlation_id)
               VALUES (%s,%s,%s,%s::jsonb,'PENDING',%s,%s)
               ON CONFLICT DO NOTHING""",
            (request_type, target_type, target_id, json.dumps(payload), maker, correlation),
        )


def seed_advisory(cur, ids: dict[str, int]) -> None:
    # Schema enum is WARNING/NO_WARNING/...; ALLOW and BLOCK are not valid final_status values.
    samples = (
        ("demo-advisory-rule-warning", "RULE_ONLY", 0, "WARNING", "WARNING", "DISABLED", None,
         ["NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE"], ["RULE"]),
        ("demo-advisory-combined-clear", "COMBINED", 1, "NO_WARNING", "NO_WARNING", "SUCCESS", 0.12,
         [], ["RULE", "SYSTEM_ONE"]),
        ("demo-advisory-combined-warning", "COMBINED", 2, "WARNING", "WARNING", "SUCCESS", 0.82,
         ["NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE"], ["RULE", "SYSTEM_ONE"]),
    )
    for draft, phase, index, final, rule, classifier, score, reasons, sources in samples:
        cur.execute(
            "SELECT 1 FROM banking.advisory_assessment WHERE draft_id=%s AND evaluation_phase=%s LIMIT 1",
            (draft, phase),
        )
        if cur.fetchone():
            continue
        customer_id = ids["customers"][index]
        actor_id = ids["users"][CUSTOMERS[index][0]]
        source_id = ids["accounts"][index]
        destination_id = ids["accounts"][(index + 1) % len(CUSTOMERS)]
        cur.execute(
            """INSERT INTO banking.advisory_assessment
               (draft_id,evaluation_phase,customer_id,actor_user_id,source_account_id,destination_account_id,
                destination_same_customer,amount,currency,purpose_category,purpose_self_declared,feature_version,
                feature_snapshot,rule_status,rule_reasons,rule_policy_version,rule_policy_snapshot,
                classifier_status,classifier_model,prompt_version,classifier_config_version,classifier_threshold,
                classifier_score,rule_duration_ms,classifier_duration_ms,total_duration_ms,final_status,
                contributing_sources,correlation_id,request_id)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'VND','UNKNOWN',true,'internal-advisory-v2',%s::jsonb,
                %s,%s::jsonb,1,%s::jsonb,%s,%s,%s,1,0.400,%s,2,%s,5,%s,%s::jsonb,%s,%s)""",
            (draft, phase, customer_id, actor_id, source_id, destination_id,
             customer_id == ids["customers"][(index + 1) % len(CUSTOMERS)],
             Decimal("1250000.00") if index == 0 else Decimal("25000000.00"),
             json.dumps({"historyCount": 0 if index == 0 else 12, "purposeCategory": "UNKNOWN"}),
             rule, json.dumps(reasons), json.dumps({"version": 1}), classifier,
             "SystemOne-v1" if classifier == "SUCCESS" else None,
             "prompt-v1" if classifier == "SUCCESS" else None,
             score, 5 if classifier == "SUCCESS" else None, final, json.dumps(sources),
             f"seed-correlation-{index+1}", f"seed-request-{index+1}"),
        )

def seed_failed_transfers_and_flags(cur, ids: dict[str, int]) -> None:
    if not table_exists(cur, "transfer") or not table_exists(cur, "fraud_flag"):
        return
    for index, reference in enumerate(("TXN20261208DEMO0001", "TXN20261208DEMO0002")):
        source = index
        destination = (index + 1) % len(CUSTOMERS)
        draft = f"demo-advisory-combined-warning" if index else "demo-advisory-rule-warning"
        correlation = f"seed-fraud-correlation-{index+1}"
        cur.execute("SELECT transfer_id FROM banking.transfer WHERE reference_no=%s", (reference,))
        row = cur.fetchone()
        if row:
            transfer_id = row[0]
        else:
            cur.execute(
                """INSERT INTO banking.transfer
                   (reference_no,customer_id,initiated_by_user_id,source_account_id,destination_account_id,
                    amount,currency,description,status,failure_code,failure_message,correlation_id,
                    failed_at,advisory_draft_id,purpose_category)
                   VALUES (%s,%s,%s,%s,%s,%s,'VND','Synthetic demo transfer','FAILED',
                    'FRAUD_REVIEW','Synthetic demo refusal',%s,clock_timestamp(),%s,'OTHER')
                   ON CONFLICT (reference_no) DO NOTHING""",
                (reference, ids["customers"][source], ids["users"][CUSTOMERS[source][0]],
                 ids["accounts"][source], ids["accounts"][destination],
                 Decimal("25000000.00"), correlation, draft),
            )
            cur.execute("SELECT transfer_id FROM banking.transfer WHERE reference_no=%s", (reference,))
            transfer_id = cur.fetchone()[0]
        rule_code = "LARGE_VALUE_TRANSFER" if index else "HIGH_FREQUENCY_TRANSFER"
        cur.execute(
            """INSERT INTO banking.fraud_flag
               (transfer_id,rule_code,rule_version,severity,status,matched_value,correlation_id)
               VALUES (%s,%s,1,%s,'OPEN',%s::jsonb,%s)
               ON CONFLICT (transfer_id,rule_code,rule_version) DO NOTHING""",
            (transfer_id, rule_code, "HIGH" if index else "MEDIUM",
             json.dumps({
                 "amount": "25000000.00",
                 "currency": "VND",
                 "ruleCode": rule_code,
                 "version": 1,
             }), correlation),
        )


def seed_audit(cur, ids: dict[str, int]) -> None:
    if not table_exists(cur, "audit_log"):
        return
    # Match AuditHashing.canonicalPayload and JdbcAuditWriter's global chain protocol.
    cur.execute("SELECT pg_advisory_xact_lock(%s)", (4707744067222718542,))
    for index, (username, _, *_rest) in enumerate(CUSTOMERS, 1):
        correlation = f"seed-audit-correlation-{index}"
        cur.execute("SELECT 1 FROM banking.audit_log WHERE correlation_id=%s LIMIT 1", (correlation,))
        if cur.fetchone():
            continue
        occurred = datetime.now(timezone.utc)
        timestamp = occurred.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
        values = {
            "occurred_at": timestamp, "actor_type": "USER",
            "actor_user_id": str(ids["users"][username]), "actor_role": "CUSTOMER",
            "action": "DEMO_DATA_SEEDED", "entity_type": "CUSTOMER",
            "entity_id": str(ids["customers"][index - 1]), "before_state": None,
            "after_state": {"seed": "demo", "username": username}, "amount": None,
            "currency": None, "correlation_id": correlation, "request_id": correlation,
            "outcome": "SUCCESS", "client_info_masked": None, "hash_version": 1,
        }
        canonical = json.dumps(values, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        cur.execute("SELECT record_hash FROM banking.audit_log ORDER BY audit_id DESC LIMIT 1")
        previous = (cur.fetchone() or (("0" * 64),))[0].strip()
        record_hash = hashlib.sha256(f"{canonical}|{previous}".encode("utf-8")).hexdigest()
        cur.execute(
            """INSERT INTO banking.audit_log
               (occurred_at,actor_type,actor_user_id,actor_role,action,entity_type,entity_id,
                before_state,after_state,correlation_id,request_id,outcome,prev_hash,record_hash,
                hash_version,canonical_payload)
               VALUES (%s,'USER',%s,'CUSTOMER','DEMO_DATA_SEEDED','CUSTOMER',%s,
                NULL,%s::jsonb,%s,%s,'SUCCESS',%s,%s,1,%s::jsonb)""",
            (occurred, ids["users"][username], str(ids["customers"][index - 1]),
             json.dumps(values["after_state"]), correlation, correlation, previous, record_hash, canonical),
        )


def table_counts(cur) -> list[tuple[str, int]]:
    cur.execute(
        """SELECT table_name FROM information_schema.tables
           WHERE table_schema='banking' AND table_type='BASE TABLE' ORDER BY table_name"""
    )
    tables = [row[0] for row in cur.fetchall()]
    counts = []
    for table in tables:
        cur.execute(f'SELECT count(*) FROM banking."{table}"')
        counts.append((table, cur.fetchone()[0]))
    return counts


def main() -> int:
    aes_key, hmac_key = load_keys()
    connection = database_connection()
    try:
        with connection:
            with connection.cursor() as cur:
                if not all(table_exists(cur, name) for name in ("app_user", "customer", "account", "role")):
                    raise RuntimeError("Required identity/customer/account migrations are not applied")
                ids = seed_core(cur, aes_key, hmac_key)
                if table_exists(cur, "approval_request"):
                    seed_approvals(cur, ids)
                if table_exists(cur, "advisory_assessment"):
                    seed_advisory(cur, ids)
                seed_failed_transfers_and_flags(cur, ids)
                seed_audit(cur, ids)
                counts = table_counts(cur)
        print("Demo customer credentials (existing account passwords are never changed):")
        for username, password, *_ in CUSTOMERS:
            print(f"  {username}: {password}")
        print("Table counts:")
        for table, count in counts:
            print(f"  {table}: {count}")
        print("ledger_entry: no rows added; demo transfers are failed and produce no postings.")
        return 0
    finally:
        connection.close()
        aes_key = b"\0" * len(aes_key)
        hmac_key = b"\0" * len(hmac_key)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"Seed failed: {error}", file=sys.stderr)
        raise SystemExit(1)

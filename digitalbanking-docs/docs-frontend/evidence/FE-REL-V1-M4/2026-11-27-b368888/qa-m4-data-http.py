"""Inspect non-empty M4 read responses without emitting PII or secrets."""
import importlib.util
import re
from pathlib import Path

smoke_path = Path(__file__).resolve().parents[5] / "digitalbanking-backend" / "scripts" / "qa-api-smoke.py"
spec = importlib.util.spec_from_file_location("banking_qa_smoke", smoke_path)
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)

sender, _ = smoke.login("qa-sender", "0900000011")
ops, _ = smoke.login("qa-maker", "0900000021")
self_profile, _ = smoke.request(sender, "/customers/me", 200)
customer_id = self_profile["customerId"]
profile, _ = smoke.request(ops, f"/admin/customers/{customer_id}", 200)
accounts, _ = smoke.request(ops, f"/admin/customers/{customer_id}/accounts", 200)
assert profile["customerId"] == customer_id
assert profile.get("phoneMasked") and "*" in profile["phoneMasked"]
assert accounts["items"]
assert all("*" in item["accountNumberMasked"] for item in accounts["items"])

counts = {}
for name, path in (
    ("approval", "/admin/approvals"),
    ("fraud", "/fraud-flags"),
    ("audit", "/audit"),
):
    result, _ = smoke.request(ops, path, 200)
    counts[name] = len(result["items"])
    if name == "approval" and result["items"]:
        item = result["items"][0]
        detail, _ = smoke.request(ops, f"/admin/approvals/{item['approvalId']}", 200)
        assert detail["approvalId"] == item["approvalId"]
    if name == "fraud" and result["items"]:
        item = result["items"][0]
        assert item["flagId"] and item["rule"]["code"]
        assert item["severity"] and item["status"] and item["correlationId"]
        assert re.fullmatch(r"TXN[0-9]{8}[A-Z0-9]{8,20}", item["transferReference"])
        assert isinstance(item["rule"]["version"], int)
        assert item["rule"]["type"] in {"LARGE_VALUE", "HIGH_FREQUENCY", "UNUSUAL_PATTERN"}
    if name == "audit" and result["items"]:
        item = result["items"][0]
        detail, _ = smoke.request(ops, f"/audit/{item['auditId']}", 200)
        assert detail["auditId"] == item["auditId"]
        assert detail.get("correlationId")
        assert detail["actor"]["type"] in {"USER", "SYSTEM"}
        assert detail["outcome"] in {"SUCCESS", "FAILURE", "REJECTED"}
        assert detail["recordHash"] and detail["hashVersion"] >= 1

print("PASS M4 data HTTP: exact-ID profile and account masking")
print("M4 list counts:", counts)
print("Detail checked:", {"approval": counts["approval"] > 0, "audit": counts["audit"] > 0})

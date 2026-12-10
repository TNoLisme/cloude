"""Check public v1 session roles using disposable local QA identities."""
import importlib.util
from pathlib import Path

smoke_path = Path(__file__).resolve().parents[5] / "digitalbanking-backend" / "scripts" / "qa-api-smoke.py"
spec = importlib.util.spec_from_file_location("banking_qa_smoke", smoke_path)
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)

for username, phone, role in (
    ("qa-maker", "0900000021", "OPERATIONS"),
    ("qa-admin", "0900000022", "ADMIN"),
    ("qa-auditor", "0900000024", "AUDITOR"),
):
    session, _ = smoke.login(username, phone)
    response, _ = smoke.request(session, "/auth/session", 200)
    assert response["user"]["roles"] == [role], (role, response["user"]["roles"])

print("PASS M4 session HTTP: OPS/ADMIN/AUDITOR public roles exclude permission codes")

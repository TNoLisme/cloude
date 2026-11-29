"""M4 v1 staff read browser check with disposable local QA credentials."""
import importlib.util
import json
import os
import re
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.environ.get("QA_UI_BASE", "http://localhost:5174")
mailbox = os.environ.get("QA_SMS_BASE", "http://127.0.0.1:18087")
smoke_path = Path(__file__).resolve().parents[5] / "digitalbanking-backend" / "scripts" / "qa-api-smoke.py"
spec = importlib.util.spec_from_file_location("banking_qa_smoke", smoke_path)
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)
sender, _ = smoke.login("qa-sender", "0900000011")
profile, _ = smoke.request(sender, "/customers/me", 200)
customer_id = profile["customerId"]
shots = Path(__file__).resolve().parent / "screenshots"
shots.mkdir(exist_ok=True)

def latest_otp(phone):
    req = urllib.request.Request(
        mailbox + "/messages?destination=" + phone,
        headers={"X-QA-SMS-Token": os.environ["QA_SMS_TOKEN"]},
    )
    for _ in range(20):
        with urllib.request.urlopen(req, timeout=10) as response:
            messages = json.load(response)
        otp = next((message["otp"] for message in messages if message["type"] == "OTP"), None)
        if otp:
            return otp
        time.sleep(0.5)
    raise AssertionError("OTP not delivered")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True)
    for username, phone, role in (
        ("qa-maker", "0900000021", "OPERATIONS"),
        ("qa-admin", "0900000022", "ADMIN"),
        ("qa-auditor", "0900000024", "AUDITOR"),
    ):
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base, wait_until="commit", timeout=60000)
        page.get_by_label("Tên đăng nhập").fill(username)
        page.get_by_label("Mật khẩu").fill(os.environ["APP_QA_PASSWORD"])
        page.get_by_role("button", name="Đăng nhập", exact=True).click()
        page.get_by_label("Mã OTP").wait_for(timeout=20000)
        page.get_by_label("Mã OTP").fill(latest_otp(phone))
        page.get_by_role("button", name="Xác minh OTP").click()
        try:
            page.get_by_role("navigation", name="Điều hướng staff").wait_for(timeout=20000)
        except Exception:
            page.screenshot(path=str(shots / f"m4-{role.lower()}-failure.png"), full_page=True)
            print(f"FAIL {role}: {page.url}: {page.locator('body').inner_text()[:500]}")
            raise
        if role == "AUDITOR":
            assert page.url.endswith("/staff/audit"), page.url
            page.get_by_text("Nhật ký kiểm toán", exact=True).first.wait_for()
            page.goto(base + "/staff/approvals", wait_until="commit", timeout=60000)
            page.get_by_text("Bạn không có quyền mở khu vực này.").wait_for()
        else:
            assert page.url.endswith("/staff/approvals"), page.url
            page.get_by_text("Yêu cầu phê duyệt", exact=True).first.wait_for()
            page.get_by_text("Không có yêu cầu trong phạm vi được phép.").wait_for(timeout=20000)
        page.goto(base + "/staff/customers/" + customer_id, wait_until="commit", timeout=60000)
        page.get_by_text("Tài khoản", exact=True).first.wait_for(timeout=20000)
        assert page.get_by_text("Không thể tải dữ liệu.").count() == 0
        if role == "AUDITOR":
            assert page.get_by_text("Hồ sơ", exact=True).count() == 0
        else:
            page.get_by_text("Hồ sơ", exact=True).first.wait_for()
        page.goto(base + "/staff/risk", wait_until="commit", timeout=60000)
        page.get_by_text("Cờ rủi ro", exact=True).first.wait_for()
        page.get_by_role("button", name=re.compile(r"^#[0-9]+$")).first.wait_for(timeout=20000)
        assert page.get_by_text("Không thể tải dữ liệu.").count() == 0
        page.goto(base + "/staff/audit", wait_until="commit", timeout=60000)
        page.get_by_text("Nhật ký kiểm toán", exact=True).first.wait_for()
        page.get_by_role("link", name=re.compile(r"^#[0-9]+$")).first.wait_for(timeout=20000)
        assert page.get_by_text("Không thể tải dữ liệu.").count() == 0
        page.screenshot(path=str(shots / f"m4-{role.lower()}.png"), full_page=True)
        page.reload()
        page.get_by_role("navigation", name="Điều hướng staff").wait_for(timeout=20000)
        page.get_by_role("button", name="Đăng xuất").click()
        page.get_by_label("Tên đăng nhập").wait_for(timeout=20000)
        assert not errors, (role, errors)
        context.close()
    browser.close()
print("PASS M4 browser: staff roles, direct URLs, customer/account read, approvals/fraud/audit, reload/logout")

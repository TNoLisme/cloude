# VP-27 — GO-LIVE Customer/Account

JDK21/Node22/Docker/Chrome/Playwright thật; build JAR hiện hành, chạy `python3.12 run.py OUTPUT`. Dùng cùng port isolated stack VP-03 và restricted banking_app; không chạy cùng runner khác. State/private log ngoài repo, output chỉ sanitized observations/screenshots. Cờ QA exact-ID false.

CCCD: self GET/POST masked, ciphertext40bytes, C2, clear/focus/Escape/reload/no storage và owner isolation. Account: một account synthetic zero-balance được seed bằng AES-GCM/HMAC trước kịch bản, không sửa money/status để chữa kết quả. Production UI + OTP thật cho maker/checker độc lập, LOCKED→ACTIVE→CLOSED, version/C2/terminal; số dư giữ0. DB privilege/CSRF/stale/rollback/races kiểm riêng trong PostgreSQL integration suite, không suy từ browser subset. Không mock API/service-worker. Teardown đúng project, giữ volume QA.

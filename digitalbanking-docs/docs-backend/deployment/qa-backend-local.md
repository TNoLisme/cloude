# QA backend local

Dùng DB riêng và dữ liệu tổng hợp. Từ `digitalbanking-backend`, nạp `APP_QA_PASSWORD` và `QA_SMS_TOKEN` qua môi trường. Mỗi giá trị cần ít nhất 16 ký tự.

```sh
docker compose -p banking-qa --env-file /dev/null -f compose.yaml -f compose.qa.yaml up --build --wait
```

API mặc định tại `http://localhost:18080/api/v1`. Có thể đổi `BACKEND_PORT`, `POSTGRES_PORT` và `QA_SMS_PORT` để chạy song song. Giữ profile `local`. Dùng cùng hostname cho trình duyệt và API, hoặc proxy cùng origin. Cookie là `DB_SESSION`, còn `X-CSRF-Token` lấy từ `session.csrfToken` sau OTP hoặc đọc phiên.

Swagger UI local đọc OpenAPI v1 đóng gói từ YAML chuẩn của repo, qua `/v3/api-docs`. Tải YAML ở `/v3/api-docs.yaml`. Kiểm danh sách route được đăng ký bằng `/v3/runtime-api-docs`, tài liệu chẩn đoán sinh từ MVC. Khi build trực tiếp Dockerfile, dùng gốc repo làm context với `docker build -f digitalbanking-backend/Dockerfile .`. Docker Compose từ thư mục BE đã chọn context này.

| Username | Vai trò | Điện thoại mailbox | Số tài khoản QA |
|---|---|---|---|
| qa-sender | CUSTOMER | 0900000011 | 000000000011 |
| qa-receiver | CUSTOMER | 0900000012 | 000000000012 |
| qa-maker | OPERATIONS | 0900000021 | |
| qa-admin | ADMIN | 0900000022 | |
| qa-checker | ADMIN + CHECKER | 0900000023 | |
| qa-auditor | AUDITOR | 0900000024 | |

Gửi `POST /auth/login` với `username`, mật khẩu QA và `deviceFingerprint`. Lấy mã mới nhất cho số tương ứng từ `GET http://127.0.0.1:18081/messages?destination=<phone>` với header `X-QA-SMS-Token`. Gửi `challengeId` và `otp` tới `POST /auth/otp/verify`. Khi ghi bằng cookie, gửi CSRF token mới nhất và dùng `Idempotency-Key` ở Transfer/Approval.

Mailbox giữ tối đa 100 tin trong bộ nhớ tiến trình. Mật khẩu fixture được đặt lần đầu khi seed. Lần khởi động lại dùng lại fixture và dữ liệu giao dịch đã có. QA bật recovery và job gửi kết quả chuyển tiền. Baseline `audit-E2E@bdee2c9` dùng OpenAPI **1.2.0** trên `/api/v1` và Flyway **V1–V26**; phần bàn giao ngày 20/11 bên dưới giữ đúng revision lịch sử.

Lượt VP-01 ngày 03/12/2026 có [script tái lập riêng](<../../integration-e2e-audit/vu phuong/qa/README.md>) và [bằng chứng kiểm chứng](<../../integration-e2e-audit/evidence/VP-01/2026-12-03-184921-bdee2c9/run.md>): project `banking-qa-vp01`, BE18180/DB15532/SMS18181/FE5181, allowlist origin chính xác. Seed Limit 20M/50M là fixture hiện có, không phải default sản phẩm 5M/20M hoặc approval/audit đã chạy. Không dùng kết quả HTTP local này để đóng HTTPS/D5/recovery restart.

Chạy smoke HTTP từ thư mục backend sau khi stack đã healthy. Script ghi giao dịch tổng hợp và đổi trạng thái cờ, nên dùng DB QA riêng.

```sh
python3 scripts/qa-api-smoke.py
```

## Kiểm chứng bàn giao ngày 20/11/2026

- Docker Desktop, PostgreSQL 16 và Java 21. Stack QA khởi động với volume mới, Flyway áp dụng V1–V25, kết nối runtime bằng `banking_app`. Hai view V25 có SELECT và chặn quyền ghi của vai trò ứng dụng.
- Đối chiếu method/path từ `/v3/api-docs` với OpenAPI v1.1.0 cho kết quả 30/30 operation được đăng ký.
- Smoke HTTP trên image đóng gói đạt OTP, session/CSRF, scope Customer/Auditor, tạo transfer, đọc phía nhận, replay, history, Fraud review và C2, Audit CSV/JSONL và lỗi 413, logout.
- Regression chọn lọc theo DEC-INT-007 đạt 269/269 ca thuộc 19 class, gồm migration, kiến trúc, hợp đồng, RBAC, Transfer, Admin maker/checker, Ledger và OTP.
- Phạm vi bàn giao là QA local. Kiểm chứng browser và release gate D1–D5 theo kế hoạch BE-INT-11/12.

**VP-09 ngày04/12/2026:** đã kiểm recovery trên hai JVM đóng gói và PostgreSQL16 riêng: SIGKILL sauT1/trướcT2commit/saucommit trướcresponse; startup và polling60s thật, lease120s hết tự nhiên, owner/fence, evidence thiếu/lệch/read-error và exact replay. Browser sau restart giữ Unknown/flag, reload không tự POST và GET terminal không tự bind lại. Không thay application contract/config/ledger/status; chờ review. [Phiếu VP-09](../../integration-e2e-audit/evidence/VP-09/2026-12-04-191046-3aa2157/run.md). Full release/HTTPS/DR/D5 giữ gate riêng.

## VP-24 · Nginx HTTPS và backup/restore

Runner demo cô lập tại [QA VP-24](<../../integration-e2e-audit/vu phuong/qa/vp24/README.md>) dùng artifact JAR hiện tại trên Java21, SPA build API mode, Nginx ghim digest và PostgreSQL16. Chỉ ingress bind loopback; profile demo seed tắt sau pha khởi tạo. Secret sinh riêng ngoài repo. Restore vào volume mới trước khi mở ingress, kiểm immutable roles, chuỗi audit và các bất biến tiền; DB clone `vp24_tamper` giữ riêng, không phục vụ. Kết quả ngày05/12/2026: RTO29,953s/RPO upper bound2,788s. [Evidence VP-24](../../integration-e2e-audit/evidence/VP-24/2026-12-05-000818-6304243/run.md). Đây là drill demo nhỏ, không chứng minh PITR, lịch backup/retention 5 năm, HA hoặc cloud release gate.

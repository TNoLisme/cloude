# QA backend local

## Advisory QA ngày 07/12/2026 — môi trường hiện hành

Theo user duyệt, dùng chính project `advisory-shadow-qa`: BE18083, PostgreSQL15434, SMS18084; DB mới `advisory_scenarios_qa_20261207`. DB cũ `digital_banking` và volume giữ nguyên. FE API mode **http://localhost:5173**, mock tắt, scenarios bật, proxy18083; Vite proxy dùng same-origin nên không có preflight CORS trực tiếp. Origin allowlist một mình không đủ cho cross-origin scenarios-v4 vì SecurityFilterChainConfig hiện thiếu allowed header X-Advisory-Capability.

Thêm fixture tùy chọn `APP_QA_ADVISORY_THIRD_CUSTOMER=true`: `qa-forward`, phone0900000013, account000000000015, customer riêng với sender/receiver. Demo accounts0012/0013/0014 vẫn cùng qa-receiver, không được dùng như ba đối tác. Seed lặp không rotate password.

Credential hiện lưu SecureString/DPAPI trong backend `build/advisory-qa/credentials.clixml` đã gitignore, không in vào chat/log. Để nhập vào form login:

```powershell
& .\scripts\Copy-AdvisoryQaPassword.ps1
# Sau khi nhấn Đăng nhập và nhận challenge OTP cho actor tương ứng:
& .\scripts\Copy-AdvisoryQaOtp.ps1 -Username qa-receiver
```

Dán từ clipboard trực tiếp vào UI, không gửi giá trị qua chat. Mật khẩu dùng chung cho fixture của DB mới. Không dùng nó để giả định đăng nhập DB cũ được. OTP helper lấy tin mới nhất; phải dùng challenge mới vừa yêu cầu, không dùng lại OTP đã verify.

`Set-AdvisoryQaCredentials.ps1` hỗ trợ nhập tay hoặc mode lấy đúng cấu hình DB dự án và tạo QA secrets rồi lưu DPAPI. Không ghi đè credential file đã tồn tại. `Restore-AdvisoryQa.ps1` chỉ tạo target DB chưa tồn tại, không phải lệnh reset/retry deployment vô điều kiện. Phương án đã thực hiện và lệnh/test/hạn chế tại [BE-AI-04 runtime verification](../modules/fraud/archive/BE-AI-04-runtime-verification-2026-12-07.md). `Test-AdvisoryQaAccess.ps1 -ExerciseC5` ghi một transfer synthetic theo key cố định; chỉ dùng DB/fixture được script xác nhận. Browser còn mở, không coi health/API smoke là nghiệm thu toàn task.

## Advisory history — deploy-only và kiểm chứng run-03

**Run-04 mới hơn:** image hiện tại `advisory-scenarios-qa-history-systemone-6b1ada9c`/89f30dcb… bật SystemOne thật. Deploy bằng `& .\scripts\Deploy-AdvisoryQa.ps1 -Image digitalbanking-backend:advisory-scenarios-qa-history-systemone-6b1ada9c -EnableSystemOne`; script đọc provider config từ .env đã gitignore và chỉ chấp nhận proxy synthetic đã duyệt, không in key. Bỏ switch sẽ tắt provider. `Test-AdvisoryQaAccess.ps1 -VerifyCombined` kiểm API/trace/burst; `-ConfirmLinkedFixture` tạo hoặc replay một transferQA1M theo key cố định, không dùng để benchmark tạo mới qua số replay. Source0016 hiện16.3M, đích0018 hiện1.4M; không reset để khớp seed. Giao dịch mới có thể đổi cửa sổ/case. Xem [run-04](../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md) trước khi chạy; snippet run-03 bên dưới là lịch sử trước bật provider.

Đã deploy image `advisory-scenarios-qa-history-6b1ada9c` vào DB hiện hữu ngày07/12/2026, giữ PG/DB cũ/volume. Actor mới `qa-history-sender`/phone0900000014/account0016; `qa-history-receiver`/phone0900000015/account0017 và0018 cùng chủ. Password dùng credential QA hiện có đã bảo vệ bằng DPAPI; seed không rotate password cũ.

Từ backend, sau review/test và build image, dùng `& .\scripts\Deploy-AdvisoryQa.ps1` để recreate **chỉ backend/SMS**. Script kiểm DB/project/volume/CORS/image, nạp key/password từ DPAPI rồi khôi phục process env trong finally. Không dùng Restore-AdvisoryQa.ps1 cho DB đã tồn tại. Cần deploy cùng source có fixture đã kiểm; health không thay bằng chứng source/invariant.

`& .\scripts\Test-AdvisoryQaAccess.ps1 -VerifyHistory` login/OTP thật và chỉ gọi assessment:1M tới0017=C3, tới0018=C4;999.999 dưới floor ở mỗi đích=NO_WARNING. Không gửi transfer. Mốc run-03: seed13:47:29 ngày07/12, C3 hết14:03:29 cùng ngày, C4 hết01:37:29 ngày08/12 (Asia/Bangkok). Nếu hết hạn, giữ dữ liệu, không sửa timestamp hoặc restart để gia hạn; workflow bộ fixture mới chưa triển khai.

Đăng nhập browser tại localhost5173 bằng qa-history-sender. `Copy-AdvisoryQaPassword.ps1` copy password vào clipboard Windows; sau login challenge, `Copy-AdvisoryQaOtp.ps1 -Username qa-history-sender` copy OTP mới. Không dán secret qua chat. Bộ helper cũng hỗ trợ qa-history-receiver. Nếu browser tool dùng clipboard ảo, user nhập trực tiếp trên UI; không inject session hoặc lấy secret ra model.

Runtime read-only probe `scripts/VerifyAdvisoryQaHistory.java` dùng Java21 + classpath application và runtime dependencies của JAR đã kiểm, password banking_app truyền trong process env `ADVISORY_QA_VERIFY_PASSWORD` từ DPAPI và xóa sau chạy. Probe dùng connection read-only/repeatable-read, kiểm toàn chain bằng AuditChainJdbcVerifier,9transfer/18ledger/9audit và cân bằng; không seed/update. [run-03](../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md) ghi kết quả và giới hạn browser.

## Hướng dẫn baseline trước mở rộng advisory (lịch sử)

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

Mailbox giữ tối đa 100 tin trong bộ nhớ tiến trình. Mật khẩu fixture được đặt lần đầu khi seed. Lần khởi động lại dùng lại fixture và dữ liệu giao dịch đã có. QA bật recovery và job gửi kết quả chuyển tiền. Snapshot `audit-E2E@bdee2c9` dùng OpenAPI **1.2.0** trên `/api/v1` và Flyway **V1–V26**; phần bàn giao ngày 20/11 bên dưới giữ đúng revision lịch sử.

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

# Phiếu chạy task FE-03-01-TRANSACTION-PIN / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 14/12/2026, UTC+07:00, Codex |
| Task cha / con | FE-03-01 / FE-03-01-TRANSACTION-PIN · [Tracker](../../../management/03-work-tracker.md) |
| FE SHA / working tree | Bắt đầu tại `16884b6094877810b5b96f35764bd18a2cd914c3`. Fast-forward lên `205dfbb19c20215e1cebb5be5666596f083c05fa` theo nhánh main trên remote trước các lượt kiểm tra chính thức. Commit tính năng `e9795a429700e8dbd80b1d13dcfb1bfefe6599ca`. File báo cáo ôn tập untracked của người dùng được giữ nguyên. |
| BE SHA / môi trường | Cùng commit tính năng `e9795a429700e8dbd80b1d13dcfb1bfefe6599ca`. Java 21, PostgreSQL 16 qua Testcontainers và Compose QA tổng hợp trên localhost. |
| Contract | OpenAPI `1.10.0`, SHA-256 `e24cc7d53abd2f9f1f542a7e23980529d9f69ef4a1e54ac3ddd7d3c52ca1f428`. Nền remote đã dùng 1.10.0 cho self disclosure. Giữ version theo yêu cầu và bổ sung contract PIN. |
| Mức chứng minh | Đọc source, FE component test, API qua MockMvc + PostgreSQL thật, Chrome qua Vite API + backend QA thật. |
| Nguồn đã đọc | README FE, tracker FE-03-01/GAP-08/GAP-09, lộ trình mock-first, vòng đời task, FE-03, CUST-TRANSFER, API/data/auth/testing standards và FE-TEST-03, API contracts §8.1/Transfer, Modules contract §5/8, Security §4.5, OpenAPI v1. |
| Phạm vi được phép | DEC-TX-PIN-20261214, yêu cầu đính kèm và tin nhắn xác nhận push trong chat ngày 14/12/2026. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| A1 / GAP-08 | PIN là bước xác thực trước T0, giữ kiến trúc OTP và idempotency | “Mọi giao dịch chuyển tiền đều bắt buộc xác thực Mã PIN giao dịch 6 số.” Sau PIN, ngưỡng “≥ 10.000.000 VND/lệnh hoặc tổng dự kiến ngày > 20.000.000 VND” tiếp tục Step-up OTP. Yêu cầu đính kèm 14/12/2026. | Có. |
| A2 / credential và seed | Argon2id thật, V41 và LocalQaSeed, giữ PIN đã đổi | “Seed sẵn mã PIN mặc định 123456” cho CUSTOMER đang có. Thiết lập lần đầu bằng mật khẩu. Đổi bằng PIN hiện tại hoặc mật khẩu đăng nhập tại Bảo mật, thiết lập inline khi chưa có PIN trong chuyển tiền. Yêu cầu đính kèm 14/12/2026. | Có. |
| A3 / rollout | EC2 CD chỉ thay image, Flyway áp migration khi boot | Dùng cả Local và Cloud/EC2, mặc định bật, profile test tắt và có công tắc tắt khẩn cấp. Giữ core T0/T1/T2, OTP, ledger, limits, advisory, Admin và V1–V40. Yêu cầu đính kèm 14/12/2026. | Có. |
| Phạm vi push | Người điều hành cấp quyền cho mốc này | “làm xong nhớ tự push lên remote giúp tôi, tôi đi ngủ đây ko giám sát dc đâu”, chat 14/12/2026. | Có, sau các gate bắt buộc. |

## 3. Thay đổi và kịch bản

V41 tạo bảng PIN và proof. Identity quản lý credential, khóa thử sai, audit và proof. Transport dùng header riêng, Transfer kiểm proof trước create/T0. PIN mặc định được tạo và xác minh bằng chính `Argon2PasswordHasher`. V41 chỉ seed CUSTOMER đã có. LocalQaSeed seed idempotent cho fixture QA sau migrate. OpenAPI thêm API-AUTH-09–11, schema và Problem metadata, giữ nguyên enum ErrorCode.

Vite API chạy ở 127.0.0.1:5197, backend ở 127.0.0.1:28090 với PostgreSQL/SMS mailbox của Compose project `cloude-pin-qa`. Dùng Chrome 152.0.7977.82 headless tại viewport 390×900. `qa-sender` chuyển 50.000 VND đến 000000000012 với PIN demo sau một lượt nhập sai. Sau khi đổi PIN tại Bảo mật, cùng actor chuyển 10.000.000 VND với PIN mới và OTP từ hộp SMS QA. `qa-receiver` được bỏ PIN trong DB QA cô lập trước kịch bản thiết lập inline rồi chuyển 2.000 VND. Browser chạy runtime thật với `VITE_ENABLE_MOCKS=false`. Mật khẩu QA, OTP, cookie và token thô không ghi vào bằng chứng.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence / command / timestamp (UTC+07) |
|---|---|---|---|---|
| Sinh DTO / contract | Bản sinh khớp OpenAPI | Sinh thành công bằng Node 22.14.0 / pnpm 10.34.9. Trình chạy mặc định pnpm 11 trên Node 24 từng dừng vì TTY và lockfile modules. | Pass | `pnpm api:generate` |
| BE targeted | V41, PIN/lock/proof, OTP, biên module và hồi quy đạt | 115 chạy, 115 đạt, 0 lỗi, 0 bỏ qua. Lượt đầu 114/115 phát hiện allowlist Problem thiếu trường attempt/lock, đã sửa và chạy lại nguyên bộ. | Pass | Lượt cuối 05:02:41. Lệnh ở dưới. |
| BE compile | Mã main và test biên dịch | Gradle BUILD SUCCESSFUL | Pass | 05:03:02 · `./gradlew compileJava compileTestJava --no-daemon` |
| Browser PIN + OTP | Nạp trạng thái sau confirm, sai PIN giảm lượt, giao dịch nhỏ và lớn hoàn tất | UI xóa PIN sai, số lần còn 4. Chuyển 50.000 VND thành công, đổi PIN tại Bảo mật, chuyển 10 triệu VND thành công sau OTP. Hai POST của giao dịch lớn dùng cùng key/proof. | Pass | 05:01:49 · Playwright + Chrome, API/Docker QA |
| Browser thiết lập inline | Mật khẩu thiết lập PIN rồi mới gửi transfer | CUSTOMER chưa có PIN nhập mật khẩu, thiết lập, nhập PIN và chuyển 2.000 VND thành công | Pass | 05:03:14 · Playwright + Chrome, API/Docker QA |
| CORS | Preflight chấp nhận proof header | HTTP 200 có `X-Transaction-Pin-Token` trong Access-Control-Allow-Headers | Pass | `OPTIONS /api/v1/transfers` với Origin Vite QA và Access-Control-Request-Headers thực tế |
| FE 6 gates | lint, typecheck, api:check, format:check, test, build | 6/6 gates đạt. 476 test đạt, 0 lỗi, 2 ca live-advisory ngoài cấu hình hiện tại được Vitest bỏ qua. Lượt trước phát hiện hai fixture dashboard thiếu GET trạng thái PIN và ba ca quá thời gian/chậm khi chạy đồng thời với Gradle. Đã cập nhật fixture và chạy lại toàn bộ với hai worker. | Pass | `VITEST_MAX_THREADS=2 VITEST_MAX_FORKS=2 pnpm check` lúc 05:05:18 |
| BE mở rộng | Hồi quy identity/transfer | 964/964 đạt, 0 lỗi, 0 bỏ qua. Gradle BUILD SUCCESSFUL lúc 05:11:45. | Pass | `./gradlew test --tests 'com.simulatedbank.banking.identity.*' --tests 'com.simulatedbank.banking.transfer.*' --tests '*Transfer*PostgreSqlIntegrationTest' --tests '*TransactionPin*' --no-daemon` |
| Diff | Patch sạch lỗi whitespace, file riêng vẫn untracked | Kiểm tra thành công | Pass | `git diff --check`, sau stage kiểm thêm `git diff --cached --check` |

```bash
./gradlew test --tests '*TransactionPin*' --tests '*ModuleBoundaryArchTest*' \
  --tests '*TransferBoundaryTest*' --tests '*AuditBoundaryArchTest*' \
  --tests '*ErrorContractTest*' --tests '*IdentityOpenApiContractTest*' \
  --tests '*TransferApiContractTest*' --tests '*TransferControllerHttpTest*' \
  --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest*' \
  --tests '*TransferT0T1PostgreSqlIntegrationTest*' \
  --tests '*LocalQaSeedPostgreSqlIntegrationTest*' --tests '*HttpSecurityTest*' --no-daemon
```

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | FE-01, FE-03, AUTH-WORKSPACE, CUST-TRANSFER, Local guide, Cloud runbook, OpenAPI và hợp đồng Security/Identity/Transfer đã đồng bộ. |
| Tracker / GAP | FE-03-01-TRANSACTION-PIN. Các mốc QA đã có bằng chứng riêng. |
| Review UI của người dùng | Chưa có duyệt UI độc lập sau triển khai. Chat 14/12 cho phép tích hợp trực tiếp API thật và push. |
| Review tích hợp / PR | Chưa có sign-off độc lập BA/BE/Security. |
| Readiness / xác nhận merge | Người dùng xác nhận push trực tiếp main sau các gate. Cloud rollout theo workflow CD. |

## 6. Kết quả lần chạy

Kết quả QA local ghi ở trên. Demo dùng tài khoản tổng hợp với PIN mặc định theo quyết định A2. PIN dùng chung dành cho demo. Giữ mốc review độc lập và xác minh triển khai Cloud mở cho đến khi có kết quả cụ thể.

### Đối chiếu sau push và chạy lại

- Push đầu tại `07b289078d6824f633c9c68527051cd75ab9ca5a` thành công. [GitHub CI](https://github.com/TNoLisme/cloude/actions/runs/49170887754) qua frontend, backend báo 1 lỗi và 3 ca bỏ qua trong 2.771 ca. Ca lỗi duy nhất là `AppPropertiesTest` ở profile `test` vì assertion cũ so sánh toàn bộ Security với mặc định. Đã cập nhật test để kiểm rõ cấu hình PIN tắt riêng trên profile test, bật ở local/demo mặc định và tắt được bằng biến môi trường.
- `./gradlew test --tests '*AppPropertiesTest' --tests '*TransactionPin*' --no-daemon` chạy lại đạt 47/47, không lỗi hoặc bỏ qua. Tổng này gồm cả các kiểm thử ranh giới module do Gradle tự thêm.
- [GitHub CD](https://github.com/TNoLisme/cloude/actions/runs/49170887778) đã sync FE lên S3, yêu cầu invalidation CloudFront và push image `sha-07b2890` lên ECR. Workflow bỏ qua SSH tới EC2 vì không nhận được `EC2_SSH_PRIVATE_KEY`. Cloud đã kiểm GET public login/capabilities HTTP 200. Xác minh runtime PIN trên EC2 còn mở.
- Môi trường demo Local tách riêng với DB mới và bind loopback được khởi động tại `http://127.0.0.1:5197/login`. Smoke đăng nhập/MFA và GET trạng thái PIN thành công, V41 đã áp dụng, số giao dịch trước demo là 0.

# Phiếu chạy FE-REL-V1-M5 / GAP-02 / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 28/11/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-REL-V1-M5 / GAP-02 recipient resolve |
| FE SHA / working tree | Nền b3688886c3bf77d1b5da81d07cbaec5a122edd9d; dirty từ M4 và M5 run-01, thay đổi GAP-02 chưa commit |
| BE SHA / môi trường | Source dev2@740ab5f đã ghép trên nhánh; thêm source GAP-02 chưa commit; JDK/Gradle host, PostgreSQL 16 Testcontainers và security chain thật, HTTP random localhost |
| Contract | OpenAPI 1.2.0 additive trên /api/v1; SHA-256 F747E45873C3C48DD4DEC933E92E2CC3F2981B50DA25E4D4E86E66BA8EE686D9 |
| Mức chứng minh | Code, DTO, component và API HTTP/DB thật; browser/manual chưa có kết quả |
| Nguồn đã đọc | AGENTS.md; FE README, tracker GAP-02/M5, roadmap/lifecycle/template, FE-03/design CUST-TRANSFER/RESULT, API/auth/test standards, common 07/SRS/Security/design 05, BE README/conventions; AccountQuery/CustomerQuery/PiiMaskingUtils/RequestRateLimiter/Filter/TransferCreateInput; OpenAPI README/v1 |
| Phạm vi được phép | Chat 28/11/2026: user yêu cầu thực hiện riêng GAP-02 và ghi thay đổi BE/Security; các GAP khác chờ chốt sau |

## 2. Kiểm tra sẵn sàng và quyết định

| Phụ thuộc | Căn cứ / quyết định người dùng | Có được tiếp tục? |
|---|---|---|
| Hướng GAP-02 | Chat 28/11/2026: “tôi chốt với đề xuất của bạn, hãy thực hiện … trước hết … gap 02 … các gap còn lại sau”. Exact lookup trước submit, không side effect tài chính, POST transfer kiểm lại, no-store/chống dò | Có |
| Tên đầy đủ | Trả lời question cùng ngày: “Cần hiển thị tên đầy đủ; chốt lại ngoại lệ Security”. Thay đề xuất tên masked bằng recipientName đầy đủ, ngoại lệ chỉ endpoint recipient resolve, số tài khoản trả về vẫn che | Có; DEC-INT-022/common/Security và handoff riêng đã ghi nguồn FE, không ghi Security trực tiếp ký |
| Quota / lỗi | Trả lời cùng ngày: “Chốt quota chia sẻ và lỗi như đề xuất”: 10/user/phút và 30/IP/phút configurable, PostgreSQL shared, 429 Retry-After, 503 fail closed, 422 RECIPIENT_UNAVAILABLE chung | Có |
| GAP-08/09 | Người dùng chốt sau; M5 form submit/OTP/replay/recovery chưa được phép mở | Không thực hiện phần phụ thuộc |
| M4 | User chuyển browser sang tự test thủ công; chưa báo kết quả | Không tự đóng M4 |

## 3. Thay đổi và kịch bản

- Common SRS/07/Security/DB/design module contract và DEC-INT-022 ghi rõ ngoại lệ recipient. OpenAPI lên 1.2.0, giữ /api/v1, thêm operation thứ 31 resolveTransferRecipient, request accountNumber 6–20 chữ số, response chỉ recipientName/accountNumberMasked/accountNumberLast4/correlationId; thêm error code thứ 47 RECIPIENT_UNAVAILABLE.
- BE recipient controller/service dùng security chain chung, ROLE_CUSTOMER + TRANSFER_CREATE, kiểm lại customer binding/ACTIVE và validation. AccountQuery blind-index giữ nguyên; CustomerRecipientNameService/RecipientNameQuery chỉ decrypt tên, không contact. DTO tên/request/response có toString redacted.
- Quota V26/PostgresRecipientQuota dùng atomic DB window 60 giây, HMAC user/IP namespace, transaction riêng để tính cả lookup không thành công; 429 và 503 đúng scope. Cleanup chỉ expired counters, SKIP LOCKED, có transaction; không sửa tài chính hoặc migration V1–V25.
- Config/compose có APP_RECIPIENT_ENABLED và hai quota. Forwarding headers không được tin; lấy remoteAddr.
- FE RecipientResolvePanel/recipient-api tại /customer/transfers/new từ dashboard v1: xác minh, tên đầy đủ + số che, xem lại; input đổi xóa/abort/bỏ kết quả cũ; no query cache/storage/URL/log PII; Retry-After khóa nút. Đóng flow/đổi phiên unmount và invalidate client. Chỉ request recipient resolve, không POST transfer; nút gửi khóa GAP-08/09. Mock v2/legacy giữ contract riêng.
- Không sửa quyền/seed auth, transfer create/binding/idempotency hoặc ledger.

## 4. Đối chiếu hoàn thành và lệnh thực tế

| Kiểm tra / lệnh | Actual | Trạng thái |
|---|---|---|
| gradlew.bat compileJava --no-daemon --max-workers=1 | Sandbox lần đầu Access denied ở Gradle cache; chạy host được cấp quyền BUILD SUCCESSFUL | Pass compile |
| openapi-typescript v1 và scripts/check-api.mjs | Sinh types v1.2.0; check v1/v2 khớp. Không đổi YAML/types v2 | Pass |
| vitest run RecipientResolvePanel.test.tsx V1CustomerDashboard.test.tsx --no-file-parallelism (lượt focused đầu) | 7/7: resolve payload/cookie/CSRF, chỉ review/khóa submit; stale response, 422 chung, 429 chờ và parser không nhận field thừa; M2/M3 dashboard regression | Pass |
| FE lint/typecheck/format đầy đủ | Lint lượt đầu phát hiện thiếu dependency customerDashboard trong effect route; đã bổ sung. Lượt cuối ESLint toàn source zero warnings, tsc -b, generated check v1/v2 và Prettier toàn scope đều pass | Pass |
| FE full vitest run --no-file-parallelism | 39 file / 219 ca ở snapshot trước test dashboard GAP-02 mới: 217 pass, 2 fail vì test còn ghim version 1.1.0. Đã sửa đúng hai assertion sang minor additive 1.2.0, giữ toàn bộ assertion cookie/session/owner/v2. Không tuyên bố lượt full này green | Có lỗi assertion đã sửa |
| FE focused lượt cuối contracts.test.mjs + customer-read-contract.test.mjs + V1CustomerDashboard.test.tsx + RecipientResolvePanel.test.tsx | 4 file, 11/11 pass sau cập nhật version và thêm kiểm tra route GAP-02 thật trong dashboard. Test route mới lần đầu bị selector trùng giữa menu và nút trong main; đã scope selector trong main, không sửa sản phẩm để né lỗi. Chưa chạy lại full suite sau các thay đổi chỉ ở test | Pass nhóm bị ảnh hưởng |
| FE vite build lượt cuối | Exit 0; 3493 modules, 27.18 giây. Cảnh báo annotation Zod và bundle >500 kB, không fail build | Pass build |
| git diff --check | Exit 0; chỉ cảnh báo LF→CRLF ở file Markdown của checkout, không whitespace error. Không stage/commit cùng thay đổi M4 | Pass |
| BE lượt đầu recipient test | 6 fixture lỗi do mutation seed không nằm trong transaction (Hikari autoCommit false); thêm TransactionTemplate cho seed. Arch rule cấm mọi String customer.api cần ngoại lệ đúng class/field theo DEC-INT-022, vẫn cấm consumer ngoài Customer/Recipient | Đã sửa lỗi test/đồng bộ kiến trúc |
| BE lượt sau recipient + ErrorContract + HealthEndpoint | Recipient 6/6 và contract/architecture đạt; 2 HealthEndpoint không boot vì JdbcFraudEvaluation yêu cầu JdbcTemplate khi test tắt datasource | Regression ngoài phạm vi chưa đạt; không ghi toàn gate green |
| gradlew.bat test --tests '*RecipientResolvePostgreSqlIntegrationTest' --tests '*RecipientQuotaMigrationTest' --tests '*ErrorContractTest' --tests '*TransferApiContractTest' --no-daemon --max-workers=1 | 38 ca: 33 pass, 5 TransferApiContract không boot cùng lỗi JdbcFraudEvaluation/JdbcTemplate. Recipient HTTP 6/6, V25→V26 restricted banking_app 1/1, ErrorContract 4/4, architecture 22/22 đạt. Artifact be-test-summary.json lấy từ XML thực tế. Không sửa bean Fraud hoặc 2 bộ test ngoài scope | GAP-02/contract/architecture pass; regression rộng còn lỗi bootstrap |
| Recipient HTTP/DB thật | 200 exact 4 fields và tên đầy đủ; leading zero; no-store; 400/401/403 cookie CSRF và staff deny; missing/LOCKED/inactive owner cùng 422; 10 lượt thất bại vẫn hết quota; 429 1–60 giây; 2 instance cùng quota với concurrency; quota outage 503; log không chứa tên/số/token/CSRF fixture; không đổi transfer/ledger/challenge/idempotency/reservation | Pass lát API GAP-02 |
| Migration | Fresh V1–V26 trong HTTP test; upgrade V25→V26 riêng; banking_app có CRUD quota, vẫn không có UPDATE ledger; permission count không đổi | Pass |
| Browser/manual GAP-02 | Chưa thực hiện trong lần này; không tạo screenshot hoặc suy browser pass từ component/HTTP. User đã nhận phần manual M4, chưa có kết quả manual GAP-02 | Chưa chạy |

Các test regression bootstrap hỏng không được coi là đã đạt hoặc đã miễn gate. Source JdbcFraudEvaluation và hai lớp regression trên không thay đổi trong GAP-02; nguyên nhân cần xử lý riêng trước gate BE toàn bộ. Không kết luận đã có baseline runtime reproduction nếu chỉ đọc source.

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Bàn giao BE riêng | [[digitalbanking-docs/docs-backend/modules/transfer/GAP-02-recipient-resolve-handoff.md]] và [[digitalbanking-docs/docs-frontend/management/15-gap02-be-handoff.md]] |
| Bàn giao Security riêng | [[digitalbanking-docs/docs-common/design/GAP-02-recipient-disclosure-review.md]] và [[digitalbanking-docs/docs-frontend/management/16-gap02-security-handoff.md]] |
| Common/feature/design/guide | SRS, DB, 07, Security, module contract, DECISIONS, OpenAPI README/YAML/types, FE-03/CUST-TRANSFER/local guide đồng bộ |
| Tracker / GAP | GAP-02 phương án đã chốt, lát code/API đang kiểm chứng; M5/GAP-08/09 và M4 không tự đóng |
| Review | User chốt phương án qua chat, chưa ghi BE/BA/Security trực tiếp ký hoặc nghiệm thu UI/browser cuối |
| Commit / push / merge | Chưa thực hiện; working tree cùng M4 chưa commit. Giữ mỗi task một commit khi đủ điều kiện |

## 6. Kết quả lần chạy

Đã triển khai GAP-02 theo quyết định, có API HTTP/DB và component evidence. FE lint/typecheck/schema/format/build và 11 focused tests đạt; full suite đã chạy có 2 assertion version cũ, đã sửa và kiểm lại nhóm bị ảnh hưởng. Chưa có browser/manual GAP-02; regression BE bootstrap ngoài scope cần xử lý trước gate BE toàn bộ. Không tuyên bố đóng M5 hoặc merge; GAP-08/09 chờ người dùng chốt sau.

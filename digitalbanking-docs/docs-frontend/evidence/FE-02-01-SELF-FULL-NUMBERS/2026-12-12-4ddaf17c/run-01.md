# Phiếu FE-02-01-SELF-FULL-NUMBERS / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | FE-02-01 / SELF-FULL-NUMBERS, FET-03/14 |
| FE/BE SHA / tree | 4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412; dirty có sẵn login nhanh/OTP chuyển tiền/history collapse/header và tài liệu; không ghi chúng là kết quả lượt này |
| Contract | OpenAPI v1 1.9.0 → additive 1.10.0 theo chốt dưới đây; DB giữ V40 |
| Nguồn đã đọc | FE README/tracker FE-02-01/PROFILE-PHONE, roadmap/lifecycle/template; FE-02/standards UI/API/security và CUST-HOME/PROFILE/ACCOUNT; common07/security/Modules contract, SRS và YAML; BE README/customer/account designs và source read/ownership/crypto |
| Phạm vi được phép | Chat12/12/2026: “tôi chốt phạm vi trên thực hiện theo đề xuất, nhớ chỉnh sửa các tài liệu liên quan” — chấp thuận toàn bộ đề xuất ngay trước: SĐT/STK chính chủ đầy đủ, giữ dữ liệu người khác/staff masked; hiện trực tiếp không OTP riêng khi xem; sửa contract/BE/FE/docs/tests |

## 2. Kiểm tra sẵn sàng

Chốt mới thay phần PROFILE-PHONE chờ quyết định. GET /customers/me thêm phone nullable; GET /accounts thêm accountNumber trong từng item chính chủ; GET /accounts/{id} trả accountNumber chỉ owner, staff giữ response masked. Giữ các field Masked/Last4, shared account.api/customer.api PII-free và receipt/history/counterparty masked. Không đổi quyền/endpoint mới, tiền/OTP/hạn mức, email/CCCD. Mã hóa/columns đã có nên không migration. Quyết định của người điều hành không thay sign-off BE/BA/Security hay nghiệm thu runtime.

## 3. Thay đổi và kịch bản

Đồng bộ common/API/security/modules và YAML trước implementation. Owner HTTP DTO riêng bọc masked DTO; kiểm ownership trước đọc ciphertext và giải mã, fail closed, toString redacted; staff không đi qua owner-decrypt. FE v1 dùng dữ liệu đầy đủ cho hồ sơ/home/account/source picker/history account filter, không persist/log số. Mock chỉ môi trường dev/test; không thêm handler mơ hồ hoặc fallback BE.

## 4. Đối chiếu hoàn thành

Chưa chạy. Mục tiêu: owner đúng, foreign403, staff không có phone/accountNumber, null phone, zero đầu, no-store, crypto failure an toàn; FE parser/mock/UI đúng phạm vi, receipt/history vẫn masked; static/API/build/targeted/full checks theo kết quả thật; browser synthetic và PostgreSQL nếu môi trường hỗ trợ.

## 5. Tài liệu và review

Đồng bộ design/feature/standards, BE customer/account, common07/security/modules, OpenAPI/changelog, DECISIONS/tracker. UI và owner review còn mở; không commit/push/merge/deploy khi chưa có chỉ đạo mới cho bản chỉnh này.

## 6. Kết quả lần chạy

Đang thực hiện; update_running_summary không có trong tool list phiên này. Giữ working tree và cache/build output có sẵn.

## Tiến độ kiểm chứng và giới hạn — 12/12/2026

- Contract common/YAML1.10.0, generated v1 types và BE/FE đã sửa. Không đổi SQL/migration/shared module API, staff/history/receipt/recipient vẫn masked. FE cho phép field mới undefined để tương thích rollout cũ (fallback masked), còn BE mới self bắt buộc phone nullable/accountNumber; null phone hiển thị Chưa cập nhật.
- Script contract lượt đầu có lỗi biến read(y) và replacement string JavaScript diễn giải pattern dollar-quote; đã sửa script idempotent, dựng lại riêng YAML từ baseline HEAD (YAML không có dirty trước task), dùng callback replacement. api:generate:v1/api:check sau sửa đạt, không ghi YAML lỗi là nguồn hợp lệ.
- FE lint lượt đầu3 unused imports/constant sau tách schema/fixture; đã bỏ và rerun lint/type/API/format/build đạt. Lệnh format toàn src không đổi file ngoài các thay đổi đang có. Build có warning Zod annotation và chunk>500kB hiện hành.
- `pnpm exec vitest run --maxWorkers=1` đã chạy rộng nhưng có timeout mặc định20s và selector failures trong dashboard/audit/staff export/maker-checker khi chạy cùng BE; đã dừng sau khi có fail để chuyển sang checks liên quan. Đây là lượt chưa hoàn tất, không có tổng full-suite/pass gate. Log local .tmp/self-fe-tests.log; không tự tăng timeout hoặc sửa behavior nghiệp vụ để làm xanh.
- `pnpm exec vitest run src/features/accounts/v1/customer-read-api.test.ts src/features/accounts/v1/customer-read-contract.test.mjs src/shared/api/contracts.test.mjs src/features/staff/v1/staff-lookup-api.test.ts --maxWorkers=1`: exit0,3files/27tests pass/2.03s. staff-lookup-api.test.ts không tồn tại nên không tính đã kiểm file này. Unit mới kiểm self phone/STK/null/zero đầu/no-store và staff parser bỏ accountNumber. Test schema giữ base CustomerProfile/AccountSummary không có full field.
- Docker ban đầu chưa chạy; đã khởi động Docker Desktop nền để Testcontainers PostgreSQL. Docker tự bật5 backend QA cũ; đã dừng đúng5 backend đó để giải phóng RAM, giữ nguyên container/DB/volume. Không deploy/recreate backend cũ. Gradle compile đầu biên dịch được nhưng fail AccessDenied khi ghi problems-report.html; lượt unit mặc định sau đó được dừng để tránh chạy trùng. Chạy lại có quyền Docker/write reports, --no-problems-report, không thay Gradle config.
- BE lượt đầu85tests/9classes:84pass/1fail, gồm HTTP/PostgreSQL self/foreign/staff, architecture, serializer và unit; lỗi duy nhất owner-detail assertion fieldset cũ thiếu accountNumber. Đã sửa assertion, bổ sung kiểm roleCUSTOMER/no plaintext staff và test sai last4; đang chạy lại bản cuối. Không ghi pattern StaffCustomerDetailControllerPostgreSqlIntegrationTest là class đã chạy vì không có class đó; role matrix staff thật nằm ở SessionCustomerAccountReadPostgreSqlIntegrationTest.
- Browser `node .tmp/self-numbers-browser.cjs`: exit0, Chrome headless1440/768/360 với UIUXPreview/MSW. Kiểm home/account/profile/source/history account filter đầy đủ/zero đầu, null phone placeholder, email/counterparty masked, không plaintext trong storage/URL, không overflow/pageerror. Lượt thử null bằng invalidate cache không đổi UI như dự kiến nên không coi pass; thêm scenario dev/profile-no-phone theo null contract và chạy lại đạt. Mock scope staff trả403 self và masked detail. Đã xem ảnh profile360; dữ liệu tổng hợp. Browser mock không chứng minh hosted cookie/quyền/ledger; BE HTTP/PostgreSQL ghi riêng.

## Kết quả BE cuối

`./gradlew.bat test --tests '*OwnerAccountReadServiceTest' --tests '*OwnerPhoneDisclosureTest' --tests '*OwnerAccountResponseTest' --tests '*ModuleBoundaryArchTest' --tests '*AccountControllerPostgreSqlIntegrationTest' --tests '*AdminCustomerAccountsControllerPostgreSqlIntegrationTest' --tests '*CustomerProfileControllerPostgreSqlIntegrationTest' --tests '*StaffCustomerDetailControllerPostgreSqlIntegrationTest' --tests '*SessionCustomerAccountReadPostgreSqlIntegrationTest' --max-workers=1 --no-daemon --no-problems-report`: exit0, BUILD SUCCESSFUL7m23s,9classes/86tests/0fail/0error/0skip, gồm jacocoTestReport. XML actual đã tổng hợp backend-test-summary.json; có AuditBoundaryArchTest đi cùng architecture, không có class StaffCustomerDetailControllerPostgreSqlIntegrationTest (pattern không match). Role matrix staff actual ở SessionCustomerAccountReadPostgreSqlIntegrationTest và AdminCustomerAccountsControllerPostgreSqlIntegrationTest. Không coi đây là full BE check toàn repo.

Owner list/detail trả STK giữ0 đầu, profile self trả phone/null, no-store; foreign403+C3/mapping/role isolation; staff Operations/Admin/Auditor không có accountNumber và profile vẫn masked. Unit bảo đảm authorize-before-decrypt, missing owner row/crypto failure/sai last4 fail closed không có cause chứa plaintext; self wrappers redacted toString; HTTP serializer flat. Không đổi shared account.api/customer.api, migration hoặc money/OTP path.

FE contracts/parser rerun cuối3files/27tests pass/2.02s. FE UI3files lượt đầu28pass/1timeout tại integrated M5 validation/review (lượt chung CPU với BE); đang rerun cùng3files bằng timeout mặc định sau khi BE hoàn tất. Lượt rộng trước đó dừng khi đã có fail, vẫn không ghi full-suite/gate xanh.

## Kết quả cuối — 12/12/2026

- FE UI rerun cùng3files (`V1CustomerDashboard.test.tsx`, `AccountInformation.test.tsx`, `StaffLookup.test.tsx`), `--maxWorkers=1`, timeout mặc định20s: exit0,29/29pass,66.18s tổng (20:02:27 Asia/Bangkok). Cộng nhóm contract/parser27pass =56tests/6files liên quan, không phải full suite. Lượt UI trước28pass/1timeout và lượt rộng dừng sau fail giữ nguyên ghi nhận.
- Static cuối `pnpm lint`, `pnpm typecheck`, `pnpm api:check`, `pnpm format:check`, `pnpm build`: exit0,3566modules/build9.32s. Giữ warnings Zod annotation/chunk>500kB; không đổi timeout/toolchain.
- BE final86/86 (9classes) đã chạy trên source cuối, gồm test số decrypt không khớp last4 và role CUSTOMER gate. frontend logs hai nhóm liên quan, backend-test-summary.json và browser-result.json/3ảnh profile là artifact thật được lưu cùng phiếu. Browser script và hướng dẫn local có scenario null; dữ liệu tất cả synthetic.
- Đã đồng bộ common07/SRS/security/Modules contract, YAML/OpenAPI README/generated types; BE customer/account designs/overview/readmes; FE feature/standards/local guide và design5screens; DECISIONS/tracker, ghi blocker PROFILE-PHONE cũ đã được chốt tiếp. Không đổi module API masked hay DB migration. `git diff --check` cuối đạt, chỉ warning LF/CRLF.

Đạt implementation và checks BE local HTTP/PostgreSQL, FE source/component/mock browser trong phạm vi đã chốt. Chờ review UI/owner BE–BA–Security và API hosted/browser cùng BE deployment mới; chưa nghiệm thu toàn bộ FE-TEST-03, chưa full FE/BE regression gate hoặc Cloud. Working tree vẫn dirty trên4ddaf17c với các sửa có sẵn; không có commit mới, chưa push/merge/deploy lần sửa này. Không suy chốt phạm vi thành owner sign-off. Không còn câu hỏi phạm vi cản code của task con.

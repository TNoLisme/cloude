# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-04

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Codex |
| Task cha / con | [FE-REL-V1-AI-ADVISORY](../../../management/03-work-tracker.md), BE-AI-01 |
| FE SHA / working tree | Nền `b514ffe27260cd22c2d38a595f8757aa57795d44`, nhánh `yuiyL`, dirty từ trước; index rỗng đầu/cuối |
| BE SHA / môi trường | Cùng nền, Java 21, PostgreSQL 16 Testcontainers cô lập, app Spring HTTP cổng ngẫu nhiên |
| Contract | OpenAPI v1.3.0 `assessTransferRisk` và `createTransfer`; schema public giữ nguyên |
| Mức chứng minh | Unit/component, MSW, browser mock, HTTP với phiên và PostgreSQL thật trên app test; targeted T2 |
| Nguồn đã đọc | AGENTS, README/tracker/lifecycle/roadmap FE, FE-03, CUST-TRANSFER, standards API/Auth/FE-TEST-03, BE-AI-01, SRS NFR-001/004, Modules contract, OpenAPI v1 và kế hoạch run-03 |
| Phạm vi được phép | User trả lời “thực hiện đi” sau khi duyệt ca giả danh ngân hàng và yêu cầu xử lý nền. [DEC-AI-01](../../../../../DECISIONS.md#phê-duyệt-ca-thực-hiện-demo-ngày-05122026) |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ và ảnh hưởng | Quyết định / trạng thái | Tiến độ |
|---|---|---|---|
| Copy và timing | User duyệt ca và yêu cầu không trì hoãn xác nhận; kế hoạch có copy và budget thử | Triển khai lời nhắc xác minh qua kênh chính thức, FE 700 ms và BE 500 ms trong use case | Demo browser mock đã kiểm; chờ review UI |
| Runtime + DB | API v1 đã có; môi trường cũ đang chạy độc lập | Dùng Testcontainer và Spring với cookie/CSRF thật. Không dùng thông tin đăng nhập của stack đang chạy | HTTP qua PostgreSQL đạt; browser với phiên QA còn mở |
| Nguồn nhãn APP | SynSEPA thiếu ca dương theo temporal split. FCA mô tả hai năm và ca giả danh nhưng quyền truy cập, schema gốc và quyền xuất qua Sandbox chưa xác minh | Giữ nghiên cứu synthetic, không nối ML runtime | Bị chặn ở dataset/holdout |

## 3. Thay đổi và kịch bản

- `PreTransferAdvisoryPanel` tự kết thúc chờ sau 700 ms kể cả transport không dừng ngay; bỏ phản hồi muộn. Thử xác nhận khi promise advisory chưa resolve trong `V1CustomerDashboard.test.tsx`. Controller chuyển sang `admitting` ngay khi bấm, panel unmount và huỷ request.
- Preview `?advisoryPreview=v1` dùng panel thật và MSW với fixture warning, thiếu lịch sử, chậm 1.200 ms. Nhấn xác nhận trong preview chỉ mô phỏng tại UI. Chế độ dev mock không có proxy đến backend. Production build không có mã hoặc route preview trong JavaScript.
- `TransferRiskAssessment` dùng semaphore hai slot theo JVM. Hết chỗ trả `UNAVAILABLE`. Ngân sách 500 ms dùng monotonic clock, truyền phần thời gian còn lại vào truy vấn lịch sử. Adapter đặt `statement_timeout` ở transaction chỉ đọc riêng. Quyền, body allowlist và luồng tiền dùng kiểm tra hiện có. Đây là giới hạn cho use case và statement history, không phải hard deadline toàn HTTP khi chờ pool, đọc Account hoặc chạy ở tầng filter.
- Test HTTP seed năm khoản synthetic 80.000–120.000 VND, sau đó xác minh login/OTP, session cookie và CSRF thật. Nháp 350.000 VND tới đích mới trả `WARNING`; nháp 150.000 VND trả `UNAVAILABLE` theo wiring rule-only. Snapshot số dư, transfer, ledger, limit, notification, idempotency, challenge và audit không đổi sau hai lần đánh giá. Thiếu CSRF trả 403. Test adapter tạo lock trong PostgreSQL cô lập và thấy query bị PostgreSQL hủy với `57014`.

## 4. Đối chiếu hoàn thành

### Backend advisory và API thật

```powershell
.\gradlew.bat test --tests '*TransferRiskAssessment*' --tests '*TransferAdvisory*' --tests '*JdbcTransactionHistory*' --tests '*PreTransfer*' --tests '*AdvisoryRateLimitTest' --tests '*SessionCustomerAccountReadPostgreSqlIntegrationTest' --no-daemon --max-workers=2
```

`BUILD SUCCESSFUL`, 70 test pass, 0 fail/skip, gồm 4 test adapter PostgreSQL và 9 test phiên/Account/HTTP với Postgres. Khi viết test trước, hai test mới fail vì chưa có timeout và xử lý quá tải; ca E2E HTTP đầu tiên trả 404 vì profile test tắt module Transfer, được sửa bằng bật module trong cấu hình test. Test pass xác nhận thay đổi trong app test, không phải kết quả trên PID QA có từ trước.

### Hồi quy T2

```powershell
.\gradlew.bat test --tests '*TransferT2PostgreSqlIntegrationTest.commitsMoneyLedgerBothScopesAuditAndOutboxThenReplaysExactBody' --tests '*TransferT2PostgreSqlIntegrationTest.duplicateExecutorAndHttpRetryNeverWriteTwice' --tests '*TransferT2PostgreSqlIntegrationTest.accountLockTimeoutIsBoundedAndLeavesNonterminalIntent' --no-daemon --max-workers=2
```

`BUILD SUCCESSFUL`, cả ba test T2 pass, cùng 22 test architecture do build chạy kèm. Không chạy benchmark 20 RPS/10 phút hoặc đo chênh p95 giữa advisory bật/tắt.

### Frontend và OpenAPI

```powershell
node ./node_modules/vitest/vitest.mjs run --maxWorkers=2 src/features/transfers/v1 src/features/accounts/v1/V1CustomerDashboard.test.tsx src/mocks/AdvisoryPreview.test.tsx src/mocks/TransferPreview.test.tsx src/shared/api/contracts.test.mjs src/features/accounts/v1/customer-read-contract.test.mjs
node ./node_modules/typescript/bin/tsc -b
node ./node_modules/eslint/bin/eslint.js . --max-warnings=0
node scripts/check-api.mjs
node ./node_modules/vite/bin/vite.js build --outDir ../digitalbanking-backend/build/advisory-fe-dist
```

Node 22.14.0, 41/41 test pass, typecheck/lint/OpenAPI pass và production build đạt. Lượt Vitest không giới hạn worker có một test preview v2 hết thời gian chờ danh sách tài khoản; lượt `--maxWorkers=2` chạy lại cả nhóm đạt. Build vẫn báo cảnh báo chunk lớn và chú thích từ thư viện. Không có dấu vết mã preview/MSW trong các JavaScript asset đã sinh. Bộ Python ngoại tuyến 11/11 pass.

### Browser

Đã mở `http://127.0.0.1:5174/customer/transfers/new?advisoryPreview=v1`. Thấy lần lượt cảnh báo, thiếu lịch sử, phản hồi chậm chuyển thành unavailable, xác nhận giả lập, rồi trả tab về kịch bản cảnh báo. Giữ mock preview đang chạy cho người dùng kiểm tra. Hành trình browser login và review từ API QA thật vẫn mở.

## 5. Tài liệu và review

Đã đồng bộ FE-03, CUST-TRANSFER, hướng dẫn local, tracker, Modules contract, BE-AI-01 và DEC-AI-01. `git diff --check` đạt. Chưa ghi UI được duyệt, ký nhận E2E/latency hoặc thay đổi scope phát hành ML.

## 6. Kết quả lần chạy

Vite mới chạy mock ở 5174 để xem demo. Không restart backend QA cũ ở 28080, Vite API 5173, PostgreSQL QA 25432 hay SMS 28081. Các Testcontainers do test tạo và app Spring test đã kết thúc. Không stage, commit hoặc push. Scorer ML/SystemOne chưa được nối và benchmark tải chung còn mở.

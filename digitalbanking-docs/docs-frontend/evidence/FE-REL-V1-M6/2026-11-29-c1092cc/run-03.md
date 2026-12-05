# Phiếu chạy task FE-REL-V1-M6 / run-03

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 29/11/2026 Asia/Bangkok, Codex |
| Task cha / con | FE-REL-V1-M6 / FE-06-02, lát Fraud Review |
| FE SHA / working tree | `c1092cc`, cây sạch lúc bắt đầu, nhánh `codex/fe-be-v1-integration`. Thay đổi còn trong working tree khi kết thúc |
| BE SHA / môi trường | `c1092cc`, code runtime giữ nguyên, chạy ca mới bằng MockMvc và PostgreSQL 16 Testcontainers với dữ liệu tổng hợp |
| Contract | OpenAPI v1.1.0, blob `2f85d46edcb6f647b0a75a41bfa05d92f08e4457`, `listFraudFlags` và `reviewFraudFlag` |
| Mức chứng minh | Source, FE component/transport, BE HTTP/PostgreSQL cô lập. Browser QA chưa kiểm được |
| Nguồn đã đọc | FE README, work tracker, mock-first roadmap, lifecycle, FE-06, OPS-FRAUD, API/data standards, FE-TEST-03, Common API §3.4–3.6 và §8.7.2, Common FR-044–048, Security §5.1, OpenAPI v1.1.0, `FraudFlagController`, `FraudFlagHttpQuery`, `SecurityFilterChainConfig`, `FraudJdbcRepository` |
| Phạm vi được phép | Nối Fraud Review v1 trên màn Cờ rủi ro hiện tại, giữ policy BE, kiểm quyền, trạng thái, audit và sổ cái |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Quyết định người dùng | Tiếp tục |
|---|---|---|---|
| GAP-07 / GAP-11 | BE kiểm `ROLE_OPERATIONS` và `FRAUD_REVIEW` cho POST, FR-048 quy định quyết định review trên flag | Chat ngày 29/11/2026 “Chốt GAP-07/11 theo đề xuất, triển khai Fraud Review cho M6” | Có, trong lát Fraud Review v1 |
| FR-044–047 và các action staff khác | Độ phủ rule engine và policy từng action có nghiệm thu riêng | Ngoài phạm vi quyết định này | Theo tracker tương ứng |

## 3. Thay đổi và kịch bản

- `/staff/risk` giữ nguyên màn staff v1, thêm modal xác nhận cho Operations khi cờ `OPEN` hoặc `UNDER_REVIEW`. POST gửi `decision`, `notes` nếu có và CSRF qua client hiện tại. Ghi chú tối đa 500 ký tự, trong bộ nhớ của modal đến lúc đóng. Kết quả hợp lệ phải trùng ID/reference, quyết định và trạng thái được chọn, có reviewer/thời điểm từ BE. Adapter v1 lọc `notes` và `matchedValue` trước khi đẩy vào UI/cache. BE tiếp tục trả `matchedValue` đã qua validator theo schema v1.
- Cờ `ALLOWED`, `BLOCKED`, `CLOSED` chỉ đọc. Nếu 409 hoặc kết quả chưa rõ, UI đọc `GET /api/v1/fraud-flags?reference=...` và đối chiếu đúng `flagId`. Khi timeout/network/5xx/response sai schema và cờ vẫn reviewable, UI giữ khóa gửi lại trong bộ nhớ của workspace hiện tại. Khi nhận 403, dùng callback xóa cache staff và tắt thao tác review trong workspace. Khi nhận 429, tôn trọng `Retry-After` nếu server gửi. Điều hướng khỏi chi tiết hủy chờ request, cờ chờ đối chiếu còn trong workspace.
- BE giữ logic đã bàn giao. Ca tích hợp mới tạo một giao dịch tổng hợp 10.000.000,0 VND và một cờ rule lớn cho mỗi quyết định. Các ca dùng session/CSRF synthetic trong DB cô lập, không thay dữ liệu QA đã dùng ở M4/M5. Các lệch tài liệu về ghi chú, 409 và snapshot audit được sửa theo runtime v1.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| FR-048 / FE-06-02 | Bốn quyết định gọi POST một lần với CSRF và hiển thị trạng thái trả về | ALLOW→ALLOWED, BLOCK→BLOCKED, ESCALATE→UNDER_REVIEW, CLOSE→CLOSED, không gửi Idempotency-Key. FE hiển thị reviewer và ẩn notes | Đạt | Vitest `run src/features/staff/v1/V1StaffWorkspace.test.tsx src/features/fraud/v2/fraud-api.test.ts --testTimeout 15000`, 18/18 |
| FET-10/13 · FE | Admin/Auditor chỉ đọc. 403 thu quyền, 409 hoặc unknown đối chiếu đúng flag | Kiểm Admin/Auditor, gọi callback 403, 409 đọc CLOSED và 500 đọc cờ OPEN vẫn khóa. Mỗi ca chỉ gọi một POST | Đạt | Cùng bộ Vitest, jsdom |
| FR-048 / AC-026/027 · BE | HTTP v1 thực thi quyền, CSRF, review, audit C2 và nguyên vẹn số dư/ledger | Bốn ca dùng cookie, chặn thiếu CSRF và Customer, xác thực reviewer/time, payload không trả notes. Lỗi ghi C2 làm cờ rollback về OPEN. Mỗi quyết định thành công tạo đúng một audit và giữ nguyên số dư, ledger, trạng thái COMPLETED. Ba trạng thái terminal trả 409 khi gửi lại | Đạt | `TransferT2PostgreSqlIntegrationTest.fraudReviewUpdatesOnlyFlagAndWritesC2Audit`, 4/4, PostgreSQL 16 |
| FR-048 / 409 đồng thời | Tranh chấp terminal/lock trả mã lỗi đã bàn giao và ánh xạ hợp lệ | `FraudFlagIT` 7/7, `ReviewStateTransitionTest` 10/10, zero skipped. Cổng kiến trúc 22/22 | Đạt | `gradlew.bat test --tests '*TransferT2PostgreSqlIntegrationTest.fraudReviewUpdatesOnlyFlagAndWritesC2Audit' --tests '*FraudFlagIT' --tests '*ReviewStateTransitionTest' --offline --no-daemon --max-workers=1`, JUnit XML cuối |
| Cổng frontend | Lint, format, TypeScript, generated contract và build | Mã FE đạt các cổng kiểm. Build báo warning sẵn có về annotation dependency/chunk size | Đạt | ESLint vùng thay đổi, Prettier, `tsc -b`, `node scripts/check-api.mjs`, `vite build` |
| FET-10/13/14 · Browser QA | Mở màn tích hợp bằng phiên QA và thao tác thực tế | HTTP loopback FE `5176/staff/risk` và BE `18088/actuator/health` đều 200. Computer Use timeout tại `service_info` sau khi khởi động lại và kiểm lại kết nối. Chưa thao tác màn, chưa có ảnh | Chưa kiểm chứng | QA loopback probe và kết quả công cụ browser 29/11/2026 |

Lần chạy BE đầu tiên đặt kỳ vọng `matchedValue` vắng mặt và thất bại ở cả bốn ca. Source `FraudFlagHttpQuery` và schema v1 xác nhận BE có thể trả trường đã qua validator. Sửa kỳ vọng và thiết kế theo contract rồi chạy lại toàn bộ lệnh trên. Scope FE vẫn bỏ trường khỏi projection dùng ở màn review.

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Quyết định / căn cứ | [DEC-INT-026](../../../../../DECISIONS.md#dec-int-026--gap-0711--fraud-review-cho-m6). [Common design §7.2](../../../../docs-common/design/03.%20fraud-detection-rules.md#72-hợp-đồng-api-tra-cứu-và-thẩm-định-cờ-gian-lận) đồng bộ ghi chú, 409 và projection audit với BE. YAML/runtime giữ nguyên |
| Feature / design / guide | [FE-06](../../../features/FE-06-operations-and-fraud.md), [OPS-FRAUD](../../../design/screens/OPS-FRAUD.md), [QA local](../../../guides/01-local-development.md#qa-m6-fraud-review). Dùng shared API/data standards hiện hành |
| Tracker / handoff | [Tracker FE](../../../management/03-work-tracker.md), [Handoff M6](../../../management/19-m5-open-items-m6-handoff.md), [Integration log](../../../management/10-fe-be-integration-log.md) |
| Review UI / Review tích hợp | Chat 29/11/2026 chốt triển khai lát review. UI cuối và review riêng của BE/Security/QA còn mở |
| Readiness / merge | Chờ kiểm browser và xác nhận review/merge theo FE-TEST-03. Chưa commit, push hoặc merge lần chạy này |

## 6. Kết quả lần chạy

Đã nối Fraud Review v1 và xác nhận hành vi qua bộ kiểm thử frontend và BE HTTP/PostgreSQL cô lập. FE-06-02 ở mức đang kiểm chứng. GAP-07/11 chỉ chốt quyết định cho FR-048. Độ phủ FR-044–047, các action staff khác, duyệt UI cuối và M6 maker–checker còn theo tracker. Kiểm browser bằng cờ tổng hợp riêng và ghi kết quả trước khi xác nhận mốc merge.

# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-01

## Cập nhật 05/12/2026

Docker đã khả dụng; `JdbcTransactionHistoryPostgreSqlIntegrationTest` chạy 4/4 test thành công trên PostgreSQL Testcontainer riêng với dữ liệu synthetic. Đây là kiểm chứng adapter SQL, không phải browser hoặc endpoint-to-database và không chứng minh toàn bộ side effect. Chi tiết query plan và lệnh chạy xem `BE-AI-01-advisory-implementation-status.md`. Các mục Docker blocked bên dưới phản ánh trạng thái tại thời điểm chạy 04/12, không còn là trạng thái hiện tại.

## Đính chính sau kiểm tra lại

- 404 không còn bị ẩn: cả `ACCOUNT_NOT_FOUND` và `NOT_FOUND` đều hiển thị không đánh giá được. Test panel hiện có 5 ca; draft được bảo vệ bằng cờ `current` và `AbortController`, không phải epoch.
- Bucket transfer riêng không bị trừ bởi advisory; request advisory đã đăng nhập cũng không lấy token quota đọc chung. Request chưa đăng nhập vẫn dùng quota IP chung.
- Lần chạy backend rộng có 175 test với 1 lỗi khởi tạo `ObservabilityIntegrationTest` do Docker, không phải 175 test pass.
- Lần chạy frontend toàn bộ trước đó có 218 pass và 37 fail; chưa chứng minh tất cả cùng một nguyên nhân hoặc đều ngoài phạm vi. Node 24 ngoài dải hỗ trợ; trên môi trường này thêm `NODE_OPTIONS=--no-experimental-require-module` đã chạy được test mục tiêu, nhưng không thay thế việc xác minh trên Node 22.
- Test MockMvc, test SQL dựa trên mock và test thành phần không chứng minh integration đầy đủ với PostgreSQL, runtime thật hoặc browser thật.

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 04/12/2026 · Agent (Antigravity) |
| Task cha / con | Task AI/Fraud advisory trước chuyển tiền (yêu cầu người điều hành 04/12/2026) |
| FE SHA / working tree | Nền `b514ffe27260cd22c2d38a595f8757aa57795d44` (nhánh `yuiyL`); working tree **dirty**, chưa commit |
| BE SHA / môi trường | Cùng nền `b514ffe`; không chạy DB/Testcontainers (Docker không khả dụng) |
| Contract | `digital-banking-v1.yaml`, `info.version` `1.3.0`, thêm `assessTransferRisk` |
| Mức chứng minh | Test thành phần (Vitest + JUnit), HTTP MockMvc; **không** có browser/API thật |
| Nguồn đã đọc | BE-AI-01, BE-AI-01 verification report, `design/03. fraud-detection-rules.md`, OpenAPI v1, `docs-frontend/templates/task-run-template.md` |
| Phạm vi được phép | Thêm endpoint advisory + panel cảnh báo; không đổi `POST /transfers`, không đổi `T1`/`T2`, không commit |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| BE-AI-01 cấm đưa AI/ML hoặc dịch vụ ngoài vào đường tiền `T2` | Giữ advisory ngoài `T1`/`T2`, mặc định tắt | Yêu cầu 04/12/2026: AI chỉ cảnh báo, không đổi tiền | Có |
| Chưa có dataset gán nhãn, chưa hiệu chuẩn trọng số | Không thể tuyên bố hiệu năng | Yêu cầu 04/12/2026: báo giới hạn thay vì bịa | Có, chỉ advisory rule-only |
| Chưa có phê duyệt privacy để gọi SystemOne | Default-off, chỉ fixture synthetic | Yêu cầu 04/12/2026 | Có, giữ tắt |
| Docker không chạy | Không kiểm chứng được SQL trên PostgreSQL thật | Môi trường hiện tại | Blocked cho phần DB |

## 3. Thay đổi và kịch bản

- `digitalbanking-frontend/src/features/transfers/v1/PreTransferAdvisoryPanel.tsx`: panel advisory trong màn review, gọi `POST /transfer-risk-assessment`, hiển thị loading/warning/insufficient/unavailable, hiển thị unavailable khi API trả lỗi 404, huỷ kết quả cũ khi draft đổi.
- `digitalbanking-frontend/src/features/transfers/v1/M5TransferPage.tsx`: chèn panel phía trên nút "Xác nhận chuyển tiền"; không đổi `controller.start(review)`.
- `digitalbanking-docs/openapi/digital-banking-v1.yaml`: thêm path/schema advisory (additive).
- Tái lập: mở `/customer/transfers/new`, chọn tài khoản nguồn, xác minh người nhận, nhập số tiền, bấm "Xem lại giao dịch".

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked | Evidence |
|---|---|---|---|---|
| Panel đánh giá đúng draft hiện tại | Gọi 1 lần với `{sourceAccountId, destination, amount, currency}` | Body không chứa `description`, `customerId`, score | **Pass** | `PreTransferAdvisoryPanel.test.tsx` (5/5) |
| Kết quả cũ bị bỏ khi draft đổi | Response cũ không render | Đúng (`current` + abort) | **Pass** | test "discards a stale response" |
| Phân biệt thiếu lịch sử và không đánh giá được | Hai thông điệp khác nhau | Đúng | **Pass** | test "distinguishes unavailable" |
| API trả 404 | Hiển thị không đánh giá được | Đúng với hai mã lỗi | **Pass** | test 404 |
| Assessment không tự gửi transfer | Không có `POST /api/v1/transfers` | Chỉ 1 request tới `/transfer-risk-assessment` | **Pass** | assert `toHaveBeenCalledTimes(1)` + URL |
| Luồng xác nhận chuyển tiền không đổi | Vẫn 1 `POST /transfers` với idempotency + CSRF | Test thành phần pass, chưa kiểm chứng browser/API thật | **Pass (component)** | `V1CustomerDashboard.test.tsx` (5/5) |
| Endpoint authorization | Customer + `TRANSFER_CREATE`; staff/thiếu quyền 403; ẩn danh 401 | Đúng, history không bị gọi khi bị từ chối | **Pass (MockMvc)** | `TransferRiskAssessmentHttpTest` (7/7) |
| Rate limit riêng | Bucket riêng transfer không bị trừ | Request đã đăng nhập không tiêu quota đọc chung | **Pass** | `AdvisoryRateLimitTest` (4/4) |
| Aggregate SQL đúng customer/source/destination/time window + giới hạn mẫu | Có `LIMIT`, filter, `percentile_cont` | Đúng ở mức đơn vị | **Pass (unit)** / **Blocked (PostgreSQL)** | `JdbcTransactionHistoryAdvisoryTest` |
| Toàn bộ suite frontend | Xanh | 218/255 pass; nguyên nhân 37 test còn lại chưa được xác minh đầy đủ | **Fail** | log Vitest 04/12/2026 |
| Lint / format / typecheck / api:check | Xanh | `eslint --max-warnings=0`, `tsc -b`, `prettier --check`, `api:check` v1+v2 đều pass (Node 24 kèm cờ tương thích) | **Pass** | lần chạy 04/12/2026 |
| Test backend liên quan | Xanh | 175 test, 1 lỗi khởi tạo do Docker; các test khác pass | **Fail (Docker)** | task-775 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | `BE-AI-01-advisory-implementation-status.md`, `openapi/README.md`, `DECISIONS.md` (DEC-AI-01) |
| Tracker / GAP | Chưa cập nhật tracker; cần người điều hành mở task chính thức |
| Review UI của người dùng | **Chưa duyệt** |
| Review tích hợp / PR | Chưa có |
| Readiness / xác nhận merge | Chưa có; working tree dirty, chưa commit/push |

## 6. Kết quả lần chạy

Phần backend advisory và panel frontend có test ở mức thành phần và HTTP MockMvc; nhóm test mục tiêu đã pass sau khi sửa lỗi 404 và tách quota. Chưa có bằng chứng trên PostgreSQL thật, chưa có bằng chứng browser với BE đang chạy, chưa có dataset/model nào được xác minh nên ML/SystemOne vẫn tắt. Suite frontend toàn bộ trước đó có 37 test đỏ; nguyên nhân chưa được xác minh đầy đủ, cần chạy lại trên Node 22 theo yêu cầu của repo trước khi coi là gate xanh.

# Phiếu FE-05-01-DIAGNOSIS / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-05-01; chẩn đoán read-only CUST-HOME |
| FE/BE SHA / working tree | f9e549f7d5a82c0afb23f8a18129bc32873c7333; tree đã dirty trước lượt này (auth code/tests, DECISIONS, FE docs/tracker và evidence release); không thay các thay đổi đó |
| Contract | OpenAPI v1 info.version 1.9.0 |
| Mức chứng minh | Đọc source/docs và ảnh người dùng; chưa đọc response có xác thực/DB hosted |
| Nguồn | FE README, tracker FE-05-01/M3, roadmap, lifecycle, template; FE-05, API standards, CUST-HOME; common 07 §8.5.1, Modules contract §10/FINAL, security; YAML GET /limits; V1HomeOverview, limits-read-api, LimitCustomerService, LimitReadRepository, V28, DefaultLimitBackfillJob, JdbcLimitDefaultStore, DefaultLimitProvisioner; evidence FE-DEPLOY-LOGIN-CHECK |
| Phạm vi / quyết định | Người dùng trong chat 12/12/2026: “tại sao tôi thấy tài khoản này không có thông tin hạn mức là sao, đưa ra nguyên nhân chứ không sửa code”. Ảnh demo_customer_1/account đuôi0101 tại CloudFront /customer. |

## 2. Kiểm tra sẵn sàng

Chẩn đoán source được phép. Chưa có response GET /api/v1/limits?accountId=... hoặc SELECT DB hosted của customer trong ảnh; không tự nhận kết luận về dữ liệu thật đã được xác minh. Không dùng tài khoản QA local làm tài khoản Cloud. Không cần quyết định nghiệp vụ mới để giải thích luồng hiện hành.

## 3. Thay đổi và kịch bản

Chỉ bổ sung phiếu chẩn đoán và liên kết tracker. Không sửa code, config, DB, chạy backfill, deploy, push hay merge.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Actual / kết quả |
|---|---|
| `git status --short`; `git rev-parse HEAD`; cùng lệnh qua `git -C digitalbanking-frontend` | SHA như trên; tree dirty có sẵn |
| `rg -n 'Chưa có thông tin' digitalbanking-frontend/src` và đọc V1HomeOverview/limits-read-api | Hai nhãn tương ứng effectivePerTransactionLimit và effectiveRemainingDaily null/undefined; API lỗi render “Chưa tải được hạn mức.” riêng. Reader chỉ nhận 200 và schema hợp lệ. Đạt mức source. |
| Đọc LimitCustomerService/LimitReadRepository | Snapshot theo customer, account scope, status và khoảng hiệu lực; không có row thì min().orElse(null) cho cả hai giá trị. Đạt mức source. |
| Đọc V28/DefaultLimitBackfillJob/JdbcLimitDefaultStore/DefaultLimitProvisioner | V28 tạo policy5M/20M và schema, không INSERT limit_config cho toàn bộ customer cũ. Job explicit opt-in cả app.limit.enabled và app.limit.default-backfill.enabled. Backfill bỏ qua customer đã có lịch sử CUSTOMER, kể cả lịch sử không còn hiệu lực. Đạt mức source. |
| Tìm `demo_customer_1`/`demo_customer_` trong repo bằng rg, kể cả --hidden với loại trừ thư mục build/dependencies/.git/.tmp | Không có match; không xác định được script seed của account hosted. |
| API/browser/DB hosted | Chưa chạy: chưa có phiên/API response/DB của account này trong bằng chứng. |
| Tests/build | Không chạy: không sửa ứng dụng; đây là đọc source, không phải nghiệm thu runtime. |

Một số đường dẫn dò ban đầu không tồn tại (features/dashboard, features/customer, JdbcLimitReadRepository, CUST-DASHBOARD, digitalbanking-cloud/infra, scripts); đã tìm đúng V1HomeOverview, LimitReadRepository và CUST-HOME. Không coi lỗi đường dẫn là lỗi ứng dụng.

## 5. Tài liệu và review

Không đổi feature/design/standard vì hành vi không thay. Tracker chỉ liên kết chẩn đoán; không đóng task cha, không xác nhận UI hoặc integration/merge.

## 6. Kết quả

Theo source, ảnh phù hợp với response thành công nhưng hai effective fields null/missing. Nguyên nhân backend phù hợp nhất là thiếu cấu hình hiệu lực: chưa provision/backfill customer trên DB deploy, hoặc có cấu hình chưa bắt đầu/đã hết hiệu lực/trạng thái không hợp lệ. Chính sách default5M/20M không là fallback tự động trong GET. Không phải bằng chứng hết hạn mức (remaining sẽ là0), không phải bằng chứng không giới hạn. Chưa thể chọn chính xác nguyên nhân dữ liệu hosted nếu không có response và SELECT read-only theo customerId; không khẳng định đã kiểm live. Chỉ đọc, không sửa code.

# GAP-08 / M5 — ghi nhận Security ngày 28/11/2026

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](../../reconciliation/current-state.md) và [danh mục đối chiếu](../../reconciliation/document-register.md).

Thực hiện theo chỉ đạo người phụ trách FE trong chat. Không ghi Security trực tiếp ký duyệt hoặc miễn gate kiểm chứng. Nguồn: common Security, API semantics replay/binding và OpenAPI `/api/v1`, FE management/18 và phiếu M5 run-04.

## Bảo vệ được nối trong FE

- Session HttpOnly DB_SESSION do BE quản lý; CSRF lấy session hiện hành. Không thêm Bearer hoặc lưu token.
- Idempotency-Key chỉ header POST có validate, cùng key/body bất biến xuyên OTP/retry; không đưa vào URL/storage/log. Không cho key mới thay intent unknown.
- Web Lock + cờ localStorage duy nhất giá trị `1` trước mọi submit, không chứa identity/reference/key/payload. Lock/storage lỗi fail closed; cờ giữ qua reload/logout. Kết thúc đối chiếu manual vẫn là khai báo người dùng, không chứng minh settlement.
- Key/body/recipient name/OTP chỉ memory; OTP xóa khỏi input khi gửi, controller dispose abort và bỏ intent. Abort không là BE cancel.
- OTP dựa purpose/expiry/attempt metadata; không triển khai FIDO/PASSCODE hoặc ngưỡng step-up FE. Ngân sách FE user chọn 3 manual retry/15 phút monotonic; tôn trọng Retry-After, không sửa rate-limit server.
- Receipt chỉ từ response có schema/reference; 202/PENDING, timeout, 404 không thành COMPLETED/FAILED. Chỉ binding attempt + terminal BE mới tự gỡ cờ.

## Thay đổi BE có ảnh hưởng cấu hình

Adapter `JdbcFraudEvaluation` nay tôn trọng `app.fraud.enabled=false`; mặc định `true` giữ fraud evaluation. Đây là sửa bootstrap/config consistency, không là cấp quyền tắt fraud ở production. Không thay authority/CSRF/binding/TTL/session hoặc auto-block rule. Test Flyway cập nhật V26 từ GAP-02. Ngoại lệ full-name recipient đã ghi riêng trong GAP-02 disclosure review, không mở rộng sang account/profile/log.

## Điều kiện chưa được coi đạt

Browser submit/OTP/unknown/reload đa tab và review release còn mở theo evidence thực tế. Không đưa credential QA vào repo; QA chỉ loopback/data synthetic. Không lấy mock hoặc unit test để chứng minh cookie/ledger/invariant. Chưa merge main.

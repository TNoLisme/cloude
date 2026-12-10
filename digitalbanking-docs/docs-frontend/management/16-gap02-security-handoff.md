# GAP-02 — Ngoại lệ Security và phạm vi disclosure

Ngày 28/11/2026, người phụ trách FE chọn “Cần hiển thị tên đầy đủ; chốt lại ngoại lệ Security” và “Chốt quota chia sẻ và lỗi như đề xuất”. Đây là chỉ đạo triển khai trong chat; không ghi Security owner đã trực tiếp ký duyệt.

## Ngoại lệ có giới hạn

Security §7.1 hiện chỉ cho chủ sở hữu/staff có quyền xem họ tên. Bổ sung ngoại lệ cho CUSTOMER đã đăng nhập có TRANSFER_CREATE, tra đúng số tài khoản đầy đủ tại POST /api/v1/transfer-recipients/resolve: được nhận tên đầy đủ của người nhận nhằm đối chiếu trước chuyển tiền. Chỉ field recipientName ở endpoint này được hưởng ngoại lệ. Số tài khoản trả về vẫn **** **** last4. Không lan ngoại lệ sang GET accounts, staff profile, history, log/audit hoặc API tìm kiếm.

Không quảng bá “không thể dò tài khoản”: response thành công cho biết tài khoản hợp lệ và tên chủ. Rủi ro này được chấp nhận trong phạm vi xác minh chuyển tiền theo quyết định FE; áp quota chia sẻ theo user/IP và theo dõi số lần bị từ chối. Không trả số dư, contact, lý do khóa hay customerId/accountId. Tài khoản không có/không ACTIVE dùng cùng lỗi nghiệp vụ chung.

## Biện pháp phải triển khai

- Auth/permission và kiểm actor customer trước truy vấn đích; CSRF theo session cookie; POST body không query URL.
- PostgreSQL atomic quota 10/user/phút, 30/IP/phút, configurable; remoteAddr, không tin X-Forwarded-For tùy ý. HMAC key quota tách namespace; không log key/subject.
- 429 + Retry-After; quota unavailable 503 fail closed; no-store cho success/error. Metrics outcome/group không PII.
- Decrypt chỉ tên trong module Customer; DTO tên có toString redacted; không decrypt contact; không ghi request/response PII ở log/audit.
- FE giữ tên trong memory, xóa khi sửa đích/đổi phiên/đóng flow; không persist/query-cache, không raw telemetry.
- Lookup không phát OTP/giữ tiền/tạo transfer; POST transfer kiểm lại và step-up binding giữ nguyên.

Tên đầy đủ giúp đối chiếu nhưng không chứng minh danh tính ngoài hệ thống, không bảo đảm trạng thái tài khoản còn hợp lệ khi submit. Nếu dùng nhiều node, test quota phải chứng minh cùng DB, không lấy limiter process-local hiện có làm bằng chứng.

## Review còn lại

Cần kiểm API/security/FE theo run-02; QA/browser và review owner nguồn theo quy trình vẫn ghi trạng thái thực tế. GAP-08/09 chưa được chốt từ quyết định GAP-02. Các thông số IP/proxy vận hành phải được xác nhận tại topology triển khai trước rollout.

# GAP-02 — bản ghi thay đổi dành cho Security

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](../../reconciliation/current-state.md) và [danh mục đối chiếu](../../reconciliation/document-register.md).

Nguồn quyết định: người phụ trách FE trong chat 28/11/2026, DEC-INT-022. Người dùng chọn hiển thị tên đầy đủ thay vì che tên, và chốt quota chia sẻ/422 chung/429 Retry-After/503 fail closed. Đây không phải tuyên bố Security owner trực tiếp ký duyệt.

## Phạm vi ngoại lệ và code tương ứng

Security §7.1 được bổ sung ngoại lệ tên đầy đủ chỉ cho CUSTOMER có TRANSFER_CREATE dùng POST /api/v1/transfer-recipients/resolve với đúng số tài khoản. Field recipientName không được mask; accountNumberMasked vẫn **** **** last4. Không cấp quyền đọc customer profile hay trả ID/contact/số dư/trạng thái.

Customer-owned RecipientNameQuery/CustomerRecipientNameService giới hạn decrypt fullName. DTO request/response/internal name override toString redacted. SecurityFilterChainConfig yêu cầu ROLE_CUSTOMER và TRANSFER_CREATE; service kiểm lại binding/trạng thái actor. CSRF cookie POST giữ theo filter chung.

Quota PostgreSQL V26 chia sẻ giữa node, user/IP HMAC namespaced, mặc định 10/30 mỗi 60 giây, cấu hình dương, 429 Retry-After và 503 quota outage. IP theo remoteAddr và forward-headers-strategy none; trước triển khai sau proxy phải xác nhận trusted boundary. Counter rejection metric không chứa tên/số tài khoản/user/IP. No-store toàn response.

FE chỉ giữ tên trong component memory; xóa/bỏ response cũ khi sửa số nhận hoặc đóng flow/đổi phiên. Không dùng local/sessionStorage, URL hoặc React Query cache cho tên. Lát này chưa mở POST transfer, step-up/replay/recovery.

## Rủi ro và phần review

Success lookup chủ đích tiết lộ existence và tên của tài khoản ACTIVE; không tuyên bố chống enumeration tuyệt đối. Quota giảm lạm dụng; mức che tên cũ của staff và dữ liệu profile/history/account giữ theo contract riêng. Tài khoản không có/không ACTIVE cùng 422; lỗi kỹ thuật không trả tên hoặc plaintext đầu vào.

API lookup chỉ là snapshot, không giữ tiền và không bảo đảm submit thành công. Chưa có binding token recipient và không thay canonical hash transfer; BE vẫn resolve/check khi POST.

Gate và kết quả thực tế tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-02.md]], handoff policy đầy đủ [[digitalbanking-docs/docs-frontend/management/16-gap02-security-handoff.md]]. Không ghi release/merge/browser đạt khi chưa có evidence.

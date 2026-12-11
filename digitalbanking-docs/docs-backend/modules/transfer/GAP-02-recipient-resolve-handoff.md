# GAP-02 — thay đổi BE cần nắm

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

Ngày 28/11/2026, nguồn quyết định: người phụ trách FE trong chat, DEC-INT-022. Người dùng yêu cầu thực hiện riêng GAP-02; không thay GAP-08/09. Chưa ghi nhận owner BE trực tiếp ký duyệt.

## Đã bổ sung vào source

- POST /api/v1/transfer-recipients/resolve, OpenAPI minor 1.2.0; không đổi POST transfer và các operation cũ.
- RecipientResolveController/Service trong module recipient: CUSTOMER/TRANSFER_CREATE, session/customer ACTIVE và binding tin cậy, validation chính xác 6–20 số, CSRF dùng filter chung; response tên đầy đủ + số che/last4/correlationId.
- RecipientNameQuery và CustomerRecipientNameService: chỉ Customer decrypt fullName cho recipient đang ACTIVE; không decrypt contact hoặc mở rộng CustomerQuery tối thiểu. AccountQuery.resolveDestination giữ nguyên blind-index lookup.
- PostgresRecipientQuota + V26: atomic quota 10/user/phút, 30/IP/phút, 60 giây cố định theo đồng hồ DB; key HMAC namespace; transaction độc lập để vẫn tính lượt tra thất bại; cleanup expired bằng SKIP LOCKED, không xóa tài chính/audit.
- Error RECIPIENT_UNAVAILABLE 422 cho missing/không ACTIVE; quota 429 Retry-After, lỗi quota 503. DB/crypto failure không giả thành “không tìm thấy”.
- Config APP_RECIPIENT_ENABLED, APP_RECIPIENT_RESOLVE_PER_USER_PER_MINUTE, APP_RECIPIENT_RESOLVE_PER_IP_PER_MINUTE; compose chuyển tiếp ba biến, không có secret mới.
- Giữ customer/account module flag: khi provider bị tắt thì recipient beans không được tạo. Chưa đổi auth, role/permission seed, ledger/idempotency/step-up.

## Tài liệu và kiểm chứng

Contract chi tiết [[digitalbanking-docs/docs-frontend/management/15-gap02-be-handoff.md]]. Security exception [[digitalbanking-docs/docs-common/design/GAP-02-recipient-disclosure-review.md]]. Kết quả thực tế và lần thất bại/sửa test ở [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-02.md]].

Test RecipientResolvePostgreSqlIntegrationTest kiểm HTTP thật/security chain, exact fields/PII log/no financial effects, CSRF/staff/invalid, generic errors, quota multi instance và fail closed. RecipientQuotaMigrationTest kiểm upgrade/grants. Tests không thay kiểm browser/manual hoặc mốc merge.

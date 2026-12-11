# Account — tổng quan

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

AccountQuery read/resolve/ownership, AccountBalance lock accounts theo account_id ASC và conditional debit/credit tham gia cùng T2. Credit savepoint hỗ trợ owner phân loại lỗi; không tự transaction riêng giữa debit và credit. AccountTransferEvidence đọc account_transfer_movement cho recovery bên cạnh ledger evidence.

Read self chỉ ownership, staff exact-ID/list theo role+ACCOUNT_READ/CustomerQuery, PII mask. Số tài khoản mã hóa/blind index, không plaintext lookup. Status ACTIVE/LOCKED/CLOSED qua AccountStatusCommand/Admin maker-checker và OTP/idempotency/expected status_version; row lock đồng bộ money, CLOSED terminal và hai balances0. V33 đã có status lifecycle/C2, không còn blocker chờ viết status transition. Public onboarding/mở tài khoản và provenance tiền đầu vào production chưa có.

[Hướng dẫn module hiện hành](../account/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

# Admin/Maker-Checker — thiết kế hiện hành

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Admin lắp ghép role/limit/account status/legal hold proposals và decisions qua provider-owned API. Role và limit dùng expected version, OTP canonical/hash/key/purpose, idempotency riêng; maker!=checker, checker privilege, C2 atomic. Approval read chỉ role phù hợp; staff directory thuộc Identity, Admin+ROLE_MANAGE.

V33 account status ACTIVE↔LOCKED, close hai balances0/CLOSED terminal, status_version chống ABA, chung row lock với money. V30 hold PLACE/RELEASE có proof/expected version và RETENTION_MANAGE; hold active chặn archive. Activation/default-backfill/CCCD/archive có boundary recent-auth riêng, không áp uniform proposal headers cho tất cả.

Admin ops detector đọc PENDING/attempts/stuck và metric/alert; không tự approve/apply provider để “recovery”. Retry thất bại có durable attempts, recovery thực sự chỉ qua checker API chuẩn sau xác định trạng thái/version/proof. Không đổi key khi outcome chưa rõ; không tự sửa bảng approval/provider.

## Thiết kế dùng chung

- [Transaction/provider contracts](../../../docs-common/design/05.%20Modules%20contract.md)
- [T0/T1/T2, rollback và recovery](../../../docs-common/design/02.%20consistency-concurrency.md)
- [C1/C2/C3, hash chain và retention](../../../docs-common/design/01.%20audit-traceability.md)
- [Session/CSRF/proof/PII](../../../docs-common/design/04.%20security.md)
- [Data dictionary, constraints và index](../../../reconciliation/database-inventory.md)
- [Chữ ký interface và consumer thực tế](../../../reconciliation/module-inventory.md)

Thiết kế chi tiết được quản lý tại các nguồn liên kết để tránh sao chép signature/DDL rồi lệch. [README module](README.md) giữ mục lục hồ sơ task; không coi “blocked” trong kế hoạch dev2 cũ là thiếu code ở main.

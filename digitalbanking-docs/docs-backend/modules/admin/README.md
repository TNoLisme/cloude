# Admin/Maker-Checker — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Admin lắp ghép role/limit/account status/legal hold proposals và decisions qua provider-owned API. Role và limit dùng expected version, OTP canonical/hash/key/purpose, idempotency riêng; maker!=checker, checker privilege, C2 atomic. Approval read chỉ role phù hợp; staff directory thuộc Identity, Admin+ROLE_MANAGE.

V33 account status ACTIVE↔LOCKED, close hai balances0/CLOSED terminal, status_version chống ABA, chung row lock với money. V30 hold PLACE/RELEASE có proof/expected version và RETENTION_MANAGE; hold active chặn archive. Activation/default-backfill/CCCD/archive có boundary recent-auth riêng, không áp uniform proposal headers cho tất cả.

Admin ops detector đọc PENDING/attempts/stuck và metric/alert; không tự approve/apply provider để “recovery”. Retry thất bại có durable attempts, recovery thực sự chỉ qua checker API chuẩn sau xác định trạng thái/version/proof. Không đổi key khi outcome chưa rõ; không tự sửa bảng approval/provider.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin)
- [AccountStatusAdminController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/AccountStatusAdminController.java)
- [ApprovalAdminController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/ApprovalAdminController.java)
- [LimitAdminController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/LimitAdminController.java)
- [RetentionAdminController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/RetentionAdminController.java)
- [RoleAdminController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/RoleAdminController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [BE-ADM-01-fraud-audit-integration](BE-ADM-01-fraud-audit-integration.md)
- [BE-ADM-01-verification-report](BE-ADM-01-verification-report.md)
- [BE-ADM-API-01](BE-ADM-API-01.md)
- [BE-ADM-API-02](BE-ADM-API-02.md)
- [BE-ADM-API-03](BE-ADM-API-03.md)
- [BE-ADM-API-04](BE-ADM-API-04.md)
- [BE-ADM-APP-02](BE-ADM-APP-02.md)
- [BE-ADM-APP-03](BE-ADM-APP-03.md)
- [BE-ADM-APP-04](BE-ADM-APP-04.md)
- [BE-ADM-CON-01](BE-ADM-CON-01.md)
- [BE-ADM-CON-02](BE-ADM-CON-02.md)
- [BE-ADM-CON-03](BE-ADM-CON-03.md)
- [BE-ADM-CON-04](BE-ADM-CON-04.md)
- [BE-ADM-DB-01](BE-ADM-DB-01.md)
- [BE-ADM-DB-02](BE-ADM-DB-02.md)
- [BE-ADM-DB-03](BE-ADM-DB-03.md)
- [BE-ADM-DOM-01-APP-01](BE-ADM-DOM-01-APP-01.md)
- [BE-ADM-INT-01](BE-ADM-INT-01.md)
- [BE-ADM-OPS-01](BE-ADM-OPS-01.md)
- [BE-ADM-REL-01](BE-ADM-REL-01.md)
- [BE-ADM-SEC-01](BE-ADM-SEC-01.md)
- [BE-ADM-SEC-02](BE-ADM-SEC-02.md)
- [BE-ADM-TST-01](BE-ADM-TST-01.md)
- [BE-ADM-TST-02](BE-ADM-TST-02.md)
- [BE-ADM-TST-03](BE-ADM-TST-03.md)
- [BE-ADM-TST-04](BE-ADM-TST-04.md)
- [BE-ADM-TST-05](BE-ADM-TST-05.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.

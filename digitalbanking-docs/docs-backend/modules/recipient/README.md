# Recipient resolve — hiện trạng module

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

POST /api/v1/transfer-recipients/resolve, CUSTOMER+TRANSFER_CREATE, source ownership/state và destination nội bộ. Nhận account ID/number theo contract; trả tên người nhận đầy đủ theo ngoại lệ disclosure được ghi nhận, account masked/last4. Không public customer directory và không thêm full-name vào receipt/history theo phép suy rộng.

V26 recipient_lookup_quota DB giữ quota10/user/phút30/IP/phút mặc định, khác HTTP process-local bucket. Generic RECIPIENT_UNAVAILABLE chống phân biệt missing/inactive; không tạo transfer/idempotency/OTP/ledger. Dùng AccountQuery và RecipientNameQuery, không `.api` provider riêng tại mốc này.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient)
- [RecipientResolveController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/adapter/in/RecipientResolveController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V39](../../../reconciliation/database-inventory.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-01.md) ghi lệnh/kết quả thực chạy.

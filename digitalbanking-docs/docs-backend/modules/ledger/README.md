# Ledger — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

LedgerPosting.postDoubleEntry và findEvidence là public API hiện hành. Posting MANDATORY/JOIN cùng T2, hai dòng DEBIT/CREDIT liên kết transfer/account/amount/currency và sequence, kiểm pair read-back trước success. Không update/delete ledger, không standalone transaction để “đảm bảo ghi sổ” khi tiền rollback.

Schema canonical V14 và các evidence/projection sau đó; SQL ledger-candidate ngoài Flyway path chỉ lịch sử. Recovery đọc ledger cùng account movement/limit/audit/idempotency, không coi một cặp ledger là đủ chứng minh mọi invariant. Không API sửa ledger hoặc reconciliation tự bù tiền.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/ledger)
- [LedgerPosting](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/ledger/api/LedgerPosting.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.

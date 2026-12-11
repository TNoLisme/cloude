# Ledger — tổng quan

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

LedgerPosting.postDoubleEntry và findEvidence là public API hiện hành. Posting MANDATORY/JOIN cùng T2, hai dòng DEBIT/CREDIT liên kết transfer/account/amount/currency và sequence, kiểm pair read-back trước success. Không update/delete ledger, không standalone transaction để “đảm bảo ghi sổ” khi tiền rollback.

Schema canonical V14 và các evidence/projection sau đó; SQL ledger-candidate ngoài Flyway path chỉ lịch sử. Recovery đọc ledger cùng account movement/limit/audit/idempotency, không coi một cặp ledger là đủ chứng minh mọi invariant. Không API sửa ledger hoặc reconciliation tự bù tiền.

[Hướng dẫn module hiện hành](../ledger/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

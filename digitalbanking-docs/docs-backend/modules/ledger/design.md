# Ledger — thiết kế hiện hành

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

LedgerPosting.postDoubleEntry và findEvidence là public API hiện hành. Posting MANDATORY/JOIN cùng T2, hai dòng DEBIT/CREDIT liên kết transfer/account/amount/currency và sequence, kiểm pair read-back trước success. Không update/delete ledger, không standalone transaction để “đảm bảo ghi sổ” khi tiền rollback.

Schema canonical V14 và các evidence/projection sau đó; SQL ledger-candidate ngoài Flyway path chỉ lịch sử. Recovery đọc ledger cùng account movement/limit/audit/idempotency, không coi một cặp ledger là đủ chứng minh mọi invariant. Không API sửa ledger hoặc reconciliation tự bù tiền.

## Thiết kế dùng chung

- [Transaction/provider contracts](../../../docs-common/design/05.%20Modules%20contract.md)
- [T0/T1/T2, rollback và recovery](../../../docs-common/design/02.%20consistency-concurrency.md)
- [C1/C2/C3, hash chain và retention](../../../docs-common/design/01.%20audit-traceability.md)
- [Session/CSRF/proof/PII](../../../docs-common/design/04.%20security.md)
- [Data dictionary, constraints và index](../../../reconciliation/database-inventory.md)
- [Chữ ký interface và consumer thực tế](../../../reconciliation/module-inventory.md)

Thiết kế chi tiết được quản lý tại các nguồn liên kết để tránh sao chép signature/DDL rồi lệch. [README module](README.md) giữ mục lục hồ sơ task; không coi “blocked” trong kế hoạch dev2 cũ là thiếu code ở main.

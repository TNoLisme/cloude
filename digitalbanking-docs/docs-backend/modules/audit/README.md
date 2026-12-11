# Audit/Retention — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

AuditModuleApi recordInTransaction MANDATORY cho C1/C2, recordStandalone REQUIRES_NEW chỉ C3 với fallback quan sát được. Provider thật đã ghép, REST query/detail/CSV/JSONL export đã có. Canonical JCS UTCmicro/ID-Money string; hash SHA256(canonical+"|"+prev), advisory chain lock READ COMMITTED, append-only trigger/grant. Flush nghiệp vụ trước audit, không business SQL/network sau chain lock.

V30 retention_policy/legal_hold/audit_archive_checkpoint; minimum5years, copy audit archive sau4years, purge=false. Hold place/release maker-checker/C2, bất kỳ ACTIVE hold chặn toàn archive. Storage opt-in private real directory + AES256GCM/HMAC keys độc lập, verify trước checkpoint; DB gốc không xóa. Không automatic S3/KMS hoặc transaction archive/purge. TransferAuditEvidence đọc phục vụ recovery, trace advisory không thay chain.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit)
- [AccessDeniedAudit](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AccessDeniedAudit.java)
- [AuditAction](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditAction.java)
- [AuditActorType](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditActorType.java)
- [AuditClass](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditClass.java)
- [AuditEvent](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditEvent.java)
- [AuditModuleApi](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditModuleApi.java)
- [AuditOutcome](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditOutcome.java)
- [AuditRecordRef](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditRecordRef.java)
- [RetentionHoldCommand](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/RetentionHoldCommand.java)
- [TransferAuditEvidence](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/TransferAuditEvidence.java)
- [AuditController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java)
- [RetentionController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/RetentionController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [BE-AUD-01-audit-writer](BE-AUD-01-audit-writer.md)
- [BE-AUD-01-verification-report](BE-AUD-01-verification-report.md)
- [BE-AUD-02-query-export-verification](BE-AUD-02-query-export-verification.md)
- [BE-AUD-02-verification-report](BE-AUD-02-verification-report.md)
- [BE-AUD-03-retention-legal-hold](BE-AUD-03-retention-legal-hold.md)
- [BE-AUD-03-verification-report](BE-AUD-03-verification-report.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.

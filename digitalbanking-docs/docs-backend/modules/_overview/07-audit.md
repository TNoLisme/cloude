# Audit/Retention — tổng quan

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

AuditModuleApi recordInTransaction MANDATORY cho C1/C2, recordStandalone REQUIRES_NEW chỉ C3 với fallback quan sát được. Provider thật đã ghép, REST query/detail/CSV/JSONL export đã có. Canonical JCS UTCmicro/ID-Money string; hash SHA256(canonical+"|"+prev), advisory chain lock READ COMMITTED, append-only trigger/grant. Flush nghiệp vụ trước audit, không business SQL/network sau chain lock.

V30 retention_policy/legal_hold/audit_archive_checkpoint; minimum5years, copy audit archive sau4years, purge=false. Hold place/release maker-checker/C2, bất kỳ ACTIVE hold chặn toàn archive. Storage opt-in private real directory + AES256GCM/HMAC keys độc lập, verify trước checkpoint; DB gốc không xóa. Không automatic S3/KMS hoặc transaction archive/purge. TransferAuditEvidence đọc phục vụ recovery, trace advisory không thay chain.

[Hướng dẫn module hiện hành](../audit/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

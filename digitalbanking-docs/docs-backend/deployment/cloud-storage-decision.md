# Storage theo baseline

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

SPA dist được CD sync lên S3 và CloudFront invalidation; bucket policy/OAC/versioning/lifecycle thực tế không được repo provision. ECR chứa Docker artifacts; tag sha và latest không thay bằng chứng retention/immutability cấu hình registry.

Local PostgreSQL dùng named volume postgres-data; cloud README ghi RDS. Database backup/PITR/retention cần cấu hình/evidence môi trường. Không xem container filesystem là backup bền.

Audit archive copy dùng EncryptedFileArchiveStorage trên private directory ngoài DB, opt-in; manifest ký HMAC và file AES256GCM, verify trước checkpoint/audit, hold ACTIVE chặn, DB gốc giữ nguyên. Không có S3 upload/KMS/WORM adapter trong code. Cần mount/key references/quyền/storage durability nếu bật trên host. [Audit design](../../docs-common/design/01.%20audit-traceability.md), [backup](cloud-backup-restore.md).

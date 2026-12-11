# Release và rollback theo bản chốt

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Release cần commit/artifact, checks, DB migrations/grants/key compatibility, backup/restore/smoke và mốc xác nhận. Docs alignment không tự cấp phép deploy/merge/push. CD hiện chạy độc lập CI khi push main/audit-E2E, nên không push chỉ để xuất bản docs mà không xét trigger triển khai.

Publish: FE static sync/invalidate; BE ECR sha và latest; EC2 optional SSH pull latest/retag/compose backend. Không có workflow health gate/automatic rollback; ghi step nào thực sự chạy, image digest/config/date và hậu kiểm API/DB/browser.

Rollback app: chọn artifact trước đã kiểm, xét schema tương thích và cấu hình host; không pull latest lại rồi gọi rollback. DB migrations forward-only, không sửa Flyway history hoặc truncate financial/audit tables. Restore DB vào bản cô lập để xác minh trước cutover theo vận hành, không tự overwrite.

Giữ log đã redact/evidence/cleanup đúng tài nguyên sở hữu. [Runbook](cloud-runbook.md), [verification](cloud-verification.md), [evidence](cloud-evidence.md).

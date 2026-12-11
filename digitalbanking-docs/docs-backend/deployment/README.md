# Triển khai và vận hành — mục lục

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Backend đã ghép provider thật trên main; các trang cloud dưới đây mô tả workflow/source và giới hạn kiểm chứng, không giữ phương án chưa chọn làm topology hiện hành.

- [Runbook chính](../../docs-common/12.%20Cloud%20Deployment%20%26%20Runbook.md).
- [Cấu hình](configuration.md), [inventory property](../../reconciliation/configuration-inventory.md).
- [Cloud topology/plan](cloud-deployment-plan.md), [service selection](cloud-service-selection.md).
- [CI/CD/artifact](cloud-cicd-artifact.md), [release/rollback](cloud-release.md).
- [Network/TLS](cloud-network-dns-tls.md), [database](cloud-database-decision.md), [secrets](cloud-secrets-identity.md), [storage](cloud-storage-decision.md), [compute](cloud-compute-decision.md).
- [Observability](cloud-observability.md), [backup/restore](cloud-backup-restore.md), [verification](cloud-verification.md), [evidence](cloud-evidence.md).
- [Readiness](common-readiness.md), [QA local](qa-backend-local.md).

cloud-provider-comparison, cloud-cost-estimate và cloud-vps-execution-plan là nghiên cứu/kế hoạch lịch sử. Không lấy giá/ứng viên/hạ tầng TBD trong đó làm cấu hình AWS hiện tại. Không có IaC đủ tái tạo toàn cloud hoặc bridge source trong repo. Lượt này không phát sinh chi phí, deploy hoặc remote write.

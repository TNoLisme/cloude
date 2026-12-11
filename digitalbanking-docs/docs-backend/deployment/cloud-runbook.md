# Cloud runbook — điểm vào

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Runbook chính được đồng bộ tại [12. Cloud Deployment & Runbook](../../docs-common/12.%20Cloud%20Deployment%20%26%20Runbook.md), gồm build/local smoke, profile/secrets, CD/SSH, smoke sau deploy, restart/rollback/restore và sự cố tiền/audit/OTP/advisory.

Workflow hiện tại deploy ECR→EC2 qua SSH strict known hosts, remote pull latest và compose backend. Không dùng hướng dẫn App Runner/SSM hoặc VPS self-host PostgreSQL cũ như trạng thái thực tế. Repo không có cloud Compose/bridge/IaC đầy đủ; lấy cấu hình host có kiểm chứng, không tự dựng từ local sample.

Mọi thao tác ghi/cloud cần scope môi trường cụ thể, artifact, backup và release checks. Tài liệu này không chạy các lệnh đó; không có remote/cloud write trong lượt12/12. [Configuration](configuration.md), [release](cloud-release.md), [backup](cloud-backup-restore.md).

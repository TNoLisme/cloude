# Cloud — thành phần được bản chốt sử dụng

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

| Chức năng | Workflow/ghi nhận hiện hành | Nguồn và giới hạn |
|---|---|---|
| Static frontend | S3 + CloudFront | cd.yml sync/invalidation; không có distribution IaC |
| Registry | ECR | Login/build/push sha-7char và latest |
| Backend compute | EC2 SSH + Docker Compose backend | Key opt-in; host/env/known_hosts cấu hình ngoài repo |
| Database | RDS PostgreSQL16 private ghi trong README | Source chỉ JDBC/DB env; không có RDS provisioning/PITR settings |
| SMS | sns-bridge container trên EC2 ghi trong README | Backend HttpSmsGateway; bridge code/deploy manifest chưa ở repo |
| Telemetry | Actuator/Micrometer/safe JSON; CloudWatch artifacts | Không có stack Grafana/Prometheus được deploy bởi workflow |
| Secrets | GitHub Actions secrets và runtime environment | Không có Secrets Manager/SSM fetch trong app/workflow |
| Audit archive | Encrypted private filesystem khi opt-in | Không S3 archive adapter/KMS runtime |

Các lựa chọn App Runner/VPS tự quản/managed DB khác trong hồ sơ cũ không phải thành phần đã triển khai của baseline. Giá và tình trạng live không được suy từ bảng lựa chọn. [Current-state](../../reconciliation/current-state.md).

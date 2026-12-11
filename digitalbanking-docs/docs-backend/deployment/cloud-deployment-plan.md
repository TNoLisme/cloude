# Cloud — topology và kế hoạch vận hành hiện hành

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Đích được workflow hiện thực là AWS: frontend S3/CloudFront, backend ECR/EC2 qua SSH. README ghi nhận RDS16 private và sns-bridge cùng EC2. Không còn quyết định “chờ chọn VPS hay AWS” trong mô tả bản chốt; tài liệu so sánh cũ là lịch sử.

1. Chốt commit/artifact, chạy gate phù hợp; CD hiện không chờ CI trong DAG.
2. Chuẩn bị host Compose/env, DB/grants/migration/key references và backup. Repo không có IaC/bridge source để tự provision toàn bộ.
3. Workflow build SPA mock tắt, sync S3/invalidate CloudFront; build/push ECR sha tag và latest.
4. SSH deploy khi key có giá trị; remote pull latest/retag/compose backend. Ghi digest thực tế, health/migration/smoke/critical money invariants.
5. Bật optional FIDO/SMS/recovery/advisory/archive theo cấu hình, kiểm ca success/error; không suy enabled chỉ từ code tồn tại.
6. Giữ release/backup/restore/evidence và phương án rollback tương thích schema; không sửa Flyway history.

Không có cấu hình source đầy đủ cho DNS/certificate/ingress/CloudFront API behavior/RDS parameters/PITR/bridge. Các mục này cần evidence môi trường nếu nghiệm thu cloud. Không biến thiếu artifact thành khẳng định provider chưa viết hoặc tự tạo cấu hình giả. [Runbook](cloud-runbook.md), [verification](cloud-verification.md).

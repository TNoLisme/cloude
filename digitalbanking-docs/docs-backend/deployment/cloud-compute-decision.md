# Cloud compute theo workflow

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

EC2 là đích SSH deployment hiện có trong cd.yml, backend Docker image từ ECR. Step chỉ chạy khi EC2_SSH_PRIVATE_KEY khác rỗng; validate EC2_HOST/USER/SSH_KNOWN_HOSTS/DEPLOY_PATH, StrictHostKeyChecking=yes. Repo không dùng App Runner/SSM deploy hoặc provision EC2.

Remote đăng nhập ECR qua AWS CLI credential sẵn có, pull latest, tag digitalbanking-backend:0.1.0-SNAPSHOT rồi docker compose up -d --no-deps --no-build backend. Phiên bản Compose/env trên host nằm ngoài source deployment đầy đủ; không tự coi compose local là manifest EC2 đã được kiểm. Dockerfile Java21 build/JRE alpine, user banking non-root, expose8080; host publish/ingress thực tế cần evidence.

Không có instance type/ASG/multi-AZ/resource limits được code chốt để tự điền. Ghi actual instance/config/date khi nghiệm thu, không coi CloudWatch chart cũ là live capacity guarantee. [CI/CD](cloud-cicd-artifact.md), [runbook](cloud-runbook.md).

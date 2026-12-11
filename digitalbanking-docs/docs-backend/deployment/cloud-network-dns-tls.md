# Network, DNS và TLS — boundary hiện hành

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Workflow static S3/CloudFront + backend EC2, README ghi RDS private. Source không có distribution behavior/API origin/ALB/DNS zone/certificate/SG IaC hoàn chỉnh. Không tự điền domain/ports exposed/certificate ARN hoặc khẳng định TLS từng hop từ sơ đồ logic.

Local Compose bind backend127.0.0.1:18080→8080, Postgres127.0.0.1:15432→5432; network banking-net. QA SMS mailbox loopback18081 mặc định. Không publish DB hoặc copy local port policy thành cloud SG.

Backend forward-headers-strategy=none, không tin X-Forwarded-*; IP quota HTTP là socket peer. CORS explicit origins, không wildcard, credentials enabled; demo Secure cookie. HSTS chỉ actual HTTPS, không suy header từ TLS termination ngoài app. Ingress thực tế phải chứng minh redirect/cookie Secure/CSRF/origin/header stripping/no direct backend access theo boundary đã chọn. Task docs không thay boundary để hợp thức hóa cấu hình chưa biết.

Ghi DNS/TLS/SG/network chứng cứ thực tế cùng release/date khi kiểm cloud; không dùng HTTPS local làm bằng chứng cloud. [Security](../../docs-common/design/04.%20security.md), [verification](cloud-verification.md).

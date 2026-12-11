# Secret và identity hạ tầng theo source

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Ứng dụng nhận DB password, PII AES key/HMAC key, advisory API key, SMS endpoint và FIDO config qua environment/property. Key PII AES/HMAC sample chỉ local; demo cần giá trị riêng. Archive dùng encryption/signing key256bit khác nhau và key IDs riêng, không fallback từ PII.

Workflow AWS credential qua GitHub secrets AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY, vars region/repository/bucket/distribution. SSH secrets EC2_HOST/USER/SSH_PRIVATE_KEY/SSH_KNOWN_HOSTS và var deploy path. Remote AWS CLI phải có identity cho ECR; source không định nghĩa instance profile/policy đủ để tự khẳng định least-privilege thực tế.

Không có code fetch Secrets Manager/SSM/OIDC, automatic key rotation hoặc KMS archive adapter. Có previous-keys property hỗ trợ đọc key cũ ở PII service, nhưng không tự là quy trình rotation toàn môi trường. Khi rotation cần giữ decryptability/evidence/test theo owner; không xóa key cũ khi DB/backup còn cần. Secret value/token/OTP/raw env không vào repo/log/screenshots. [Configuration inventory](../../reconciliation/configuration-inventory.md).

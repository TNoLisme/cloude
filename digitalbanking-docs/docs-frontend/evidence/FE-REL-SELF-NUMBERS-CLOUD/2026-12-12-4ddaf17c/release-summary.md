# Main/cloud release — 12/12/2026

- PR: https://github.com/TNoLisme/cloude/pull/28
- Main release commit: d43fa690560e1932f3265e7655664dac8587fdd9.
- Pre-merge CI #32: https://github.com/TNoLisme/cloude/actions/runs/48977902717 — success FE/BE/Docker; FE464pass/2opt-in skip. Full BE Gradle check18m38s success; không suy số test khi log không có tổng.
- CD #21: https://github.com/TNoLisme/cloude/actions/runs/48979953138 — success.
- FE S3 sync/CloudFront invalidation success. Probe /login200 và root asset /assets/index-HP_T-mLi.js200, khớp log CD. Public API capabilities200 và session401 AUTH_SESSION_EXPIRED khi anonymous; không có login hoặc hosted business acceptance mới.
- ECR tag: sha-d43fa69 (latest cùng digest).
- ECR digest: sha256:a946e5ffe362cf5413570a4da75bc3596152143b7b61f29c9a6b743d81bf22ac.
- Deploy EC2 over SSH: skipped; thiếu EC2_HOST/EC2_USER/EC2_SSH_PRIVATE_KEY/EC2_SSH_KNOWN_HOSTS và EC2_DEPLOY_PATH. Không thêm secrets/config hoặc tự deploy EC2 ngoài workflow.
- Quản trị EC2 nhận image tag/digest này để triển khai theo runbook hiện hành và xác minh runtime/health/GET self mới. Pipeline này chưa xác nhận backend EC2 đang chạy image mới; UI mới tương thích API cũ bằng fallback masked.
- Post-merge CI #33: https://github.com/TNoLisme/cloude/actions/runs/48979953148 — completed/success cả changes/frontend/backend. FE65files/464tests pass,2opt-in skip; build7.52s. Backend full Gradle check19m16s success; Docker build success (Gradle40s/30s), image export đạt. Không suy tổng số BE tests từ log không có tổng.

Phạm vi: các sửa UI và self phone/accountNumber, OpenAPI1.10.0, không migration mới. Không coi release CI/CD là human/BE/BA/Security/FE-TEST-03 nghiệm thu. Receipt sau merge bổ sung local, chưa commit/push để tránh phát sinh CD chỉ cho evidence.

# CI/CD và artifact theo workflow

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

CI: PR main/audit-E2E/codex/fe-be-v1-integration; push thêm yuiyL với paths backend/frontend/openapi/workflows. Java21 clean check + root-context Docker build; frontend frozen install/check. Docs prose ngoài path filter không tự trigger CI.

CD: push main/audit-E2E hoặc dispatch FE/BE flags; không needs/check gate tới CI. FE VITE_API_BASE_URL=/api/v1, VITE_ENABLE_MOCKS=false, pnpm build rồi aws s3 sync dist --delete/invalidate CloudFront. Variables S3_BUCKET_NAME, CLOUDFRONT_DISTRIBUTION_ID, AWS_REGION. Không tự đăng ảnh build thành bằng chứng browser đã chạy API thật.

BE image build root context, ECR_REPOSITORY, tag sha-7char và latest; remote SSH chỉ khi EC2_SSH_PRIVATE_KEY có. Remote hiện pull latest chứ không sha/digest tag, retag local image name và compose backend. Workflow không auto backup DB/health smoke/rollback. Ghi SHA/digest thật và deployment result; publication thành công không đồng nghĩa EC2 step đã chạy.

AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY là GitHub secrets hiện có trong workflow; không mô tả OIDC/SSM/Secrets Manager đã được sử dụng. SSH strict known hosts, tmp key xóa bằng trap. Không đưa credential vào evidence. [Runbook](cloud-runbook.md), [release](cloud-release.md).

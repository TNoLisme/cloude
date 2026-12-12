# Cloud CI/CD và Artifact Decision

> **Mã:** BE-CLOUD-09  
> **Ngày:** 22/11/2026  
> **Trạng thái:** Proposed
> **Applies to:** Option B — AWS Managed Core
> **Source decision:** `digitalbanking-docs/docs-common/12. Cloud Deployment & Runbook.md`

## 1. Pipeline

```text
Pull request
  -> OpenAPI validation
  -> Backend tests
  -> Frontend lint/typecheck/unit/build
  -> Docker build
  -> Secret/dependency/image scan
  -> Review/approval

Push main/audit-E2E hoặc workflow_dispatch (CD độc lập CI)
  -> Frontend pnpm build, mock=false, /api/v1 -> S3 sync -> CloudFront invalidation
  -> Backend Docker build -> ECR sha-<7chars> và latest
  -> SSH EC2 nếu có EC2_SSH_PRIVATE_KEY; strict known-hosts
  -> Remote pull latest, retag local image, compose up --no-deps --no-build backend
  -> Flyway khi app startup
  -> Health/smoke/backup/rollback và evidence chưa là step tự động trong workflow
```

## 2. Candidates

| Option | Decision |
|---|---|
| GitHub Actions | Hiện có; AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY từ GitHub secrets. OIDC là lựa chọn cải tiến chưa được workflow hiện thực |
| GitLab CI | Thay thế nếu repository chuyển GitLab |
| Cloud Build/CodeBuild | Không cần thêm CI provider; AWS CodeBuild chỉ cân nhắc nếu native AWS runner là requirement |
| Jenkins | Không chọn; cần CI server riêng |

### Registry decision

Chọn **Amazon ECR** thay GHCR cho AWS core:

- EC2 pull image bằng Instance Profile.
- Không lưu registry password/token dài hạn trên VM.
- Private repository, digest và image scan nằm trong AWS evidence.
- ECR tích hợp IAM/Security Group/VPC endpoint path.

GHCR là fallback nếu cần provider portability hoặc AWS ECR access gây blocker.

## 3. Artifact rules

- Pipeline xuất bản cả commit SHA tag và `latest`; remote deploy hiện pull `latest`, không phải digest-pinned.
- Ghi digest thực tế sau triển khai để truy vết; chuyển sang immutable digest cần thay workflow riêng, không tự nhận đã có.
- JAR/image checksum ghi evidence.
- Build reproducible từ commit đã review.
- Runtime config ngoài image.

## 3.1. Frontend deployment contract

- Use package manager and build script from actual Frontend repository; do not assume `pnpm` or another toolchain from stale stack text.
- Publish `dist/` or actual build output to versioned release directory.
- CD hiện sync SPA lên S3 và invalidate CloudFront. Nginx release-directory/symlink bên dưới là phương án VPS/local, không phải FE deployment hiện hành.
- SPA fallback uses `try_files $uri $uri/ /index.html` or equivalent tested rule.
- HTML must not receive long immutable cache; hashed static assets may receive immutable cache headers.
- `/api/v1/**` is proxied to Backend, not served by SPA fallback.
- FE rollback switches Nginx symlink/path to previous verified release.
- Verify asset loading, direct route, reload, API proxy, cookie flags and console errors.

## 4. Required checks

### Existing checks

- Frontend `pnpm check` from `digitalbanking-frontend/`.
- Backend `./gradlew clean check`.
- OpenAPI validation.

### Cloud pipeline still required

- Docker build.
- Secret scan.
- Dependency/image scan.
- Push immutable image to ECR.
- Deploy qua SSH với EC2_SSH_PRIVATE_KEY/KNOWN_HOSTS khi được cấu hình; OIDC/SSM chưa hiện thực.
- Migration clean install through current `V40`.
- Artifact smoke.

## 5. Deployment authentication

- GitHub Actions hiện dùng AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY qua GitHub secrets; region/repository/bucket/distribution qua vars.
- OIDC trust policy là phương án chưa hiện thực; không ghi nó như current authentication.
- EC2 Instance Profile pull ECR image và read required AWS resources theo least privilege.
- Bước EC2 deploy hiện dùng SSH strict known-hosts. SSM có thể là kênh quản trị ngoài repo, nhưng workflow không deploy qua SSM; network access phải theo cấu hình thực tế.
- CI không echo secret.


## 6. Rollback

Rollback application bằng digest trước đó đã verified. Không sửa migration đã chạy. Schema incompatible thì forward migration hoặc restore procedure đã duyệt.

## 7. Evidence

Ghi workflow URL/run ID, commit SHA, image digest, tool versions, test summary, scan summary, deploy timestamp và health/smoke output.

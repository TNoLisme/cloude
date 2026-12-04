# VP-21 · Hợp đồng runtime và correlation header

Baseline `audit-E2E@c741a88`, worktree sạch khi VP-20 kết thúc. Ngày 04/12/2026, múi giờ Asia/Ho_Chi_Minh. Áp dụng AGENTS, VP-21, API §§2.7/3.6/4.3/8.5/8.6, OpenAPI v1, Common, báo cáo nhóm 00/02 và vòng đời FE. Phạm vi E2E-REL-01, E2E-CUST-03 và CT-API-* liên quan. Giữ ngữ nghĩa 404 theo API §3.6/4.3 và rule replay theo DEC-TRF-004.

## Đối chiếu và xử lý

| Lớp | Baseline QA | Xử lý và xác nhận |
|---|---|---|
| Công bố OpenAPI | Springdoc công bố `v0`, 29/31 operationId khác và 31/31 tập khai báo response khác YAML. Hai tên placeholder `approvalId` khác `id`; 31/31 method và route shape thực có mặt. | JAR đóng gói trực tiếp YAML v1.2.0. `/v3/api-docs` trả JSON tương đương toàn tài liệu, `/v3/api-docs.yaml` giữ nguyên bytes. Swagger UI dùng bản đó và server cùng origin `/api/v1`. Springdoc ở `/v3/runtime-api-docs` chỉ dùng để chẩn đoán local, vẫn liệt kê đủ 31 route. Diff liệt kê cả tên placeholder, operationId và status inference của tài liệu chẩn đoán. Profile demo vẫn tắt công bố Swagger. |
| GET Limit | Account ngoài sở hữu trả 403; account không tồn tại trả 404 `ACCOUNT_NOT_FOUND` còn thiếu tại API §8.5.1 và OpenAPI. | Hành vi giữ theo §3.6, catalog tài khoản §4.3 và scope self. Bổ sung 403/404 semantics và Problem reference vào 07/YAML, sinh lại types v1. |
| Correlation | MVC 400/403/404 có hai giá trị giống nhau vì filter set header rồi Spring nối thêm header từ `ResponseEntity`. Filter Security ghi trực tiếp đã chỉ có một. | Filter tiếp tục là nguồn header trên request đã bind. MVC ngừng thêm giá trị trùng. Sau sửa, 11 ca HTTP có một header, đúng status/code, log cùng request ID và trace; các Problem body đúng schema bắt buộc và không chứa stack/SQL/secret. |
| Retry/replay | Header trace của transfer replay là trace request hiện tại; body giữ bytes và trace đầu tiên. | Ca 201 replay vẫn giữ bytes gốc, hai trace khác nhau và `Idempotent-Replayed: true`. OTP resend 429 dùng `Retry-After` và mã OTP cũ vẫn verify được. |
| Audit export | DEC-INT-025 và API §8.6.3 công bố CSV/JSONL, attachment và hash trong C2 như VP-19. | Auditor tải CSV qua QA 200 với MIME/attachment/correlation đúng khai báo. Không có header `X-Audit-*` trong wire v1. Quyết định manifest độc lập theo OI-AUD-12 thuộc [VP-23](<../../../vu phuong/tasks/VP-23.md>). |

[HTTP trước](before.json) · [HTTP sau](after.json) · [Cách chạy](<../../../vu phuong/qa/vp21/README.md>).

## Cổng kiểm thử

- **BE 54/54**, Java 21, Gradle offline, PostgreSQL Testcontainers. Gồm HTTP error pipeline với assertion số lượng header, Observability, Context, Identity/Admin OpenAPI contract, Limit read và Packaged Application Readiness. [JUnit](backend-junit-summary.json).
- **FE 272/272**, Node 22.14.0. Lint, TypeScript, OpenAPI v1/v2 generation check, Prettier và build đạt. Build cảnh báo annotation của Zod và chunk lớn 500 kB. [Vitest](frontend-test-summary.json).
- Docker BuildKit build từ gốc repo và Compose config đạt. QA lượt cuối dùng JAR trích từ image vừa build. [Image ID](docker-image-id.txt).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*PostgreSqlErrorPipelineIntegrationTest' --tests '*ObservabilityIntegrationTest' \
  --tests '*ContextServletTest' --tests '*IdentityOpenApiContractTest' --tests '*AdminOpenApiContractTest' \
  --tests '*TransferLimitPostgreSqlIntegrationTest.readUsesRealSessionOwnershipAndDoesNotCreateUsage' \
  --tests '*PackagedApplicationReadinessIntegrationTest'
docker buildx build --check -f digitalbanking-backend/Dockerfile .
docker buildx build --load -t banking-audit-vp21:c741a88 -f digitalbanking-backend/Dockerfile .
./node_modules/.bin/eslint . --max-warnings=0
./node_modules/.bin/tsc -b
node scripts/check-api.mjs
./node_modules/.bin/prettier --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=/tmp/vp21-fe.json
./node_modules/.bin/vite build
```

# Digital Banking backend

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../digitalbanking-docs/reconciliation/README.md).

Java21/Spring Boot4.1.3 modular monolith, PostgreSQL16, Gradle8.14.3. Source build là `build.gradle.kts`/version catalog; canonical Flyway V1–V40/schema banking37tables/5views, Hibernate validate. HTTP Jackson2 compatibility giữ strict JSON/Money/Instant/JCS; Springdoc3.1.1/BC1.87.

## Chạy và kiểm tra local

Từ thư mục backend, Java21/Docker khả dụng:

```bash
bash ./gradlew --no-daemon --max-workers=1 clean check --console=plain
docker compose config --quiet
docker compose up --build -d
curl --fail http://127.0.0.1:18080/actuator/health
```

Compose có backend/postgres, bind loopback18080/15432 mặc định, volume postgres-data. Local sample secrets chỉ môi trường cô lập; demo cần profile/origins/DB/crypto thực. Docker build context là root repo. Không down -v/prune để xử lý lỗi schema. perfTest chạy riêng, tag performance bị loại khỏi test mặc định.

<a id="common-configuration-and-time"></a>
<a id="crypto-canonicalization-and-masking"></a>
<a id="http-security-and-identity-integration"></a>
<a id="request-context-and-propagation"></a>

## Runtime và giới hạn

Provider Identity/Customer/Account/Limit/Ledger/Audit/Fraud/Notification/Admin/Transfer đã ghép, Recipient resolve có provider thật. Transfercandidate vẫn là runtime được bootstrap import tường minh. Không còn blocker session adapter/Customer skeleton hoặc ledger/audit chưa mở public port như tài liệu cũ.

Password đúng luôn OTP202; session sau proof, DB_SESSION+CSRF hoặc bearer opaque. Legacy passcode không positive flow; native PIN dùng WebAuthn assertion alias. Tiền T1 intent/T2 atomic money+ledger+limit+audit+outbox, idempotency/primary recovery/fence. Default limit5M/20M; step-up độc lập>=10M hoặc projectedDaily>20M. Fraud seed DB large-value50M/high-frequency>5/600s; advisory tùy chọn Rule+SystemOne không quyết định tiền.

FIDO/SMS/worker/recovery/advisory/SystemOne/archive cần config riêng, mặc định phần lớn tắt. Compose mới forward budget/timeout, chưa forward enable/URL/key/model; cần environment override để bật trong container. Không tự có SNS bridge/Nginx/cloud manifest trong local. Không ML training/Ollama/Qwen trong runtime; no full KYC/account opening flow production.

## Tài liệu

- [Hiện trạng](../digitalbanking-docs/reconciliation/current-state.md), [backend index](../digitalbanking-docs/docs-backend/README.md).
- [Contracts API](../digitalbanking-docs/docs-common/07.%20API%20contracts.md), [OpenAPI](../digitalbanking-docs/openapi/digital-banking-v1.yaml), [module APIs](../digitalbanking-docs/reconciliation/module-inventory.md).
- [Configuration](../digitalbanking-docs/docs-backend/deployment/configuration.md), [data dictionary](../digitalbanking-docs/reconciliation/database-inventory.md).
- [Runbook](../digitalbanking-docs/docs-common/12.%20Cloud%20Deployment%20%26%20Runbook.md), [test plan](../digitalbanking-docs/docs-common/09.%20Test%20plan.md), [kiểm tra docs lần này](../digitalbanking-docs/reconciliation/evidence/run-02.md).

CI clean check/Docker build; CD AWS S3/CloudFront+ECR và optional SSH EC2, không tự chờ CI/health gate. Báo cáo test/dependency/readiness cũ giữ ngày/commit của lần đó, không suy full suite/cloud pass tại mọi revision mới.

## Cập nhật remote main v4

Default assessment4500ms/provider4s; Compose local forward hai biến budget/timeout, các biến enable/URL/key/model/scenario vẫn cần override tường minh. Scenario policy bật qua app.transfer.advisory.scenarios.enabled (defaultfalse), minimum-amount1000000/minimum-jump500000/burst-sum3000000 ở @Value; không phải classifier threshold (dual config DB0.700/0.900 seed). QA overlay compose.advisory-scenarios.qa.yaml và bộ scripts PowerShell cấp credential/demo/history theo môi trường Windows đã có; không gọi chúng là deploy được kiểm lại trên macOS trong lượt docs. Không tự chạy hosted provider/QA mutation khi chỉ đồng bộ tài liệu.

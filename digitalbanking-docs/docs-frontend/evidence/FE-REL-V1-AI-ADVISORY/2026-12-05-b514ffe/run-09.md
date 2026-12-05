# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-09

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Antigravity |
| Task | FE-REL-V1-AI-ADVISORY — Lưu trace và màn quản trị truy vết advisory Rule + SystemOne |
| FE / BE nền | `b514ffe` + working tree hiện có (không reset/clean/commit/push/merge) |
| Contract | OpenAPI `1.5.0` (`API-FRD-03`, `API-FRD-04`, `API-TRF-04` thêm `draftId`, `TransferCreateRequest` thêm `advisoryDraftId`) |
| Môi trường | Java 21, Node v24.14.1 (cảnh báo engine `>=22.14.0 <23`), pnpm 10.34.9, PostgreSQL 16 Testcontainers, QA cô lập `127.0.0.1:5184` / `28180` / `25542` / `28181` |
| Nguồn | `DECISIONS.md` (`DEC-AI-03`), `docs-common` (`04`, `07`, `design/03`, `04`, `05`), `digital-banking-v1.yaml`, `BE-AI-02`, `FE-06`, `03-work-tracker.md`, `01-local-development.md` |
| Phạm vi | Lưu lịch sử đánh giá advisory hai lượt (`RULE_ONLY`, `COMBINED`), API quản trị chỉ đọc `/admin/advisory-assessments`, màn `/staff/advisory` tách biệt `Cờ rủi ro`, đồng bộ tài liệu và kiểm thử |

## 2. Kiểm tra sẵn sàng và quyết định

- Không tự ghi phê duyệt của PO, BA hoặc Security; giữ phạm vi truy vết chỉ đọc (không sửa điểm, không xóa lịch sử, không chặn thanh toán).
- Phát hiện và xử lý 3 điểm kỹ thuật thực tế trong quá trình kiểm thử:
  1. `spring.datasource.hikari.auto-commit: false` toàn cục khiến JDBC update trên worker nền không tự commit — đã bọc `TransactionTemplate` (`PROPAGATION_REQUIRES_NEW`) cho `insertRecord` và `linkTransfer` trong `JdbcAdvisoryAssessmentRepository`.
  2. `HttpClient` bọc `HttpTimeoutException` trong `ExecutionException` — đã bổ sung nhánh `execution.getCause() instanceof java.net.http.HttpTimeoutException` để trả đúng `ClassifierStatus.TIMEOUT` thay vì `HTTP_ERROR`.
  3. `TransferSettlementHandoff` trả `Settlement(outcome, committed)` với `receipt == null` khi `POST /transfers` thành công — đã cập nhật `TransferPreflightCandidate` lấy `linkedReference` từ `settlement.committed().reference()` (fallback `settlement.receipt().reference()`) để gán `transfer_id` / `transfer_reference` xác định.

## 3. Thay đổi chính

- **Database & Backend:**
  - `V31__create_advisory_assessment_trace.sql`: tạo bảng `banking.advisory_assessment`, constraint `ck_advisory_score_only_on_success` (`classifier_score IS NULL` khi `classifier_status <> 'SUCCESS'`), index truy vết theo thời gian, `draft_id`, `correlation_id`, `transfer_reference`, và `GRANT SELECT, INSERT` + `GRANT UPDATE (transfer_id, transfer_reference)` cho `banking_app`.
  - `AdvisoryAssessmentTracePort`, `AdvisoryAssessmentQuery`, `JdbcAdvisoryAssessmentRepository`: ghi bất đồng bộ fail-open qua `ThreadPoolExecutor` (`ArrayBlockingQueue(256)` + `AbortPolicy` + metric `banking.advisory.trace.dropped`/`failed`), liên kết `transfer_id` xác định theo `customer_id + draft_id + source_account_id + destination_account_id + amount + currency + purpose_category`, mask `**** **** last4`, tạo `Explanation` có cấu trúc và `relatedPasses`.
  - `AdvisoryAssessmentController` & `SecurityFilterChainConfig`: `GET /api/v1/admin/advisory-assessments` và `GET /api/v1/admin/advisory-assessments/{id}` yêu cầu `FRAUD_READ` (`ADMIN`, `AUDITOR`) hoặc `FRAUD_REVIEW` (`OPERATIONS`); `CUSTOMER` bị `403`.
  - `AdvisoryClassifier`, `SystemOneAdvisoryClient`, `PreTransferRuleScorer`, `PreTransferAdvisoryService`, `TransferRiskAssessment`, `TransferRiskAssessmentController`, `TransferCreateInput`, `TransferPreflightCandidate`, `TransferCreateOrchestrator`, `TransferCreateAdapters`, `TransferCreateIntegrationConfiguration`: ghi đầy đủ snapshot đặc trưng allowlist, `purposeCategory` (`SELF_DECLARED`), policy/threshold/model/prompt version, thời gian xử lý từng lớp và trạng thái classifier.
- **Frontend & OpenAPI:**
  - `digital-banking-v1.yaml` `1.5.0` và tái sinh `src/shared/api/generated/openapi.d.ts`.
  - `M5TransferPage.tsx`, `PreTransferAdvisoryPanel.tsx`, `transfer-api.ts`: sinh `advisoryDraftId` theo nháp, gửi `draftId` trong hai lượt advisory và `advisoryDraftId` khi `POST /transfers`.
  - `advisory-assessment-api.ts`, `AdvisoryAssessmentTracePanel.tsx`, `V1StaffWorkspace.tsx`, `feature-policy.ts`: route `/staff/advisory` tách biệt `Cờ rủi ro`, bộ lọc/phân trang, chi tiết hai lượt, giải thích có cấu trúc, mask tài khoản, trạng thái loading/empty/error+retry và chống race response cũ.
- **Tài liệu:** cập nhật `DECISIONS.md`, `04`, `07`, `design/03`, `04`, `05`, `FE-06`, `03-work-tracker.md`, `01-local-development.md`, `BE-AI-02`.

## 4. Kiểm chứng

| Hạng mục | Lệnh / phạm vi | Kết quả thực tế |
|---|---|---|
| BE Unit, PostgreSQL Integration & Regression (sau lần sửa cuối) | `.\gradlew.bat test --tests "*AdvisoryAssessmentTraceUnitTest" --tests "*AdvisoryAssessmentTracePostgreSqlIntegrationTest" --tests "*AdvisoryThresholdPostgreSqlIntegrationTest" --tests "*TransferApiContractTest" --tests "*TransferRequestHashTest" --tests "*ModuleBoundaryArchTest" --tests "*TransferT2PostgreSqlIntegrationTest" --tests "*SessionCustomerAccountReadPostgreSqlIntegrationTest"` | **111/111 đạt** (0 lỗi, 0 skip): `ModuleBoundaryArchTest` 19/19, `AdvisoryAssessmentTraceUnitTest` 3/3, `AdvisoryAssessmentTracePostgreSqlIntegrationTest` 1/1, `AdvisoryThresholdPostgreSqlIntegrationTest` 5/5, `SessionCustomerAccountReadPostgreSqlIntegrationTest` 9/9, `TransferT2PostgreSqlIntegrationTest` 64/64, `TransferApiContractTest` 5/5, `TransferRequestHashTest` 5/5. |
| FE Gates & Build | `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm api:check`, `pnpm format:check`, `pnpm build` | Đều thoát mã **0** (`eslint --max-warnings=0`, `tsc -b`, OpenAPI v1 `1.5.0` & v2 `2.0.0` khớp contract, Prettier clean, `vite build` thành công). |
| FE Targeted Vitest | `pnpm exec vitest run src/shared/auth/feature-policy.test.ts src/shared/api/contracts.test.mjs src/features/transfers/v1/PreTransferAdvisoryPanel.test.tsx src/features/staff/v1/AdvisoryAssessmentTracePanel.test.tsx src/features/staff/v1/V1StaffWorkspace.test.tsx` | **26/26 đạt** (5/5 test files): `feature-policy` 6/6, `contracts.test.mjs` 2/2, `PreTransferAdvisoryPanel` 8/8, `AdvisoryAssessmentTracePanel` 3/3, `V1StaffWorkspace` 7/7. |
| FE Full Vitest dưới Node v24 | `pnpm exec vitest run --maxWorkers=2` | 34 file đạt (227 test đạt, 1 skip); 12 file test mock MSW v2 pre-existing lỗi `NETWORK_ERROR` / timeout trên môi trường Node `v24.14.1` (package yêu cầu `>=22.14.0 <23`). |
| Isolated QA E2E (qua Vite proxy thật) | Stack cô lập: `advisory-v2-postgres` (`25542`), `advisory-v2-sms` (`28181`), `advisory-trace-qa.jar` (`28180`), `vite --mode development --port 5184` + SystemOne từ `.env` | **Đạt**: `qa-sender` OTP → tạo nháp bỏ dở `draftA` (2 lượt `RULE_ONLY`/`COMBINED`, `WARNING`, `classifierStatus=SUCCESS`) → tạo nháp sửa `draftB` (2 lượt) + `POST /transfers` (`COMPLETED`, ref `TXN207240663P281H0YJMSR`) → `qa-sender` gọi `/admin/advisory-assessments` bị **403** → `qa-admin` OTP → lọc `draftB` thấy 2 lượt gắn đúng `TXN207240663P281H0YJMSR`, `**** **** 0011` → `**** **** 0014`, `purposeSelfDeclared=true`, `relatedPasses=1`, `explanation.summaryCode` & `finalDecisionBasis` đầy đủ, `classifierModel=cf/@cf/cloudflare/clef-omni`, `promptVersion=internal-advisory-v2`, `rulePolicyVersion=1`; lọc `draftA` thấy 2 lượt với `transferReference=null`. |

## 5. Giới hạn và ghi chú

- Chưa chạy kiểm thử trình duyệt trực tiếp qua Chrome DevTools cho giao diện `/staff/advisory` (UI `/staff/advisory` được kiểm chứng qua `AdvisoryAssessmentTracePanel.test.tsx` và `V1StaffWorkspace.test.tsx` với jsdom; luồng API thật qua Vite proxy được kiểm chứng bằng script E2E trên stack QA cô lập).
- Các test `v2` MSW hiện có trong repo cần chạy lại trên Node 22 (`>=22.14.0 <23`) nếu muốn chạy trọn bộ `pnpm test`.
- Đã dừng các tiến trình QA daemon và container `advisory-v2-postgres`, `advisory-v2-sms` sau khi kiểm thử; không chạy `git add`, `commit`, `push`, `merge`, `reset` hoặc `clean`.

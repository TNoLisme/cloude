# FE-REL-V1-AI-ADVISORY / run-01 — hợp nhất `yuiyL` (`507b6efe`) và `origin/yuiyL` (`1dc62712`)

## 1. Định danh và bảo toàn

- Ngày: 08/12/2026, Asia/Bangkok.
- Branch local: `yuiyL` (HEAD `507b6efe`, upstream local đang trỏ `origin/dev2`; không tự đổi upstream hoặc push).
- `MERGE_HEAD`: `1dc62712df2efd02c5d04202df6c71e194c96310` (`origin/yuiyL`, gồm các sửa từ `93f0a5ce`, `b8dcc318`, `4a3f3007`, `55179a6e`, `1dc62712`).
- Backup refs local giữ nguyên:
  - `refs/codex/backup-yuiyl-head-20261208` -> `507b6efe`
  - `refs/codex/backup-yuiyl-merge-head-20261208` -> `1dc62712`
  - `codex/backup-advisory-stash-20261208` -> `a1d0cc71`
  - `stash@{0}` (`40014fe7`), `stash@{1}` (`f8fcd833`), `stash@{2}` (`a1d0cc71`) giữ nguyên, không apply/pop/drop.
- Không commit/push/merge thêm `origin/audit-E2E` (`016a0a74`).

## 2. Phương án hợp nhất theo từng nhóm

1. **Fraud API & Orchestration (`PreTransferAdvisory` / `TransferRiskAssessment`):**
   - Giữ ranh giới public API `com.simulatedbank.banking.fraud.api.PreTransferAdvisory` của `b8dcc318` để `TransferBoundaryTest` và `ModuleBoundaryArchTest` không bị vi phạm.
   - Mở rộng `PreTransferAdvisory` với `ScenarioConfig`, `ScenarioFacts`, `ScenarioPair`, `ScenarioIncoming`, `ScenarioDecision`, `ScenarioContext`, version constants (`SCENARIO_POLICY_VERSION`, `PROVIDER_FEATURE_VERSION`, `PROVIDER_PROMPT_VERSION`, `SCENARIO_FACTS_VERSION`) cùng hai method `evaluateScenario(...)` và `crossCheck(...)`, được `PreTransferAdvisoryService` cài đặt qua `AdvisoryScenarioPolicy` và `AdvisoryClassifier`.
   - `TransferRiskAssessment`, `TransferRiskAssessmentController`, `TransferAdvisoryConfiguration` chỉ phụ thuộc `fraud.api`, giữ trọn `scenarios-v1`/`v2`/`v3`, thứ tự C5→C2→C3→C4→C1, customer-wide `UNUSUAL_TRANSFER_BURST` (WARNING riêng, `caseCode`/`questionCode` null), SystemOne context `internal-advisory-v3`/`internal-advisory-v4`/`scenario-facts-v2`, monotone OR `reviewRecommended` và trace snapshot.

2. **Trace & Migration V39 (một cơ chế thống nhất):**
   - Thống nhất dùng `V39__transfer_advisory_reference.sql` (lưu `advisory_draft_id` nullable ngay trong `banking.transfer` tại T1 và projection chỉ đọc `banking.transfer_advisory_reference` với `REVOKE INSERT, UPDATE, DELETE` và `GRANT SELECT` cho `banking_app` theo `4a3f3007`).
   - Loại bỏ `V39__advisory_transfer_link.sql` và cơ chế `linkTransfer`/`lockDraft`/`applyStoredLink` trong `JdbcAdvisoryAssessmentRepository`. Fraud resolve `transfer_reference` tại thời điểm đọc qua `LEFT JOIN LATERAL`, trả null nếu nhiều giao dịch cùng khớp.

3. **Security & Frontend:**
   - `SecurityFilterChainConfig`: giữ gate `CUSTOMER` + `TRANSFER_CREATE` cho `POST /api/v1/transfer-risk-assessment`, `FRAUD_READ`/`FRAUD_REVIEW` cho `GET /api/v1/admin/advisory-assessments*` (xóa rule trùng), giữ nguyên các gate audit/step-up/CSRF/retention.
   - `AuthFlow.tsx` giữ sửa `55179a6e` để không mất route `/staff/advisory` khi bootstrap phiên.
   - `V1StaffWorkspace.tsx` giữ `/^\/staff\/advisory(?:\/|$)/` và một mục nav `/staff/advisory`.
   - `V1CustomerDashboard.test.tsx`: giữ cả test M5 của HEAD và hai ca `it.each` từ remote, bổ sung `vi.stubEnv("VITE_ADVISORY_SCENARIOS", "true")` cho hai ca `it.each` để test assessment signal nhất quán.

4. **OpenAPI & Tài liệu:**
   - Hợp nhất `digital-banking-v1.yaml` ở version `1.8.0` (bao gồm audit endpoints + additive `scenarios-v3`), chạy `pnpm api:generate:v1` và `pnpm api:check` khớp 100%.
   - Đồng bộ `DECISIONS.md`, `02. BRD.md`, `03. SRS.md`, `04. Database design & analysis.md`, `07. API contracts.md`, `09. Test plan.md`, `design/04. security.md`, `design/05. Modules contract.md`, `design/06. transfer-advisory.md`, `FE-06-operations-and-fraud.md`, `01-local-development.md`, `03-work-tracker.md`.

## 3. Kiểm thử đã chạy

- **Backend unit / boundary / HTTP (Java 21):**
  `.\gradlew.bat test --tests '*TransferBoundaryTest' --tests '*ModuleBoundaryArchTest' --tests '*AuditBoundaryArchTest' --tests '*AdvisoryScenarioPolicyTest' --tests '*AdvisoryScenarioScorerTest' --tests '*PreTransferAdvisoryServiceTest' --tests '*PreTransferRuleScorerTest' --tests '*SystemOneAdvisoryClientTest' --tests '*AdvisoryAssessmentTraceUnitTest' --tests '*TransferRiskAssessmentTest' --tests '*TransferRiskAssessmentControllerTest' --tests '*TransferRiskAssessmentHttpTest' --tests '*TransferAdvisoryConfigurationTest' --tests '*JdbcAdvisoryExplanationTest' --tests '*TransferRequestHashTest' --console=plain`
  - Kết quả: **BUILD SUCCESSFUL**, XML **124 tests: 123 pass, 1 hosted opt-in skip, 0 fail/error**.
- **Backend PostgreSQL integration (Testcontainers, serial, Java 21):**
  `.\gradlew.bat test --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest' --tests '*AdvisoryAssessmentTracePostgreSqlIntegrationTest' --tests '*AdvisoryThresholdPostgreSqlIntegrationTest' --tests '*TransferCandidateMigrationPostgresTest' --tests '*JdbcTransactionHistoryPostgreSqlIntegrationTest' --tests '*LocalQaSeedPostgreSqlIntegrationTest' --tests '*TransferT0T1PostgreSqlIntegrationTest' --tests '*TransferT2PostgreSqlIntegrationTest' --tests '*TransferLimitPostgreSqlIntegrationTest' --tests '*StepUpConsumptionPostgreSqlIntegrationTest' --tests '*AdminSecurityMatrixPostgreSqlIntegrationTest' --tests '*OtpChallengePostgreSqlIntegrationTest' --console=plain`
  - Kết quả: **BUILD SUCCESSFUL**, XML **244 tests: 244 pass, 0 fail/error/skip**.
- **Frontend (Node v22.14.0):**
  - Lượt chạy Vitest song song với Gradle trước đó bị fail 3 test ở `V1CustomerDashboard.test.tsx` (1 timeout 20s do tải Gradle song song, 2 thiếu `vi.stubEnv("VITE_ADVISORY_SCENARIOS", "true")`).
  - Đã sửa `V1CustomerDashboard.test.tsx` và chạy lại riêng đạt **7/7 pass**.
  - Lượt chạy độc lập sau khi Gradle dừng: `pnpm lint && pnpm typecheck && pnpm api:check && pnpm format:check && pnpm exec vitest run --maxWorkers=1 && pnpm build` đều exit 0; Vitest **53 file pass / 2 live opt-in file skip, 330 test pass / 2 skip, 0 fail** (327.21s), `pnpm build` đạt (9.09s).

## 4. Giới hạn chưa kiểm

- Chưa chạy browser thật, hosted SystemOne trên revision hợp nhất này, hoặc deploy lên môi trường QA mới (vẫn giữ nguyên DB QA cũ).
- Các cổng review owner (BA/Risk/Security/Privacy) và `ADV-REV-03/04/05` tiếp tục mở.

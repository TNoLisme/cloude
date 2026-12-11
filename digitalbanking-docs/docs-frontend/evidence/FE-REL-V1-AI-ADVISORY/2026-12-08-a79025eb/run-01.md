# FE-REL-V1-AI-ADVISORY — tích hợp audit sau stash pop

## Phạm vi và revision

Ngày 08/12/2026. HEAD `a79025eb59dc051c073dd71f3525e76a70b07ece`, working tree/index chứa thay đổi AI từ stash `a1d0cc712d90bf5c35cb6ae887034bdaf02c9265` và sửa conflict chưa commit. Stash và ref `codex/backup-advisory-stash-20261208` được giữ. Không deploy hoặc sử dụng DB QA cũ.

## Thay đổi và điều kiện

Ghép sáu conflict: decisions lịch sử và AI, API semantics, module contract, FE fraud/VP-14/VP-17/GO-LIVE, tracker và transport giữ cả validation step-up lẫn capability v3. Migration audit V1–V33 giữ nguyên; AI V27–V32 tương ứng V34–V39, trong đó V39 là binding exact-match sau V38. Enqueue trace best-effort; không suy ra durable outbox. OpenAPI types sinh lại bằng generator.

## Kiểm chứng lần đầu

- Không còn unmerged paths hoặc marker trong source/docs được quét; version migration duy nhất theo tên file.
- Node 22.14.0, `pnpm check`: lint, typecheck, api:check v1/v2 và format:check đạt; test thất bại 6 trong 332 (324 pass, 2 skip). Năm test timeout, một test có thêm request recipient resolve. Backend PostgreSQL tests chạy đồng thời; chưa kết luận nguyên nhân. Build chưa chạy do chuỗi check dừng tại test.
- Test transport mới kiểm đồng thời CSRF/idempotency/step-up/capability và validation; nằm trong nhóm test FE đã pass của lượt trên.
- Rerun ba file FE lỗi bằng `pnpm exec vitest run src/mocks/AuthPreview.test.tsx src/mocks/CustomerPreview.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx --maxWorkers=1`: 19/19 pass. Kết quả phù hợp giả thuyết cạnh tranh tài nguyên nhưng không xóa hoặc chứng minh nguyên nhân từng lỗi lượt full.
- Backend Java 21 targeted `gradlew.bat test` với 17 class security, policy, provider, controller, trace, threshold, canonical migration, Transfer T2 và architecture: BUILD SUCCESSFUL, JUnit 194 pass/1 skip/0 fail. Canonical migration, trace/binding, threshold và T2 chạy PostgreSQL Testcontainers mới cô lập; không tác động QA cũ. Hosted provider test opt-in skip. Lệnh: `gradlew.bat test --tests '*HttpSecurityTest' --tests '*HttpSecurityServletTest' --tests '*AdvisoryScenarioPolicyTest' --tests '*AdvisoryScenarioScorerTest' --tests '*PreTransferAdvisoryServiceTest' --tests '*SystemOneAdvisoryClientTest' --tests '*JdbcAdvisoryExplanationTest' --tests '*JdbcAdvisoryThresholdQueryTest' --tests '*AdvisoryAssessmentTraceUnitTest' --tests '*TransferRiskAssessmentTest' --tests '*TransferRiskAssessmentControllerTest' --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest' --tests '*AdvisoryAssessmentTracePostgreSqlIntegrationTest' --tests '*AdvisoryThresholdPostgreSqlIntegrationTest' --tests '*TransferT2PostgreSqlIntegrationTest' --tests '*ModuleBoundaryArchTest' --console=plain`.
- Chạy lại toàn bộ FE bằng `pnpm exec vitest run --maxWorkers=1`: 53 file pass, 2 file skip; 330 test pass, 2 skip, không lỗi. Sau đó `pnpm build` thành công; có cảnh báo annotation Zod và bundle lớn hơn 500 KB. Hai test skip cần live API; không coi là nghiệm thu runtime.
- Backend nhóm bổ sung lần đầu: 221 test, một lỗi tại `TransferT0T1PostgreSqlIntegrationTest` vì assertion cố định V33 trong khi migration thực tế là V39. Đã sửa kỳ vọng, giữ `flyway.validate()` và chạy lại nhóm: 221 pass, 0 skip, 0 fail trong 17 class; BUILD SUCCESSFUL. Nhóm bao gồm history, fixture, T0/T1, limits, OTP, step-up và security matrix; PostgreSQL qua Testcontainers cô lập.

## Còn mở

Không gán runtime/browser/performance cũ cho revision này. History QA cũ có reference legacy sai contract; hai abort cũ chưa được chứng minh nguyên nhân; browser pending/stale, burst đổi đích, staff RBAC đầy đủ và latency tách biệt chưa nghiệm thu. Không tự ghi owner đã phê duyệt.

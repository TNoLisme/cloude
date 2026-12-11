# FE-REL-V1-AI-ADVISORY — Run 01 (`2026-12-08-6503c165`)

- **Ngày:** 08/12/2026 (Asia/Bangkok)
- **Base HEAD:** `6503c165` (working tree chưa commit)
- **Phạm vi:** `DEC-AI-04` (`scenarios-v4` Provider-led hai ngưỡng `0.70` / `0.90` + fallback rule) và `DEC-AI-05` (`recipient-activity-v1` dữ liệu lịch sử hoạt động người nhận 24h & nền 30 cửa sổ cho SystemOne + trace admin/staff).

## 1. Kết quả kiểm thử đã chạy sau chỉnh sửa cuối

### Backend (Java 21)
1. **Unit & Architecture tests:**
   ```powershell
   .\gradlew.bat test --no-daemon --tests "com.simulatedbank.banking.fraud.api.RecipientActivityMetricsTest" --tests "com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryServiceTest" --tests "com.simulatedbank.banking.fraud.domain.SystemOneAdvisoryClientTest" --tests "com.simulatedbank.transfercandidate.web.TransferRiskAssessmentControllerTest" --tests "com.simulatedbank.banking.fraud.adapter.out.JdbcAdvisoryExplanationTest" --tests "*Architecture*"
   ```
   - **Kết quả:** `BUILD SUCCESSFUL` — **82 tests completed, 0 failed, 1 skipped** (`hostedSystemOneAcceptsEnrichedSyntheticContext` skip khi chưa bật `RUN_ADVISORY_HOSTED_QA=1`).
2. **PostgreSQL Integration tests (Testcontainers PostgreSQL 16 + Flyway V1–V40):**
   - `AdvisoryRecipientActivityPostgreSqlIntegrationTest`: **2/2 PASS** (`BUILD SUCCESSFUL`, kiểm biên thời gian `W0`/`W1`/`W30`, `opened_at <= start(Wi)`, `6` vs `7` full windows, `COMPLETED`/`VND`/`completed_at`, không đếm đôi `ledger_entry`, `opened_at == null`, và cả **6 fixture đối chứng tổng hợp**).
   - `AdvisoryAssessmentTracePostgreSqlIntegrationTest`, `AdvisoryThresholdPostgreSqlIntegrationTest`, `CanonicalMigrationChainPostgreSqlIntegrationTest`, `TransferCandidateMigrationPostgresTest`: **44/44 PASS** trong lượt chạy tích hợp trước đó.
3. **Hosted SystemOne synthetic check (`RUN_ADVISORY_HOSTED_QA=1`):**
   - Chạy `SystemOneAdvisoryClientTest.hostedSystemOneAcceptsEnrichedSyntheticContext` với `digitalbanking-backend/.env` trỏ proxy HTTPS `https://sys1-proxy.uaiymygf.workers.dev`.
   - **Kết quả thực tế:** `FAILED` sau `5.719s`, `OptionalDouble` rỗng. **Đính chính 09/12/2026:** lượt này thiếu outcome/HTTP status/stage nên chưa xác định nguyên nhân; không đủ bằng chứng kết luận timeout hoặc chứng minh runtime fallback. Hai hosted request thành công ở lượt sau không thay đổi kết quả FAILED của lượt này. Xem [chẩn đoán bổ sung](run-02-hosted-diagnosis.md).

### Frontend & OpenAPI (Node `22.14.0`, `pnpm`)
- `pnpm api:generate:v1` & `pnpm api:check`: **PASS** (OpenAPI `1.9.0` khớp generated types).
- `pnpm lint` (`eslint . --max-warnings=0`): **PASS**.
- `pnpm typecheck` (`tsc -b`): **PASS**.
- `pnpm format:check` (`prettier --check`): **PASS**.
- `pnpm exec vitest run --maxWorkers=1`: **53 passed | 2 skipped (55 test files)**, **332 passed | 2 skipped (334 tests)** (2 file `*.live*.test.tsx` mặc định skip).
- `pnpm build`: **PASS** (`vite build` hoàn tất trong `15.52s`).

## 2. Giới hạn còn lại
- Chưa chạy deploy/acceptance trên browser và DB runtime mới (không áp dụng `V40` vào DB QA cũ `advisory_scenarios_qa_20261207` do chuỗi migration khác biệt).
- Ngưỡng `0.70` / `0.90` và điều kiện tối thiểu `7` full windows là tham số thử nghiệm QA, chưa hiệu chuẩn trên dữ liệu gắn nhãn production.
- Chưa commit/push theo chỉ đạo giữ nguyên working tree để user review.

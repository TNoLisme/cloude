# Lệnh và kết quả nhóm 00

## Môi trường QA

- `docker version --format '{{.Server.Version}}'` cho Docker Engine `29.8.0` trong lượt có quyền Docker. Lượt sandbox mặc định báo quyền socket, lượt có quyền dựng và kiểm stack thành công.
- `docker compose -p banking-audit-group00-c1092cc --env-file <qa.env> -f compose.yaml -f compose.qa.yaml -f <compose.audit.yaml> up --build --wait --wait-timeout 180` đạt. Override chỉ đổi tag image của lượt audit. PostgreSQL 16 và backend healthy. Backend image ID `sha256:1fe85ba25c852c233e1aae4d67ade0d013d1b2d56b2161ce910db014b2fb41e1`.
- `curl http://127.0.0.1:18088/actuator/health` trả `UP`. Truy vấn PostgreSQL QA xác nhận 26 version migration thành công, từ V1 đến V26, 2 CUSTOMER, 4 STAFF và 2 tài khoản.
- FE dev chạy `pnpm dev:api --port 5178 --strictPort` với `VITE_API_BASE_URL=/api/v1`, MSW tắt và proxy cùng origin đến BE port 18088. Mailbox ở 18089 và PostgreSQL ở 15438. Các cổng lắng nghe trên loopback.

## Frontend

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile --store-dir <store-của-lượt>` | Node 22.14.0 và pnpm 10.34.9. Cài 397 package. Lockfile giữ nguyên. |
| `pnpm check` | Lint, typecheck, kiểm generated types v1/v2 và format đạt. Vitest đạt 251/252. `AuthPreview.test.tsx` thất bại khi tìm heading “Tổng quan”. Exit 1, build trong chuỗi lệnh bị bỏ qua ở lượt này. |
| `pnpm build` | Exit 0. Vite build trong 7,17 giây. Có cảnh báo annotation Zod và kích thước chunk. |
| `pnpm test --no-file-parallelism` | Exit 0. 43 file, 252/252 test đạt. Tổng thời gian 165,71 giây. |
| `pnpm preview --host 127.0.0.1 --port 5179 --strictPort` | Bản build trả app shell cho `/customer/history` và `/staff/audit`. `GET /api/v1/auth/session` qua proxy trả HTTP 401, Problem Details và correlation từ BE. [Kết quả preview](../api/packaged-preview.json) |

## Backend

```sh
bash ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*ErrorContractTest' \
  --tests '*IdentityOpenApiContractTest' \
  --tests '*TransferApiContractTest' \
  --tests '*SessionCustomerAccountReadPostgreSqlIntegrationTest' \
  --tests '*AdminMakerCheckerPostgreSqlIntegrationTest' \
  --tests '*PackagedApplicationReadinessIntegrationTest'
```

| Suite | Đạt | Fail | Quan sát |
|---|---:|---:|---|
| AuditBoundaryArch + ModuleBoundaryArch | 22 | 0 | Kiểm ranh giới module |
| ErrorContractTest | 4 | 0 | Kiểm HTTP Problem contract |
| IdentityOpenApiContractTest | 6 | 0 | Kiểm hợp đồng Identity |
| TransferApiContractTest | 5 | 0 | Kiểm hợp đồng Transfer |
| SessionCustomerAccountReadPostgreSqlIntegrationTest | 7 | 1 | Ca `s01AndC01MfaBindsCustomerAndAllSelfReadsUseThatOwner` dừng khi danh sách migration chứa thêm V26 |
| AdminMakerCheckerPostgreSqlIntegrationTest | 0 | 30 | Cùng dừng trong fixture trước ca nghiệp vụ, `expected: 25, but was: 26` |
| PackagedApplicationReadinessIntegrationTest | 4 | 0 | JAR demo khởi động và restart, health và cấu hình bắt buộc |
| **Tổng** | **48** | **31** | 79 ca, exit 1 |

Gradle ghi **79 tests completed, 31 failed**, exit 1, 3 phút 15 giây. Các assertion tại [AdminMakerCheckerPostgreSqlIntegrationTest](../../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/integration/AdminMakerCheckerPostgreSqlIntegrationTest.java#L93) và [SessionCustomerAccountReadPostgreSqlIntegrationTest](../../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/integration/SessionCustomerAccountReadPostgreSqlIntegrationTest.java#L108) vẫn dùng mốc V25.

## HTTP và Chrome QA

- `QA_API_BASE=http://127.0.0.1:18088/api/v1 QA_SMS_BASE=http://127.0.0.1:18089 python3 scripts/qa-api-smoke.py` với credential QA từ file tạm. Exit 0. Runner xác nhận OTP, scope/CSRF, Transfer/replay, History, Fraud review, Audit Export và logout.
- So `GET /v3/api-docs` với YAML bằng script Node. 31/31 method và route template v1 có mặt. Tài liệu runtime báo `v0` và 29 operationId khác YAML. [Bảng sai lệch](../api/openapi-compare.json)
- Chrome 152.0.7977.82 qua Playwright 1.65.1, headless. Lượt đầu dừng ở locator của Ant Design Select trong harness sau khi luồng login/reload đã đạt. Lượt hai bấm option hiển thị và hoàn tất vòng smoke. [Lượt đầu](../api/browser-attempt-01.json) · [Lượt đạt](../api/browser.json) · [Correlation từ BE](../backend/correlation.json)
- Đối soát PostgreSQL của `TXN16374738KCHE2Y637QNN` trả `COMPLETED`, đúng hai dòng ledger, debit 3.000,00 và credit 3.000,00. Hai tài khoản QA có 0 số dư âm. Lượt truy vấn đầu dùng sai tên cột `reference`, lần thực chạy thành công truy theo `reference_no`.
- Ca hai tab chạy bằng cùng phiên QA trong hai page của một Chrome browser context. Cả hai lượt logout từ tab đầu đều trả 403 sau khi tab sau bootstrap. Lượt tái hiện xác nhận `AUTH_FORBIDDEN`, hai giá trị CSRF khác nhau khi so trong bộ nhớ và GET session sau lỗi trả 200. Bằng chứng chỉ lưu kết quả so sánh, status và correlation. [Lượt đầu](../api/browser-session-attempt-01.json) · [Lượt xác nhận](../api/browser-session.json) · [Ảnh](../browser/two-tabs-logout-result.png)

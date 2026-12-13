# OpenAPI Contract

> **Dự án:** Digital Banking MVP
> **Tệp:** `digital-banking-v1.yaml`
> **Phiên bản lịch sử:** 1.5.0 — contract audit và extension advisory trên /api/v1

> **Phiên bản lịch sử:** 1.4.0 — baseline ứng dụng BE audit trên /api/v1

> **Phiên bản hiện hành:** 1.10.0 — bổ sung PIN giao dịch v1 theo DEC-TX-PIN-20261214, gồm API-AUTH-09–11 và proof header trên POST transfers. Gồm các trường self phone/accountNumber theo DEC-SELF-FULL-NUMBERS-20261212 và giữ capability additive `scenarios-v4` (Provider-led two-tier warning với rule làm input & fallback) trên nền `scenarios-v3` (1.8.0) và contract audit 1.5.0; không thay nghiệm thu MVP
> **Trạng thái:** Baseline backend bàn giao QA theo DEC-INT-020. Điều kiện cấu hình của từng phương thức Auth ghi bên dưới.
> **Cập nhật:** 14/12/2026

## 1. Mục đích

**Cập nhật 08/12/2026 — scenarios-v4 (DEC-AI-04):** `X-Advisory-Capability: scenarios-v4` chuyển sang cơ chế Provider-led hai ngưỡng (`0.70` / `0.90`), trả về `warningLevel` (`NONE` / `YELLOW` / `RED`) và bỏ `reviewRecommended`; rule C1–C5 + `UNUSUAL_TRANSFER_BURST` đóng vai trò input cho SystemOne và fallback khi provider lỗi/timeout. `scenarios-v1`/`v2`/`v3` và baseline giữ tương thích.

**Cập nhật07/12/2026 — scenarios-v3:** `X-Advisory-Capability: scenarios-v3` giữ C1–C5 và thêm customer-wide `UNUSUAL_TRANSFER_BURST`; response sáu trường với burst `WARNING`, reason riêng, case/question null, không câu hỏi. V2 không đổi. OpenAPI 1.8.0 và generated types đã kiểm tra bằng `api:check`; runtime QA mới/browser/owner review còn mở.

**Cập nhật 04/12/2026:** thêm operation `assessTransferRisk` tại POST /transfer-risk-assessment (operation thứ 32), schema `TransferRiskAssessmentRequest`/`TransferRiskAssessmentResponse` và hai error status 409 `ACCOUNT_INACTIVE`, 503 `SERVICE_UNAVAILABLE`. Đây là bổ sung additive, giữ contract 31 operation cũ; `info.version` tăng lên `1.3.0`. Endpoint advisory thuần đọc, mặc định tắt bằng `app.transfer.advisory.enabled=false`, không tạo intent/idempotency/OTP/transfer/ledger và không ảnh hưởng POST /transfers. Response không có score hay xác suất, chỉ trạng thái và mã lý do allowlist. Request đã đăng nhập dùng bucket advisory riêng (30/phút, chặt hơn quota đọc chung) và không tiêu quota đọc chung.

**FE-REL-V1-AUDIT-14 / 07/12/2026:** YAML v1 khớp BE audit tại b6f220f2; endpoint tiếp tục dưới /api/v1. WebAuthn cho thiết bị tin cậy, OTP cho step-up; v2 preview giữ YAML riêng. Mô tả kể từ v1.3.0 bên dưới là lịch sử nhánh passcode cũ. [Đối chiếu và kiểm chứng](../docs-frontend/management/26-audit-be-v14-compatibility.md).

**Cập nhật 30/11/2026 / DEC-ID-PASSCODE-20261130:** thêm5 operations quản lý device proof/passcode và đổi challenge sang OTP, tổng36 operations. PC-D01/02/03 được người điều hành chốt; feature mặc định tắt, chỉ enabled mới có positive passcode với cookie DB_DEVICE. Không đổi password login OTP, business DTO/threshold hoặc FIDO enrollment. [Handoff BE](../docs-backend/workofteam/passcode-2026-11-30-handoff.md), [Security](../docs-common/design/passcode-security-2026-11-30-handoff.md), [kết quả kiểm chứng](../docs-frontend/evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md). Đây là lịch sử nhánh passcode trước tích hợp; không mô tả runtime main. Main giữ WebAuthn/native UV, legacy `/auth/passcode` fail-closed và không có cookie `DB_DEVICE`.

**Cập nhật 28/11/2026 / DEC-INT-022:** thêm operation thứ 31 `resolveTransferRecipient` tại POST /transfer-recipients/resolve và error `RECIPIENT_UNAVAILABLE` (catalog 47 codes). Đây là bổ sung additive, giữ contract 30 operation cũ. Schema recipient chỉ tên đầy đủ theo ngoại lệ Security, số tài khoản che/last4 và correlation. Các mô tả v1.1.0 bên dưới giữ baseline bàn giao cũ; kiểm chứng bổ sung theo [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-02.md]].

Thư mục này chứa hợp đồng API **máy đọc** của Digital Banking MVP (`digital-banking-v1.yaml`), dùng cho validation, sinh client TypeScript và kiểm thử hợp đồng tự động.

- Tệp chính: [[digitalbanking-docs/openapi/digital-banking-v1.yaml]]
- Nguồn ngữ nghĩa: [[digitalbanking-docs/docs-common/07. API contracts.md]]

## 2. Quan hệ với `07. API contracts`

Profile BE `local` công bố YAML chuẩn ở `/v3/api-docs.yaml` và cùng nội dung dạng JSON ở `/v3/api-docs`. Swagger UI đọc bản công bố này và dùng server cùng origin mặc định. `/v3/runtime-api-docs` dùng để rà mapping MVC trong QA. Client và sinh SDK dùng YAML chuẩn trong repo hoặc bản công bố chính thức.

| Nội dung | Nguồn |
|---|---|
| Quy tắc nghiệp vụ, error semantics, idempotency, step-up | `07. API contracts` |
| Schema, endpoint, status code, ví dụ máy đọc | `digital-banking-v1.yaml` |

Khi hai bên mâu thuẫn, **`07. API contracts` là nguồn ngữ nghĩa**; cập nhật `07` trước, sau đó đồng bộ YAML.

<a id="3-nội-dung-chính-digital-banking-v1yaml-v110"></a>

## 3. Nội dung chính (`digital-banking-v1.yaml` v1.10.0)

- Chuẩn **OpenAPI 3.1.0**, gồm **53 operations**, 48 mã `ErrorCode` trên base path `/api/v1`.
- Khai báo server môi trường `demo` (`https://api.demo.local/api/v1`) và `local` (`http://localhost:8080/api/v1`).
- 11 nhóm tag nghiệp vụ: `Auth`, `Customer`, `Account`, `Transfer`, `Transaction`, `Limit`, `Audit`, `Fraud`, `Role`, `Approval`, `Health`.
- Cơ chế bảo mật: `sessionCookie` (`DB_SESSION` opaque cookie) kết hợp `X-CSRF-Token` cho các thao tác ghi dùng cookie, và `bearerAuth` cho API client/test; các endpoint xác thực công khai dùng `security: []`.
- Mô hình lỗi chuẩn hóa theo **RFC 9457 Problem Details** (`Problem`, `ValidationProblem`, `StepUpProblem`) kèm `code` thuộc `ErrorCode` catalog và `X-Correlation-ID`.
- Quy ước kiểu dữ liệu: tiền (`Money`) và định danh (`ID`) biểu diễn dạng chuỗi để bảo toàn độ chính xác; thời gian theo chuẩn ISO 8601 UTC (`Instant`).
- Hỗ trợ đầy đủ idempotency trên `POST /transfers` (replay trả lại mã `201` hoặc `422` gốc kèm header `Idempotent-Replayed: true`) và step-up authentication (`428 STEP_UP_REQUIRED`).

### Auth — BE-ID-IMP-12

Một hợp đồng canonical duy nhất ở YAML này; không tạo spec Identity riêng. Base path là `/api/v1`.

| OperationId | Method/path | Security | Runtime/dependency |
|---|---|---|---|
| `login` | `POST /auth/login` | Public | Password đúng luôn 202 OTP, không session; metadata không bypass MFA (DEC-ID-008). Nhánh 200 được giữ nhưng chưa kích hoạt. |
| `loginPasscode` | `POST /auth/passcode` | Public | Giữ advertised 200; positive flow BLOCKED: thiếu enrollment/device-proof/expiry được duyệt. Request hợp lệ fail-closed 403 `AUTH_DEVICE_NOT_TRUSTED` (DEC-ID-009). |
| `loginFido` | `POST /auth/fido/verify` | Public | Begin/finish cùng route; UV required, RP/origin/signature/nonce/counter theo DEC-ID-010. Enrollment/list/revoke đã có qua `TrustedDeviceController`/`TrustedDeviceService`; FIDO vẫn cần bật và cấu hình RP/origins/credential hợp lệ. |
| `verifyOtp` | `POST /auth/otp/verify` | Public | Challenge + OTP; chỉ SENT; session + consume atomic, không tự trust. `OtpGateway`/`AuditModuleApi` đã ghép; gửi thật vẫn cần contact/gateway cấu hình và ACK. |
| `verifyStepUp` | `POST /auth/step-up/verify` | Session cookie hoặc bearer | Chỉ challenge thuộc user và purpose step-up/sensitive. Schema giữ ba method; runtime chỉ OTP, method khác không tạo success. |
| `logout` | `POST /auth/logout` | Session cookie hoặc bearer | Không body; 204 không body, xóa cookie; token hết hiệu lực có thể 401. |
| `getSession` | `GET /auth/session` | Session cookie hoặc bearer | Trả authorities/session và rotate CSRF; không trả opaque session token. |
| `resendChallenge` | `POST /auth/challenges/{challengeId}/resend` | Public cho login; authenticated owner cho step-up/sensitive | **Có runtime route từ BE-INT-08**. Gửi lại theo V22 và trả 202 sau ACK khi có SMS gateway và contact hợp lệ. |

- Cookie-authenticated POST bắt buộc CSRF; bearer-only miễn CSRF. `security: []` cho bốn login/proof route; resend dùng optional auth và `x-security-by-purpose` để thể hiện điều kiện không biểu diễn đủ bằng OpenAPI security thuần.
- `x-error-codes` ánh xạ status → catalog `07` cho từng operation; lỗi chung dùng `Problem`/`ValidationErrorItem`, correlation header, `WWW-Authenticate` với 401, `Retry-After` với 429. `lockedUntil` chỉ áp dụng khóa tài khoản.
- Request schema giữ UUID chuẩn, giới hạn credential, nested Base64URL assertion và conditional proof. FIDO begin cho phép cặp challenge/assertion vắng mặt hoặc null; finish bắt buộc cả hai. Unknown fields bị từ chối; proof được chọn bởi `method` là bắt buộc, known proof không được chọn không thay đổi method.
- Các success schema `AuthResponse`, `ChallengeRequiredResponse`, `StepUpVerifyResponse` không chứa password/OTP/passcode/opaque session token. FIDO options luôn `userVerification: required`, không dùng ví dụ `preferred` đã bị DEC-ID-010 thay thế.
- Fallback FIDO bắt đầu lại password + OTP, không chuyển challenge hoặc assurance. Không biến advertised contract thành fake success để đóng blocker.
- `IdentityOpenApiContractTest` đọc YAML bằng SnakeYAML và đối chiếu request constraints với DTO/Jakarta validation, response serialization và conditional schemas; không snapshot source/wording. Chạy từ `digitalbanking-backend`: `./gradlew test --tests '*IdentityOpenApiContractTest'` (verification do integration owner thực hiện).

### Admin/Approval — BE-ADM-REL-01

Tám operation Admin của BE-ADM-REL-01 bên dưới giữ nhóm bàn giao gốc; bản chốt còn có activation/default-backfill, account-status, retention và staff directory trong YAML. Danh sách tám dòng này không phải toàn bộ Admin API hiện hành:

| OperationId | Method/path |
|---|---|
| `createRoleChange` | `POST /admin/roles` |
| `approveRoleChange` | `POST /admin/roles/{id}/approve` |
| `createLimitChange` | `POST /admin/limits` |
| `approveLimitChange` | `POST /admin/limits/{id}/approve` |
| `listApprovals` | `GET /admin/approvals` |
| `getApproval` | `GET /admin/approvals/{approvalId}` |
| `getAdminCustomer` | `GET /admin/customers/{customerId}` |
| `getAdminCustomerAccounts` | `GET /admin/customers/{customerId}/accounts` |

- `AdminOpenApiContractTest` parse YAML (không so khớp source text) và kiểm tra path/method/`operationId`, security kế thừa, write headers (`Idempotency-Key`/`X-CSRF-Token`/`X-Step-Up-Challenge`), tập status, Problem schema, request schema ↔ DTO/enum, `$ref`, `openapi: 3.1.0`, operationId duy nhất toàn document và path template ↔ parameter `in: path` ↔ `@PathVariable`.
- `AdminHttpContractPostgreSqlIntegrationTest` kiểm chứng runtime: security headers/no-store/envelope trên 200/400/401/403/404/428, CSRF cookie-vs-bearer, forged metadata và IDOR actor-scope.
- Chạy từ `digitalbanking-backend`: `./gradlew test --tests 'com.simulatedbank.banking.admin.adapter.in.AdminOpenApiContractTest' --tests 'com.simulatedbank.banking.admin.adapter.in.AdminHttpContractPostgreSqlIntegrationTest'`.
- Trạng thái: **PASS** (18/11/2026); evidence tại [BE-ADM-REL-01](../docs-backend/modules/admin/BE-ADM-REL-01.md). 422 chỉ có ở hai route limit; trần MVP đã chốt 50M/lệnh,100M/ngày. `LimitPolicy` vẫn cần `app.limit.policy.*` hợp lệ; thiếu/sai cấu hình chặn proposal/approve bằng503, vượt trần trả422.

## 4. Quy trình thay đổi

1. Cập nhật mô tả ngữ nghĩa trong `07. API contracts`.
2. Cập nhật `digital-banking-v1.yaml` tương ứng.
3. Tăng `info.version` theo quy ước versioning của dự án.
4. Chạy validation/lint OpenAPI và kiểm thử hợp đồng.
5. Cập nhật traceability trong `07`, README này và README gốc nếu trạng thái thay đổi.

## 5. Quy ước

- Không đưa logic nội bộ hoặc thông tin nhạy cảm vào spec.
- Mọi thay đổi breaking phải được ghi rõ và có kế hoạch migration cho client.
- Ví dụ trong spec phải dùng dữ liệu tổng hợp, không dùng PII thật.
- Giữ `operationId`, tag và schema ổn định để sinh client không bị phá vỡ.

## 6. Liên kết nhanh

| Mục đích | Tài liệu |
|---|---|
| Hợp đồng ngữ nghĩa | [[digitalbanking-docs/docs-common/07. API contracts.md]] |
| Yêu cầu hệ thống | [[digitalbanking-docs/docs-common/03. SRS.md]] |
| Kiến trúc | [[digitalbanking-docs/docs-common/06. System architecture.md]] |
| Tài liệu backend | [[digitalbanking-docs/docs-backend/README.md]] |
| Tài liệu frontend | [[digitalbanking-docs/docs-frontend/README.md]] |
| README gốc | [[digitalbanking-docs/README.md]] |

## 7. Baseline v2 riêng ngày 14/11/2026

| Contract | Version / base | Nguồn ngữ nghĩa | Trạng thái |
|---|---|---|---|
| [[digitalbanking-docs/openapi/digital-banking-v1.yaml]] | 1.9.0 /api/v1 | [[digitalbanking-docs/docs-common/07. API contracts.md]] | Runtime v1 hiện hành; tương thích client capability cũ |
| [[digitalbanking-docs/openapi/digital-banking-v2.yaml]] | 2.0.0 /api/v2 | [[digitalbanking-docs/docs-common/07a. API contracts v2.md]] | Draft FE/mock, chờ BE/Security runtime |

Theo quyết định người phụ trách FE, v2 dùng SESSION_TOKEN/Path=/api/LOGIN_MFA, giữ v1. Tách version vì đây là thay đổi breaking; không sửa evidence/DDL cũ. Cookie header, DB purpose, coexistence và routing v2 phải được BE/Security/DB kiểm chứng trước tích hợp thật. Generated types v1/v2 tách riêng; api:check kiểm tra cả hai.

## Bổ sung v1.5.0 — advisory trước chuyển tiền

DEC-AI-03 và 07 §8.3.3 bổ sung purposeCategory tùy chọn trong create/advisory, trả trong receipt/history, includeClassifier boolean cho hai lượt kiểm tra và thêm ba reason advisory. Mục đích UNKNOWN giữ canonical hash legacy, mục đích khác được bind với OTP/key. Generated types được đồng bộ. [Phiếu run-08](../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md)

## 1.10.0 — self phone/accountNumber, 12/12/2026

DEC-SELF-FULL-NUMBERS-20261212: additive OwnerCustomerProfile.phone nullable, OwnerAccountSummary/Detail.accountNumber và OwnerAccountsResponse; giữ endpoint và schemas masked cũ cho staff/modules/transactions. Account detail anyOf theo scope principal, staff không có accountNumber. Không migration/OTP/quyền mới. Generated FE types phải sinh lại sau YAML; evidence FE-02-01-SELF-FULL-NUMBERS/run-01.

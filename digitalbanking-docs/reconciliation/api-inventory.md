# Danh mục API v1 hiện hành

> Sinh từ source main `9c52b055`, ngày 12/12/2026. Nguồn: [digital-banking-v1.yaml](../openapi/digital-banking-v1.yaml).
> Tái tạo: `python3 digitalbanking-docs/reconciliation/generate_inventories.py`; kiểm tra: thêm `--check`.

OpenAPI **3.1.0**, contract **1.9.0**, **53 operations**. Base path `/api/v1`. YAML là schema máy đọc được đóng gói vào JAR; inventory không thay DTO/controller hoặc tạo thêm route.

| Method | Path (sau /api/v1) | operationId | Tag | HTTP được khai báo |
|---|---|---|---|---|
| POST | `/auth/login` | login | Auth | 200, 202, 400, 401, 403, 423, 429, 500, 503 |
| POST | `/auth/passcode` | loginPasscode | Auth | 200, 400, 401, 403, 423, 429, 500, 503 |
| POST | `/auth/fido/verify` | loginFido | Auth | 200, 202, 400, 401, 403, 404, 409, 410, 423, 429, 500, 503 |
| POST | `/auth/otp/verify` | verifyOtp | Auth | 200, 400, 401, 403, 404, 409, 410, 423, 429, 500, 503 |
| POST | `/auth/step-up/verify` | verifyStepUp | Auth | 200, 400, 401, 403, 404, 409, 410, 423, 429, 500, 503 |
| POST | `/auth/logout` | logout | Auth | 204, 400, 401, 403, 500, 503 |
| GET | `/auth/session` | getSession | Auth | 200, 400, 401, 500, 503 |
| POST | `/auth/challenges/{challengeId}/resend` | resendChallenge | Auth | 202, 400, 401, 403, 404, 409, 410, 423, 429, 503 |
| GET | `/customers/me` | getMyProfile | Customer | 200, 401, 403, 404, 500, 503 |
| GET | `/accounts` | listAccounts | Account | 200, 400, 401, 403, 404, 500, 503 |
| GET | `/accounts/{accountId}` | getAccount | Account | 200, 400, 401, 403, 404, 500, 503 |
| GET | `/admin/customers/{customerId}` | getAdminCustomer | Customer | 200, 400, 401, 403, 404, 500, 503 |
| GET | `/admin/customers/{customerId}/accounts` | getAdminCustomerAccounts | Customer, Account | 200, 400, 401, 403, 404, 500, 503 |
| POST | `/transfer-recipients/resolve` | resolveTransferRecipient | Transfer | 200, 400, 401, 403, 413, 415, 422, 429, 500, 503 |
| POST | `/transfer-risk-assessment` | assessTransferRisk | Transfer | 200, 400, 401, 403, 404, 409, 413, 429, 503 |
| POST | `/transfers` | createTransfer | Transfer | 201, 202, 400, 401, 403, 404, 409, 410, 422, 428, 429, 500, 503 |
| GET | `/transfers/{reference}` | getTransfer | Transfer | 200, 400, 401, 403, 404, 500, 503 |
| GET | `/transactions` | listTransactions | Transaction | 200, 400, 401, 403, 500, 503 |
| GET | `/transactions/{reference}` | getTransaction | Transaction | 200, 400, 401, 403, 404, 500, 503 |
| GET | `/limits` | getLimits | Limit | 200, 400, 401, 403, 404, 500, 503 |
| POST | `/admin/limits` | createLimitChange | Limit, Approval | 201, 400, 401, 403, 404, 409, 422, 428, 429, 500, 503 |
| POST | `/admin/limits/{id}/approve` | approveLimitChange | Limit, Approval | 200, 400, 401, 403, 404, 409, 422, 428, 429, 500, 503 |
| GET | `/audit` | searchAudit | Audit | 200, 400, 401, 403, 500, 503 |
| GET | `/audit/export` | exportAudit | Audit | 200, 400, 401, 403, 413, 429, 500, 503 |
| GET | `/audit/{auditId}` | getAuditRecord | Audit | 200, 400, 401, 403, 404, 500, 503 |
| GET | `/fraud-flags` | listFraudFlags | Fraud | 200, 400, 401, 403, 500, 503 |
| POST | `/fraud-flags/{id}/review` | reviewFraudFlag | Fraud | 200, 400, 401, 403, 404, 409, 429, 500, 503 |
| GET | `/admin/advisory-assessments` | listAdvisoryAssessments | Fraud | 200, 400, 401, 403, 500, 503 |
| GET | `/admin/advisory-assessments/{id}` | getAdvisoryAssessment | Fraud | 200, 400, 401, 403, 404, 500, 503 |
| POST | `/admin/roles` | createRoleChange | Role, Approval | 201, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/roles/{id}/approve` | approveRoleChange | Role, Approval | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| GET | `/admin/approvals` | listApprovals | Approval | 200, 400, 401, 403, 500, 503 |
| GET | `/admin/approvals/{approvalId}` | getApproval | Approval | 200, 400, 401, 403, 404, 500, 503 |
| GET | `/health` | getHealth | Health | 200, 401, 403, 500, 503 |
| GET | `/auth/capabilities` | getAuthCapabilities | Auth | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| GET | `/auth/devices` | listOwnDevices | Auth | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/auth/devices/registration/options` | beginDeviceRegistration | Auth | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/auth/devices/registration/verify` | completeDeviceRegistration | Auth | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/auth/devices/{ref}/revoke` | revokeOwnDevice | Auth | 204, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/auth/passcode/verify` | verifyNativePinCredential | Auth | 200, 202, 400, 401, 403, 404, 409, 410, 423, 429, 500, 503 |
| POST | `/admin/customers/{customerId}/activate` | activateCustomer | Approval | 204, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/limits/default-backfill` | backfillDefaultLimits | Approval | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/accounts/{accountId}/status` | proposeAccountStatus | Approval | 201, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/account-status/{id}/approve` | decideAccountStatus | Approval | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| GET | `/admin/retention/holds` | listLegalHolds | Approval | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/retention/holds` | proposeLegalHold | Approval | 201, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/retention/holds/{id}/approve` | decideLegalHold | Approval | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| GET | `/admin/retention/policy` | getRetentionPolicy | Approval | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/retention/archive` | archiveAuditPrefix | Approval | 200, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| POST | `/admin/retention/archives/{id}/verify` | verifyAuditArchive | Approval | 204, 400, 401, 403, 404, 409, 428, 429, 500, 503 |
| GET | `/admin/users` | listStaffDirectory | Role | 200, 400, 401, 403, 429, 500, 503 |
| GET | `/customers/me/national-id` | getMyNationalId | Customer | 200, 400, 401, 403, 404, 429, 500, 503 |
| POST | `/customers/me/national-id` | replaceMyNationalId | Customer | 200, 400, 401, 403, 404, 429, 500, 503 |

## Chi tiết operation

Mô tả/status dưới đây là contract được quảng bá. Chức năng tắt theo cấu hình hoặc legacy passcode không trở thành khả dụng chỉ vì có success schema; xem current-state và controller. Unknown field được HTTP mapper từ chối.

### login

`POST /api/v1/auth/login` — Đăng nhập bằng password

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `LoginRequest`.

| HTTP | Schema response |
|---|---|
| 200 | AuthResponse |
| 202 | ChallengeRequiredResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 423 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[]`.

### loginPasscode

`POST /api/v1/auth/passcode` — Đăng nhập bằng passcode trên thiết bị tin cậy

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `PasscodeLoginRequest`.

| HTTP | Schema response |
|---|---|
| 200 | AuthResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 423 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[]`.

### loginFido

`POST /api/v1/auth/fido/verify` — Đăng nhập FIDO/WebAuthn (begin/finish)

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `inline`.

| HTTP | Schema response |
|---|---|
| 200 | AuthResponse |
| 202 | ChallengeRequiredResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 410 | Problem |
| 423 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[]`.

### verifyOtp

`POST /api/v1/auth/otp/verify` — Xác thực OTP thiết bị mới

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `OtpVerifyRequest`.

| HTTP | Schema response |
|---|---|
| 200 | AuthResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 410 | Problem |
| 423 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[]`.

### verifyStepUp

`POST /api/v1/auth/step-up/verify` — Xác thực step-up cho transfer hoặc hành động nhạy cảm

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `inline`.

| HTTP | Schema response |
|---|---|
| 200 | StepUpVerifyResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 410 | Problem |
| 423 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### logout

`POST /api/v1/auth/logout` — Logout và vô hiệu hóa session

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

| HTTP | Schema response |
|---|---|
| 204 | không body |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getSession

`GET /api/v1/auth/session` — Lấy session hiện tại

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | AuthResponse |
| 400 | Problem |
| 401 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### resendChallenge

`POST /api/v1/auth/challenges/{challengeId}/resend` — Gửi lại OTP cho challenge

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| challengeId | path | True | UUID |

| HTTP | Schema response |
|---|---|
| 202 | ChallengeRequiredResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 410 | Problem |
| 423 | Problem |
| 429 | Problem |
| 503 | Problem |

Security: `[{}, {"sessionCookie": []}, {"bearerAuth": []}]`.

### getMyProfile

`GET /api/v1/customers/me` — Hồ sơ customer hiện tại

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | CustomerProfile |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### listAccounts

`GET /api/v1/accounts` — Danh sách tài khoản của customer

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| status | query | False | AccountStatus |

| HTTP | Schema response |
|---|---|
| 200 | AccountsResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getAccount

`GET /api/v1/accounts/{accountId}` — Chi tiết tài khoản

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| accountId | path | True | ID |

| HTTP | Schema response |
|---|---|
| 200 | AccountDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getAdminCustomer

`GET /api/v1/admin/customers/{customerId}` — Hồ sơ customer đã mask cho Operations/Admin

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| customerId | path | True | ID |

| HTTP | Schema response |
|---|---|
| 200 | CustomerProfile |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getAdminCustomerAccounts

`GET /api/v1/admin/customers/{customerId}/accounts` — Danh sách tài khoản của customer cho staff

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| customerId | path | True | ID |
| status | query | False | AccountStatus |

| HTTP | Schema response |
|---|---|
| 200 | AccountsResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### resolveTransferRecipient

`POST /api/v1/transfer-recipients/resolve` — Xác minh người nhận trước chuyển tiền

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `RecipientResolveRequest`.

| HTTP | Schema response |
|---|---|
| 200 | RecipientResolveResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 413 | Problem |
| 415 | Problem |
| 422 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### assessTransferRisk

`POST /api/v1/transfer-risk-assessment` — Đánh giá advisory trước khi xác nhận chuyển tiền

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| X-Advisory-Capability | header | False | string |

Request: `application/json` → `TransferRiskAssessmentRequest`.

| HTTP | Schema response |
|---|---|
| 200 | inline |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 413 | Problem |
| 429 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### createTransfer

`POST /api/v1/transfers` — Tạo chuyển tiền nội bộ

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| Idempotency-Key | header | True | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `TransferCreateRequest`.

| HTTP | Schema response |
|---|---|
| 201 | TransferResponse |
| 202 | TransferResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 410 | Problem |
| 422 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getTransfer

`GET /api/v1/transfers/{reference}` — Trạng thái/chi tiết transfer

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| reference | path | True | Reference |

| HTTP | Schema response |
|---|---|
| 200 | TransferDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### listTransactions

`GET /api/v1/transactions` — Danh sách lịch sử giao dịch

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| customerId | query | False | ID |
| accountId | query | False | ID |
| status | query | False | TransferStatus |
| direction | query | False | Direction |
| from | query | False | Instant |
| to | query | False | Instant |
| minAmount | query | False | Money |
| maxAmount | query | False | Money |
| page | query | False | integer |
| size | query | False | integer |
| sort | query | False | string |

| HTTP | Schema response |
|---|---|
| 200 | TransactionPage |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getTransaction

`GET /api/v1/transactions/{reference}` — Chi tiết giao dịch/biên nhận

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| reference | path | True | Reference |

| HTTP | Schema response |
|---|---|
| 200 | TransactionDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getLimits

`GET /api/v1/limits` — Hạn mức hiện tại và còn lại

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| accountId | query | False | ID |

| HTTP | Schema response |
|---|---|
| 200 | LimitsResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### createLimitChange

`POST /api/v1/admin/limits` — Maker tạo yêu cầu thay đổi hạn mức

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| Idempotency-Key | header | True | string |
| X-CSRF-Token | header | False | string |
| X-Step-Up-Challenge | header | False | string |

Request: `application/json` → `LimitChangeRequest`.

| HTTP | Schema response |
|---|---|
| 201 | ApprovalSummary |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 422 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### approveLimitChange

`POST /api/v1/admin/limits/{id}/approve` — Checker duyệt/từ chối yêu cầu hạn mức

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| Idempotency-Key | header | True | string |
| X-CSRF-Token | header | False | string |
| X-Step-Up-Challenge | header | False | string |
| id | path | True | ID |

Request: `application/json` → `LimitApprovalRequest`.

| HTTP | Schema response |
|---|---|
| 200 | ApprovalDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 422 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### searchAudit

`GET /api/v1/audit` — Tra cứu audit

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| correlationId | query | False | string |
| reference | query | False | Reference |
| actorUserId | query | False | ID |
| actorType | query | False | string |
| action | query | False | string |
| entityType | query | False | string |
| entityId | query | False | string |
| outcome | query | False | AuditOutcome |
| from | query | False | Instant |
| to | query | False | Instant |
| page | query | False | integer |
| size | query | False | integer |
| sort | query | False | string |

| HTTP | Schema response |
|---|---|
| 200 | AuditPage |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### exportAudit

`GET /api/v1/audit/export` — Xuất bằng chứng audit

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| correlationId | query | False | string |
| reference | query | False | Reference |
| actorUserId | query | False | ID |
| actorType | query | False | string |
| action | query | False | string |
| entityType | query | False | string |
| entityId | query | False | string |
| outcome | query | False | AuditOutcome |
| from | query | False | Instant |
| to | query | False | Instant |
| format | query | False | string |
| maxRows | query | False | integer |

| HTTP | Schema response |
|---|---|
| 200 | string, string |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 413 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getAuditRecord

`GET /api/v1/audit/{auditId}` — Chi tiết audit record

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| auditId | path | True | ID |

| HTTP | Schema response |
|---|---|
| 200 | AuditDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### listFraudFlags

`GET /api/v1/fraud-flags` — Danh sách fraud flag

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| status | query | False | FraudFlagStatus |
| severity | query | False | FraudSeverity |
| ruleCode | query | False | string |
| reference | query | False | Reference |
| customerId | query | False | ID |
| from | query | False | Instant |
| to | query | False | Instant |
| page | query | False | integer |
| size | query | False | integer |
| sort | query | False | string |

| HTTP | Schema response |
|---|---|
| 200 | FraudFlagPage |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### reviewFraudFlag

`POST /api/v1/fraud-flags/{id}/review` — Ghi nhận quyết định review fraud flag

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| id | path | True | ID |

Request: `application/json` → `FraudReviewRequest`.

| HTTP | Schema response |
|---|---|
| 200 | FraudFlag |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### listAdvisoryAssessments

`GET /api/v1/admin/advisory-assessments` — Danh sách lịch sử đánh giá advisory Rule + SystemOne (chỉ đọc)

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| status | query | False | AdvisoryStatus |
| classifierStatus | query | False | AdvisoryClassifierStatus |
| evaluationPhase | query | False | AdvisoryEvaluationPhase |
| customerId | query | False | ID |
| assessmentId | query | False | ID |
| draftId | query | False | string |
| correlationId | query | False | string |
| transferReference | query | False | Reference |
| from | query | False | Instant |
| to | query | False | Instant |
| page | query | False | integer |
| size | query | False | integer |
| sort | query | False | string |

| HTTP | Schema response |
|---|---|
| 200 | AdvisoryAssessmentPage |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getAdvisoryAssessment

`GET /api/v1/admin/advisory-assessments/{id}` — Chi tiết truy vết đánh giá advisory Rule + SystemOne (chỉ đọc)

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| id | path | True | ID |

| HTTP | Schema response |
|---|---|
| 200 | AdvisoryAssessmentDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### createRoleChange

`POST /api/v1/admin/roles` — Maker tạo yêu cầu role/privilege

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| Idempotency-Key | header | True | string |
| X-CSRF-Token | header | False | string |
| X-Step-Up-Challenge | header | False | string |

Request: `application/json` → `RoleChangeRequest`.

| HTTP | Schema response |
|---|---|
| 201 | ApprovalSummary |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### approveRoleChange

`POST /api/v1/admin/roles/{id}/approve` — Checker duyệt/từ chối yêu cầu role/privilege

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| Idempotency-Key | header | True | string |
| X-CSRF-Token | header | False | string |
| X-Step-Up-Challenge | header | False | string |
| id | path | True | ID |

Request: `application/json` → `RoleApprovalRequest`.

| HTTP | Schema response |
|---|---|
| 200 | ApprovalDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### listApprovals

`GET /api/v1/admin/approvals` — Danh sách approval

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| requestType | query | False | ApprovalRequestType |
| status | query | False | ApprovalStatus |
| makerId | query | False | ID |
| checkerId | query | False | ID |
| from | query | False | Instant |
| to | query | False | Instant |
| page | query | False | integer |
| size | query | False | integer |
| sort | query | False | string |

| HTTP | Schema response |
|---|---|
| 200 | ApprovalPage |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getApproval

`GET /api/v1/admin/approvals/{approvalId}` — Chi tiết approval

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| approvalId | path | True | ID |

| HTTP | Schema response |
|---|---|
| 200 | ApprovalDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getHealth

`GET /api/v1/health` — Health check

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | HealthResponse |
| 401 | Problem |
| 403 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getAuthCapabilities

`GET /api/v1/auth/capabilities` — Khả năng WebAuthn của môi trường

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | AuthCapabilities |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[]`.

### listOwnDevices

`GET /api/v1/auth/devices` — Thiết bị của chính chủ phiên

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | array |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### beginDeviceRegistration

`POST /api/v1/auth/devices/registration/options` — Bắt đầu đăng ký WebAuthn

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `DeviceRegistrationName`.

| HTTP | Schema response |
|---|---|
| 200 | DeviceRegistrationOptions |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### completeDeviceRegistration

`POST /api/v1/auth/devices/registration/verify` — Xác minh attestation và tin cậy 30 ngày

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `DeviceRegistrationProof`.

| HTTP | Schema response |
|---|---|
| 200 | DeviceRegistrationReceipt |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### revokeOwnDevice

`POST /api/v1/auth/devices/{ref}/revoke` — Thu hồi thiết bị và mọi phiên gắn với thiết bị

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| ref | path | True | string |

| HTTP | Schema response |
|---|---|
| 204 | không body |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### verifyNativePinCredential

`POST /api/v1/auth/passcode/verify` — WebAuthn được mở bằng PIN/sinh trắc hệ điều hành

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `inline`.

| HTTP | Schema response |
|---|---|
| 200 | AuthResponse |
| 202 | ChallengeRequiredResponse |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 410 | Problem |
| 423 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[]`.

### activateCustomer

`POST /api/v1/admin/customers/{customerId}/activate` — Kích hoạt khách hàng và cấp hạn mức mặc định nguyên tử

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| customerId | path | True | ID |

| HTTP | Schema response |
|---|---|
| 204 | không body |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### backfillDefaultLimits

`POST /api/v1/admin/limits/default-backfill` — Preview/apply hạn mức mặc định theo batch có giới hạn

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `DefaultLimitBackfillRequest`.

| HTTP | Schema response |
|---|---|
| 200 | DefaultLimitBackfillResult |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### proposeAccountStatus

`POST /api/v1/admin/accounts/{accountId}/status` — Đề nghị khóa, mở khóa hoặc đóng tài khoản qua maker-checker

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| accountId | path | True | ID |
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| Idempotency-Key | header | True | string |
| X-Step-Up-Challenge | header | False | string |

Request: `application/json` → `AccountStatusChangeRequest`.

| HTTP | Schema response |
|---|---|
| 201 | ApprovalSummary |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### decideAccountStatus

`POST /api/v1/admin/account-status/{id}/approve` — Checker duyệt/từ chối thay đổi trạng thái tài khoản

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| id | path | True | ID |
| Idempotency-Key | header | True | string |
| X-Step-Up-Challenge | header | False | string |

Request: `application/json` → `LimitApprovalRequest`.

| HTTP | Schema response |
|---|---|
| 200 | ApprovalDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### listLegalHolds

`GET /api/v1/admin/retention/holds` — Danh sách legal hold

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | array |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### proposeLegalHold

`POST /api/v1/admin/retention/holds` — Đề nghị đặt/gỡ legal hold qua maker-checker

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| Idempotency-Key | header | True | string |
| X-Step-Up-Challenge | header | False | string |

Request: `application/json` → `RetentionHoldRequest`.

| HTTP | Schema response |
|---|---|
| 201 | ApprovalSummary |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### decideLegalHold

`POST /api/v1/admin/retention/holds/{id}/approve` — Checker duyệt/từ chối legal hold

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| id | path | True | ID |
| Idempotency-Key | header | True | string |
| X-Step-Up-Challenge | header | False | string |

Request: `application/json` → `LimitApprovalRequest`.

| HTTP | Schema response |
|---|---|
| 200 | ApprovalDetail |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getRetentionPolicy

`GET /api/v1/admin/retention/policy` — Chính sách retention MVP bất biến

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | RetentionPolicy |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### archiveAuditPrefix

`POST /api/v1/admin/retention/archive` — Archive bản sao audit mã hóa

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | RetentionArchiveResult |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### verifyAuditArchive

`POST /api/v1/admin/retention/archives/{id}/verify` — Kiểm định lại archive và manifest

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |
| id | path | True | string |

| HTTP | Schema response |
|---|---|
| 204 | không body |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 409 | Problem |
| 428 | StepUpProblem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### listStaffDirectory

`GET /api/v1/admin/users` — Eligible staff targets without PII

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| after | query | False | string |
| size | query | False | integer |

| HTTP | Schema response |
|---|---|
| 200 | StaffDirectoryPage |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### getMyNationalId

`GET /api/v1/customers/me/national-id` — Read own masked national ID

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |

| HTTP | Schema response |
|---|---|
| 200 | NationalIdView |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

### replaceMyNationalId

`POST /api/v1/customers/me/national-id` — Replace own encrypted national ID with recent MFA and atomic C2

| Tham số | Vị trí | Bắt buộc | Schema |
|---|---|---|---|
| X-Correlation-ID | header | False | string |
| X-CSRF-Token | header | False | string |

Request: `application/json` → `NationalIdRequest`.

| HTTP | Schema response |
|---|---|
| 200 | NationalIdView |
| 400 | Problem |
| 401 | Problem |
| 403 | Problem |
| 404 | Problem |
| 429 | Problem |
| 500 | Problem |
| 503 | Problem |

Security: `[{"sessionCookie": []}, {"bearerAuth": []}]`.

## ErrorCode (48)

`AUTH_INVALID_CREDENTIALS`, `AUTH_ACCOUNT_LOCKED`, `AUTH_SESSION_EXPIRED`, `AUTH_REAUTH_REQUIRED`, `AUTH_FORBIDDEN`, `AUTH_DEVICE_NOT_TRUSTED`, `AUTH_CHALLENGE_NOT_FOUND`, `AUTH_CHALLENGE_EXPIRED`, `AUTH_CHALLENGE_LOCKED`, `AUTH_OTP_INVALID`, `AUTH_OTP_EXPIRED`, `STEP_UP_REQUIRED`, `STEP_UP_CHALLENGE_MISMATCH`, `OTP_DISPATCH_FAILED`, `VALIDATION_ERROR`, `MALFORMED_REQUEST`, `UNSUPPORTED_MEDIA_TYPE`, `REQUEST_TOO_LARGE`, `METHOD_NOT_ALLOWED`, `NOT_FOUND`, `RATE_LIMITED`, `ACCOUNT_NOT_FOUND`, `RECIPIENT_UNAVAILABLE`, `ACCOUNT_INACTIVE`, `INSUFFICIENT_BALANCE`, `LIMIT_EXCEEDED`, `LIMIT_OUT_OF_POLICY`, `TRANSFER_NOT_FOUND`, `TRANSFER_FAILED`, `FRAUD_BLOCKED`, `FRAUD_FLAG_NOT_FOUND`, `FRAUD_FLAG_ALREADY_CLOSED`, `INVALID_STATE_TRANSITION`, `CUSTOMER_NOT_FOUND`, `AUDIT_NOT_FOUND`, `EXPORT_TOO_LARGE`, `IDEMPOTENCY_CONFLICT`, `IDEMPOTENCY_IN_PROGRESS`, `APPROVAL_NOT_FOUND`, `APPROVAL_ALREADY_DECIDED`, `ROLE_CONFLICT`, `ROLE_NOT_FOUND`, `USER_NOT_FOUND`, `LEGAL_HOLD_ACTIVE`, `AUDIT_WRITE_FAILED`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`, `GATEWAY_TIMEOUT`.

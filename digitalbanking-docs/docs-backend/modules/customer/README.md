# customer

Với POST Transfer và key mới, Customer INACTIVE nhận 403 trước preflight account. Request có key đã tồn tại đi theo phân loại idempotency. CustomerQuery tiếp tục cung cấp snapshot cho các consumer. [BE-INT-05](../../workofteam/integration%20modules/BE-INT-05.md)

[BE-INT-03](../../workofteam/integration%20modules/BE-INT-03.md) xác minh Customer self và hồ sơ staff đã mask trên PostgreSQL. Staff exact-ID theo DEC-INT-008 cho single-bank MVP. Deny sau xác thực nối với Audit C3 theo DEC-INT-009.

> Baseline thiết kế `dev2@56210cc` (16/11/2026); BE-CUS-IMP-01/02/03 đã có implementation và PostgreSQL evidence trên branch `datht-backend-rework`.

- [Thiết kế chi tiết và phụ thuộc](design.md)
- [Task breakdown và checklist](tasks/README.md)
- [BE-CUS-IMP-01 — Flyway migration `banking.customer`](BE-CUS-IMP-01.md)
- [BE-CUS-IMP-02 — JPA entity, repository và PostgreSQL mapping](BE-CUS-IMP-02.md)
- [BE-CUS-IMP-03 — AES-GCM encrypted PII và masking dùng Common](BE-CUS-IMP-03.md)
- [BE-CUS-IMP-04 — CustomerQuery public API + immutable minimal DTO](BE-CUS-IMP-04.md)
- [BE-CUS-IMP-05 — GET /api/v1/customers/me + Customer Profile Service](BE-CUS-IMP-05.md)
- [BE-CUS-IMP-06 — Staff GET /api/v1/admin/customers/{customerId} (PARTIAL)](BE-CUS-IMP-06.md)
- [BE-CUS-IMP-07 — Identity/Account/Admin/Audit integration (PARTIAL)](BE-CUS-IMP-07.md)
- [BE-CUS-IMP-08 — Security/API/Database regression và evidence (PARTIAL)](BE-CUS-IMP-08.md)
- [BE-CUS-IMP-09 — Provision/create/update/status contract gate (BLOCKED)](BE-CUS-IMP-09.md)
- [BE-CUS-IMP-10 — Staff search/full-PII contract gate (P2 BLOCKED)](BE-CUS-IMP-10.md)

Customer sở hữu `banking.customer`, PII hồ sơ và masked customer projection. Identity giữ authentication; Account giữ account/ownership; Admin giữ staff authorization; Audit giữ audit event. Flyway V5, JPA, AES-GCM/masking, `CustomerQuery.findByUserId`, self API và staff API đã có. BE-CUS-IMP-07 xác minh Identity session/RBAC thật từ HTTP tới PostgreSQL, chống client giả role/permission, C3 audit có actor/target/outcome/correlation/request ID, failure policy và ArchUnit boundary. Main đã có Account runtime, staff read scope và durable AuditModuleApi/audit_log. Blocker thiếu-code của snapshot IMP-07 đã được phần tích hợp thay thế; public create/onboarding và KYC không tự được mở rộng từ đó. `_overview/02-customer.md` còn xung đột CIF/KYC/national ID/status với `docs-common/04`; không tự bổ sung (IMP-04 bỏ `kycStatus` theo DEC-CUS-003). BE-CUS-IMP-09 giữ **BLOCKED** vì chưa có Customer write API/authorization/C2 audit/idempotency/status-transition contract; primitive create/owner-update nội bộ đã được regression test, không được coi là production workflow.


## FINAL 05/12/2026

CustomerPiiService.create(ACTIVE) và CustomerLifecycle.activate đồng bộ default+C2; CustomerActivationPolicy do Limit implement. Có REST Admin activate, recent MFA và CUSTOMER_MANAGE; test fault rollback/atomicity/concurrency ở FINAL-FIX.

Hợp đồng/quyết định: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Evidence: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]]. Không có human sign-off hoặc merge/publish.


## GO-LIVE — 05/12/2026

GO-LIVE / DEC-GOLIVE-002: Auditor được CUSTOMER_READ cho masked exact-ID theo SRS; Operations/Admin/Auditor cùng single-bank read scope, không full PII. Khách hàng và snapshot trộn CUSTOMER/staff vẫn bị chặn. Search phone/name ngoài phạm vi release đầu, thay các open issue chờ quyền search; không tạo bulk lookup PII.


## GO-LIVE extension — 05/12/2026

DEC-GOLIVE-002/003 thay phần BLOCKED lịch sử liên quan Auditor/CCCD: Auditor CUSTOMER_READ chỉ masked exact-ID; V32 bổ sung national_id_enc tùy chọn, GET/POST self qua provider Common AES-GCM AAD owner/field và C2 nguyên tử. Không backfill giả/search/KYC/CIF. `CustomerNationalIdPostgreSqlIntegrationTest` dùng banking_app thật: owner/role/CSRF/fresh MFA, ciphertext/mask, audit rollback, corruption và row-swap. Gate national-id-02 đạt105/105 (gồm crypto/architecture); browser/full-release vẫn chờ gate cuối. Contract ở Modules contract và OpenAPI hiện hành.

## DEC-SELF-FULL-NUMBERS-20261212 — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage.

Implementation FE-02-01-SELF-FULL-NUMBERS: CustomerProfileController chỉ role CUSTOMER self → CustomerProfileService.getMyProfileWithPhone → requireOwned rồi giải mã, OwnerCustomerProfileResponse bọc masked DTO với JsonUnwrapped; staff DTO/service không thêm phone. AccountController list/self detail → OwnerAccountReadService: gọi AccountAccessService trước; port JdbcOwnerAccountNumbers truy vấn account_no_enc theo customer_id và tập account_id đã xác thực, giải mã+kiểm định dạng/last4, thiếu hàng/crypto lỗi fail-closed. Owner HTTP DTO bọc masked AccountSummary/Detail; AccountQuery/customer.api/AccountRef không chứa trường đầy đủ. DTO/application wrappers redacted toString. Không migration, không thay permission hay tiền/OTP. Không ghi owner BE/Security đã duyệt từ chốt người dùng.

Phiếu: docs-frontend/evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md. Các evidence cũ thuộc revision gốc, không chứng minh bản sửa mới.

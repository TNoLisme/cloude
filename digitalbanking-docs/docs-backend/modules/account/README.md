# Account module

[BE-INT-03](../../workofteam/integration%20modules/BE-INT-03.md) xác minh cả ba route đọc Account. Staff được đọc exact ID theo role và `ACCOUNT_READ`. Staff list trả 404 cho Customer vắng và 200 với items rỗng cho Customer tồn tại chưa có tài khoản. `owner.status` lấy từ CustomerQuery và `owner.fullName` là chênh lệch OpenAPI còn ghi nhận.

Trạng thái: **Schema `V8` VERIFIED (BE-ACC-02) + read/crypto/repository COMPLETED (BE-ACC-03) + read/ownership/resolve COMPLETED (BE-ACC-04) + REST/security COMPLETED (BE-ACC-05) + ASC row lock COMPLETED (BE-ACC-06) + conditional debit/credit + rollback COMPLETED (BE-ACC-07) + staff list PARTIAL (BE-ACC-09) + PostgreSQL concurrency/security/failure tests COMPLETED (BE-ACC-11) + evidence/handoff COMPLETED (BE-ACC-12)**, baseline `07188e9` (18/11/2026). Bảng `banking.account` có migration canonical; Account có entity/crypto/blind index/read service, REST `GET /api/v1/accounts[/{id}]` và `GET /api/v1/admin/customers/{customerId}/accounts`, pessimistic row lock `ORDER BY account_id FOR UPDATE` và money path conditional debit/credit trong T2 (`AccountBalanceService`, rollback same-transaction); consumer T2 thật (Transfer/Ledger) đã chạy trong context BE-INT-06; opening provenance/reconciliation BLOCKED (BE-ACC-10). Account suite **128/128 PASS** trên PostgreSQL 16; full `clean build --max-workers=1` **PASS 1244/1244** (8m20s) — xem [BE-ACC-12](BE-ACC-12.md).

- [BE-ACC-01 — Resolve schema/API/ports & open decisions](BE-ACC-01.md)
- [BE-ACC-02 — Flyway schema, constraints & indexes](BE-ACC-02.md)
- [BE-ACC-03 — Entity / Crypto / Blind index / Repository](BE-ACC-03.md)
- [BE-ACC-04 — Account Read / Ownership / Resolve](BE-ACC-04.md)
- [BE-ACC-05 — GET Account APIs + security/C3](BE-ACC-05.md)
- [BE-ACC-06 — ASC row lock FOR UPDATE](BE-ACC-06.md)
- [BE-ACC-07 — Conditional debit/credit và rollback](BE-ACC-07.md)
- [BE-ACC-09 — Staff-scoped list `API-ADM-02`](BE-ACC-09.md) — PARTIAL
- [BE-ACC-10 — Opening provenance/reconciliation](BE-ACC-10.md) — BLOCKED
- [BE-ACC-11 — PostgreSQL concurrency, security & failure tests](BE-ACC-11.md) — COMPLETED (Account scope)
- [BE-ACC-12 — Verification evidence & handoff](BE-ACC-12.md) — COMPLETED
- [BE-ACC-DOC-01 — Kế hoạch triển khai và phân rã công việc](BE-ACC-DOC-01.md)
- [Task checklist](tasks/README.md)
- [Module overview](../_overview/03-account.md)
- Nguồn chuẩn: `docs-common/03. SRS.md`, `04. Database design & analysis.md` §4.3.1, `07. API contracts.md` §8.2, `design/02. consistency-concurrency.md`, `design/05. Modules contract.md` §7, OpenAPI.

Đã chốt tại BE-ACC-01: status `ACTIVE|LOCKED|CLOSED` (không `FROZEN`), ID `BIGINT` (không UUID), không có `account_type` trong MVP, balance `NUMERIC(19,2)`, chỉ 3 operation GET, port `account.api.AccountQuery`/`AccountBalance` với transaction expectation rõ ràng. BE-ACC-02 đã tạo schema: `V8__create_account_table.sql` (12 cột, PK/FK RESTRICT/unique blind index/8 CHECK/4 index) chạy sạch trên PostgreSQL 16 fresh + upgrade từ `V7` — chi tiết [BE-ACC-02](BE-ACC-02.md). BE-ACC-03 đã hiện thực `AccountEntity`/`AccountJpaRepository`/`AccountReadPort`, crypto AES-256-GCM + HMAC-SHA256 blind index qua Common, normalize strict `^[0-9]{6,20}$` và test PostgreSQL 16 — chi tiết [BE-ACC-03](BE-ACC-03.md). BE-ACC-04 đã hiện thực `AccountQueryService` (find/resolve/view/ownership) và `AccountAccessService` (userId→customer self read) với 403 + C3, 404 không audit — chi tiết [BE-ACC-04](BE-ACC-04.md). REST adapter `API-ACC-01/02` có runtime với 401/403/404/400 + C3 metric (BE-ACC-05 tại revision gốc; main đã có durable C3/single-bank scope, owner projection theo schema hiện hành); row lock `FOR UPDATE` có PostgreSQL 16 concurrency evidence (BE-ACC-06). Conditional debit/credit + rollback (BE-ACC-07) đã có runtime với PostgreSQL 16 concurrency/rollback evidence; BE-INT-06 ghép thật Account với Transfer/Ledger. Entry point `findAndLockTransferAccounts` và `creditUnderSavepoint` trả empty cho trường hợp thiếu row và credit 0 row tương ứng. Các caller cũ giữ cách báo lỗi hiện có. [Kiểm chứng](../../workofteam/integration%20modules/BE-INT-06-verification.md) Phần còn ngoài phạm vi là chính sách sinh số tài khoản/public provisioning và opening-balance provenance. StaffCustomerDetailService/CustomerPiiService, staff scope/durable C3 và status transition+C2(V33) đã có; `getCustomerView` là tên draft, không phải method CustomerQuery runtime — xem [decision register](BE-ACC-01.md#e-decision-register).


## GO-LIVE / DEC-GOLIVE-001, V33

Status transition+C2 đã được hiện thực bằng AccountStatusCommand (JDK-only API), AccountStatusService/JdbcAccountStatusStore và canonical Admin AccountStatusProposalService/ApprovalDecisionService. Operations/Admin+ACCOUNT_MANAGE, checker độc lập+CHECKER, OTP proposal/decision, idempotency. ACTIVE↔LOCKED; closure chỉ hai balances0, CLOSED terminal; status_version riêng chống stale/ABA. Row lock serialize với T2; rollback proof/approval/account/idempotency khi C2 lỗi. Contract hiện hành ở Modules contract/OpenAPI; các BLOCKED lịch sử về status transition được thay bằng implementation này, opening/provisioning ngoài phạm vi vẫn không được tự mở. Gate account-status-04:70/70 (lifecycle/architecture/migration/domain/OpenAPI), full release/browser còn chờ gate cuối. Admin failure attempts/recovery read-only/metric allowlist gồm RETENTION_HOLD và ACCOUNT_STATUS_CHANGE, không tự apply pending request.

## DEC-SELF-FULL-NUMBERS-20261212 — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage.

Implementation FE-02-01-SELF-FULL-NUMBERS: CustomerProfileController chỉ role CUSTOMER self → CustomerProfileService.getMyProfileWithPhone → requireOwned rồi giải mã, OwnerCustomerProfileResponse bọc masked DTO với JsonUnwrapped; staff DTO/service không thêm phone. AccountController list/self detail → OwnerAccountReadService: gọi AccountAccessService trước; port JdbcOwnerAccountNumbers truy vấn account_no_enc theo customer_id và tập account_id đã xác thực, giải mã+kiểm định dạng/last4, thiếu hàng/crypto lỗi fail-closed. Owner HTTP DTO bọc masked AccountSummary/Detail; AccountQuery/customer.api/AccountRef không chứa trường đầy đủ. DTO/application wrappers redacted toString. Không migration, không thay permission hay tiền/OTP. Không ghi owner BE/Security đã duyệt từ chốt người dùng.

Phiếu: docs-frontend/evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md. Các evidence cũ thuộc revision gốc, không chứng minh bản sửa mới.

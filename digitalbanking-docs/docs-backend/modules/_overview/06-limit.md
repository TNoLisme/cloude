# Module 06: `limit` — Tóm tắt & Công việc Thực thi

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-SUM-06`
> **Phiên bản:** 1.1
> **Ngày cập nhật:** 12/12/2026 (đối chiếu main; số test gốc giữ theo report lịch sử)
> **Module:** `com.simulatedbank.banking.limit`
> **Owner chính:** **Vũ** (Phối hợp: Phương — `ledger`, Đạt — `admin`, Thắng — FE)
> **Mốc tập trung:** **Tuần 4 – Tuần 5 (W4–W5)** theo `10 Master timelines.md`
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/03. SRS.md]] (FR-016, FR-031), [[digitalbanking-docs/docs-common/04. Database design & analysis.md]] (§4.5), [[digitalbanking-docs/docs-common/06. System architecture.md]] (§6.2, §8.3), [[digitalbanking-docs/docs-common/07. API contracts.md]] (§8.5, §8.8), [[digitalbanking-docs/docs-common/design/02. consistency-concurrency.md]] (§5.3, §7, Phụ lục A), [[digitalbanking-docs/docs-common/design/05. Modules contract.md]] (§10, §13.4), [[DECISIONS.md]] (`DEC-TRF-001/002/008/009/015`)

---

## 1. Mục tiêu và Phạm vi Trách nhiệm

Module `limit` quản lý cấu hình hạn mức chuyển tiền theo CUSTOMER và ACCOUNT tùy chọn (không có GLOBAL trong schema/runtime), cung cấp cơ chế khóa bảo vệ mức khách hàng (`Customer Step-Up Guard`) và giữ chỗ hạn mức (`limit_transfer_reservation`) cho các giao dịch đang xử lý (`PENDING`), theo dõi bộ đếm hạn mức đã sử dụng trong ngày (`limit_usage` theo múi giờ ngân hàng `Asia/Ho_Chi_Minh`) và thực thi khóa bi quan + kiểm tra hạn mức từng giao dịch (`per_transaction_limit`) lẫn hạn mức ngày (`daily_limit`) bên trong giao dịch `T2`.

---

## 2. Dữ liệu Sở hữu Độc quyền (`Write-Owner` trong Schema `banking`)

Module `limit` sở hữu độc quyền các bảng hạn mức và giữ chỗ (`04. Database design & analysis.md` §4.5, migrations V9/V12/V20, default provisioning V28):

| Bảng | Cột & Ràng buộc Trọng tâm | Quy tắc & Bất biến |
|---|---|---|
| **`banking.limit_config`** | `limit_id`, `customer_id NOT NULL`, `account_id NULL`, `per_transaction_limit`, `daily_limit`, currency VND, effective range, version, `approval_id`, created/approved metadata; status `PENDING_APPROVAL/ACTIVE/SUPERSEDED/REJECTED` | Unique ACTIVE CUSTOMER khi account_id NULL hoặc ACCOUNT khi có account; maker khác checker; ACCOUNT không thay CUSTOMER mà áp giới hạn chặt hơn. |
| **`banking.limit_usage`** | `usage_id`, `customer_id`, `account_id NULL`, `usage_date`, currency VND, `used_amount >= 0`, `transfer_count >= 0`, updated_at | Hai partial unique theo customer/ngày (account NULL) hoặc account/ngày; ngày theo business zone. |
| **`banking.limit_transfer_reservation`** | PK `transfer_id`; composite FK gắn customer/source/amount/currency/createdAt với transfer; `gate_at`, `t1_date`, `policy_version`, state `PENDING/SETTLED/RELEASED`, terminal_at/date, effect_count | T1 tạo PENDING; chỉ một lần sang terminal. `limit_transfer_usage_effect` PK `(transfer_id, scope)` lưu config/usage/version/amount/count snapshot; COMPLETED 1–2 effect, FAILED 0. |

---

## 3. Hợp đồng REST API Phụ trách (`07. API contracts.md` §8.5, §8.8)

| Mã API | Method & Path | Quyền truy cập | Hành vi cốt lõi |
|---|---|---|---|
| `API-LIM-01` | `GET /api/v1/limits` | `CUSTOMER` (`LIMIT_READ_SELF`) | Trả về hạn mức hiệu lực hiện tại (từng lần và theo ngày), tổng số tiền đã chuyển trong ngày hôm nay (`usedToday`) và hạn mức ngày còn lại (`remainingDaily`). |
| `API-LIM-02`<br>`API-LIM-03` | `POST /api/v1/admin/limits`<br>`POST /api/v1/admin/limits/{id}/approve` | Maker: `OPERATIONS` (`LIMIT_MAKER`) hoặc `ADMIN` (`LIMIT_MANAGE`)<br>Checker: `OPERATIONS`/`ADMIN` có quyền tương ứng + đặc quyền **`CHECKER`** | Luồng Maker-Checker đề xuất và phê duyệt thay đổi cấu hình hạn mức (được điều phối qua `approval_request` của module `admin` theo `07` §3.4 & §8.8). |

---

## 4. Hợp đồng Giao tiếp Nội bộ (`Internal Ports` — `design/05` §10, §13.4)

### 4.1. Ports cung cấp cho các module khác gọi (`limit.api.TransferLimits`)
- **Nhóm Step-Up Guard & Reservation (`DEC-TRF-008`, `DEC-TRF-015` — được gọi bởi `transfer` ở `T0`, `T1`, `T2` và `Recovery`):**
  - `lockStepUpGuard(customerId)` (`TRFC-LI-04`, `JOIN`): Khóa tuần tự hóa mức khách hàng (`Customer Step-Up Guard` — bước 1 trong thứ tự khóa toàn cục `DEC-TRF-008`).
  - `evaluateStepUpUnderGuard(guard, sourceAccountId, amount, currency, policy)` (`TRFC-LI-04`, `JOIN`): Đọc tổng `COMPLETED` trong ngày nghiệp vụ hiện tại cộng **toàn bộ** `limit_transfer_reservation` đang `PENDING` (kể cả từ ngày trước) cộng `amount` của lệnh mới để quyết định `CHALLENGE_REQUIRED` (`amount >= 10.000.000 VND` hoặc tổng dự kiến `> 20.000.000 VND`) hay `MAY_CREATE_INTENT`.
  - `reserveForPendingTransfer(guard, transferLink, decision)` (`TRFC-LI-05`, `JOIN T1`): Tạo bản ghi `limit_transfer_reservation (state = 'PENDING')` trong cùng giao dịch `T1`.
  - `settleOrReleaseReservation(guard, reservation, outcome, terminalAt, businessDate, completion)` (`TRFC-LI-06`, `JOIN T2` / `Recovery`): Khi `COMPLETED`, chuyển reservation sang `SETTLED` và cộng dồn vào `limit_usage` của ngày nghiệp vụ kết thúc (`terminal_at`) **đúng một lần** (không gọi chồng `incrementUsage` gây cộng kép — `DEC-TRF-009`); khi `FAILED`, chuyển reservation sang `RELEASED` mà không tăng `limit_usage`.
  - `findSettlementEvidence(guard, reservation, RecoveryActor.SYSTEM)` (`TRFC-LI-07`, `R` trong `Recovery`): Trả về bằng chứng trạng thái reservation/settlement phục vụ đối soát phục hồi `TransferRecoveryJob` (`DEC-TRF-006`).
- **Nhóm Kiểm tra Hạn mức trong `T2` & Quản trị Cấu hình:**
  - `getUsageSnapshot(customerId, accountId, asOf, businessDate)` (`R`): Đọc nhanh hạn mức và mức đã dùng cho `GET /api/v1/limits` và bước kiểm tra sơ bộ.
  - `lockAndCheck(guard, reservation, terminalAt, businessDate)` (`TRFC-LI-02`, `JOIN T2`): Upsert khởi tạo 2 dòng `limit_usage` (`CUSTOMER` và `ACCOUNT`) với `ON CONFLICT DO NOTHING` (`design/02` Pattern A.4), khóa bi quan theo thứ tự cố định **`CUSTOMER` trước, `ACCOUNT` sau** (`FOR UPDATE` — Pattern A.5), đọc cấu hình `ACTIVE` nhất quán và kiểm tra `amount <= per_transaction_limit` cùng `used_amount + amount <= daily_limit` (`DEC-TRF-009`).
  - `LimitChanges.prepare(Proposal)` / `approve(approvalId, checkerId, expectedCurrentVersion)` / `reject(approvalId, checkerId)` (`JOIN approval TX`): Được gọi bởi `admin` khi Checker phê duyệt `LIMIT_CHANGE`; chuyển bản ghi `ACTIVE` hiện tại sang `SUPERSEDED` và chèn bản ghi `ACTIVE` mới (`version = old + 1`) trong cùng giao dịch phê duyệt.

---

## 5. Danh sách Công việc Cần Triển khai & Viết Thiết kế Chi tiết

1. [x] Có V9 Limit config, V12 usage/grants, V20 reservation/effect và V28 default provisioning; chỉ CUSTOMER/ACCOUNT, không fallback GLOBAL.
2. [x] TransferLimits guard, step-up, reservation/settlement và recovery evidence đã có provider thật; reservation PENDING, không ACTIVE.
3. [x] JdbcLimitTransferStore và LimitChanges đã ghép Admin/Transfer; khóa CUSTOMER trước ACCOUNT, không tăng usage hai lần.
4. [x] Có PostgreSQL integration/concurrency suites cho money/limit/step-up; số test và mức nghiệm thu theo report đúng revision, không suy D5 từ test thành phần.

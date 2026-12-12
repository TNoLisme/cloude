# Module 02: `customer` — Tóm tắt & Công việc Thực thi

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-SUM-02`
> **Phiên bản:** 1.1
> **Ngày cập nhật:** 12/12/2026 (số test component giữ theo report gốc)
> **Module:** `com.simulatedbank.banking.customer`
> **Owner chính:** **Đạt** (Phối hợp: Thắng — FE, Phương — `common`, Thịnh — `notification` & `audit`)
> **Mốc tập trung:** **Tuần 3 (W3)** theo `10 Master timelines.md`
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/03. SRS.md]] (FR-008..011, FR-039), [[digitalbanking-docs/docs-common/04. Database design & analysis.md]] (§4.2.2), [[digitalbanking-docs/docs-common/06. System architecture.md]] (§6.2), [[digitalbanking-docs/docs-common/07. API contracts.md]] (§8.2, §8.8), [[digitalbanking-docs/docs-common/design/04. security.md]] (§6, §7), [[digitalbanking-docs/docs-common/design/05. Modules contract.md]] (§6), [[DECISIONS.md]] (`DEC-DOC-001`, `DEC-TRF-011`)

---

## 1. Mục tiêu và Phạm vi Trách nhiệm

Module `customer` quản lý họ tên, CCCD tùy chọn, số điện thoại/email và trạng thái hồ sơ `ACTIVE`/`INACTIVE`. Schema hiện hành không có CIF hoặc `kyc_status`; không dùng các thuộc tính đó làm điều kiện chuyển tiền. Module cưỡng chế các quy tắc bảo vệ dữ liệu định danh cá nhân (mã hóa `AES-256-GCM` và che dấu PII khi hiển thị; không có blind index CCCD/contact).

---

## 2. Dữ liệu Sở hữu Độc quyền (`Write-Owner` trong Schema `banking`)

Module `customer` sở hữu độc quyền bảng **`banking.customer`** (`04. Database design & analysis.md` §4.2.2, migration `V5`, bổ sung consent tại `V22` và CCCD tùy chọn tại `V32`):

| Cột chính | Kiểu & Ràng buộc | Quy tắc Nghiệp vụ & Bảo mật |
|---|---|---|
| `customer_id` | `BIGINT GENERATED ALWAYS AS IDENTITY PK` | Định danh nội bộ duy nhất của khách hàng. |
| `user_id` | `BIGINT UNIQUE NOT NULL FK -> app_user` | Liên kết 1-1 với tài khoản đăng nhập có `user_type = 'CUSTOMER'`. |
| `cif_no` | Không có trong schema/runtime | Không tạo CIF hoặc nhận CIF từ client để suy phạm vi khách hàng. |
| `full_name_enc` | `BYTEA NOT NULL` | Họ và tên khách hàng được mã hóa bằng **`AES-256-GCM`** qua `PiiCryptoService` (dữ liệu synthetic theo `NFR-032`). |
| `national_id_enc` | `BYTEA NULL`, V32 | CCCD tùy chọn, AES-GCM; self-service đọc/thay thế tại `/customers/me/national-id`, không đưa bản rõ vào hồ sơ chung. |
| `national_id_hash` | Không có trong schema/runtime | Không có unique/blind-index CCCD hoặc workflow dò trùng CCCD trong bản chốt. |
| `national_id_last4` | Không có cột lưu riêng | Giá trị masked được dựng từ dữ liệu giải mã trong scope được phép. |
| `phone_enc` | `BYTEA NULL` | Số điện thoại mã hóa; schema không có `phone_hash`/`phone_last3`. `transfer_sms_allowed BOOLEAN NOT NULL DEFAULT FALSE` kiểm soát SMS kết quả, tách khỏi OTP. |
| `email_enc` | `BYTEA NULL` | Email mã hóa; schema không có `email_hash`/`email_masked`, response dựng giá trị che dấu. |
| `kyc_status` | Không có trong schema/runtime | KYC workflow ngoài phạm vi; Transfer kiểm Customer ACTIVE theo DEC-INT-013, không đọc KYC giả định. |
| `status` | `VARCHAR(16) NOT NULL`, `ACTIVE`/`INACTIVE` | CustomerQuery trả cả trạng thái INACTIVE; Transfer áp eligibility, không tự tạo hoặc kích hoạt hồ sơ khi query. |

---

## 3. Hợp đồng REST API Phụ trách (`07. API contracts.md` §8.2, §8.8)

| Mã API | Method & Path | Quyền truy cập | Hành vi cốt lõi |
|---|---|---|---|
| `API-CUS-01` | `GET /api/v1/customers/me` | CUSTOMER self (`ACCOUNT_READ_SELF`) | OwnerCustomerProfile: fullName/phone chính chủ đầy đủ (phone nullable), giữ phoneMasked/emailMasked; CCCD theo API riêng vẫn masked. DEC-SELF-FULL-NUMBERS-20261212, no-store, không OTP riêng khi xem; staff không có field phone. |
| `API-ADM-01` | `GET /api/v1/admin/customers/{customerId}` | `OPERATIONS`, `ADMIN`, `AUDITOR` (`CUSTOMER_READ`) | Nhân viên vận hành/quản trị/kiểm toán tra cứu thông tin hồ sơ khách hàng đã che dấu PII phục vụ hỗ trợ và đối soát (`DEC-ID-001`). Nếu `CUSTOMER` gọi vào endpoint này $\rightarrow$ trả về `403 AUTH_FORBIDDEN` + ghi audit `SECURITY_ACCESS_DENIED` (`C3`). |

---

## 4. Hợp đồng Giao tiếp Nội bộ (`Internal Ports` — `design/05` §6)

### 4.1. Ports cung cấp cho các module khác gọi (`customer.api.CustomerQuery`)
- **`findByUserId(long userId) -> Optional<CustomerIdentity>`** *(Được gọi bởi `identity`, `account`)*:
  - Trả về snapshot tối thiểu `CustomerIdentity(customerId, userId, status)` mà không giải mã PII.
- **`CustomerProfileService` / `StaffCustomerDetailService`** *(Được gọi bởi `account`, `admin`)*:
  - Trả về hồ sơ khách hàng đã che dấu PII theo đúng quyền và phạm vi truy cập.
- **`CustomerDeliveryContact.forOtpUser(userId)` / `forTransferOutcome(customerId)`** *(Được gọi bởi `notification` ở pha `T3` và `identity` khi gửi OTP sau khi commit — `DEC-TRF-011`)*:
  - Giải mã `phone_enc` hoặc `email_enc` trong bộ nhớ tạm thời ngay tại thời điểm gửi thông báo/OTP; tuyệt đối không lưu bản rõ vào bảng `notification` hoặc ghi ra log.

### 4.2. Ports của module khác mà `customer` cần gọi
- **`PiiCryptoService`, `HmacService`, `PiiMaskingUtils`** (của module `common`): Mã hóa/giải mã `*_enc`, tính blind index `*_hash` và định dạng chuỗi che dấu.
- **`AuditModuleApi`** (của module `audit`): Ghi nhận `SECURITY_ACCESS_DENIED` (`C3`) khi phát hiện truy cập trái phép.

---

## 5. Danh sách Công việc Cần Triển khai & Viết Thiết kế Chi tiết

1. [x] Có migration V5/V22/V32, entity/repository và mã hóa PII; CCCD là optional, không có blind index CCCD/phone/email.
2. [x] Có CustomerQuery (`findByUserId`, `findByCustomerId`), CustomerDeliveryContact và RecipientNameQuery; các application services cung cấp hồ sơ masked.
3. [x] Có self/staff profile và customer-account read; activation gắn default Limit, CCCD self-service theo OpenAPI hiện hành.
4. [x] Có kiểm thử PostgreSQL/PII/IDOR cho AC-023, AC-024, CT-API-017 trong source; xem kết quả mới theo revision tại report rà soát, không dùng số test lịch sử làm nghiệm thu hiện tại.

# BE-AUD-01 — Đặc tả Audit Writer và Internal Port

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-AUDIT-01` (`Task: BE-AUD-01`)
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Đặc tả ghi nhật ký bắt buộc và xử lý lỗi. Xem [chỉ mục Audit](../README.md) và [kiểm chứng tích hợp T2](../../../workofteam/integration%20modules/BE-INT-07-verification.md).
> **Owner:** Thịnh · **Reviewer:** Phương (`common`, `ledger`), Đạt (`identity`, `admin`), Vũ (`transfer`)
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/design/01. audit-traceability.md]], [[digitalbanking-docs/docs-common/04. Database design & analysis.md]] (§4.6), [[digitalbanking-docs/docs-backend/00. architecture & conventions.md]], [[digitalbanking-docs/docs-common/09. Test plan.md]], [[digitalbanking-docs/docs-backend/modules/common/CURRENT-STATE.md]], [[digitalbanking-docs/docs-backend/modules/common/TKCT.md]], [[DECISIONS.md]] (`DEC-COM-001/002`, `DEC-TRF-007`)

---


## 1. Mục tiêu và phạm vi

`BE-AUD-01` cung cấp thành phần ghi nhật ký kiểm toán (`C1`/`C2`/`C3`/`C4`) cho các module nghiệp vụ, đảm bảo bảng `banking.audit_log` bất biến (`append-only`), nối chuỗi băm mật mã liên tiếp (`SHA-256` hash chain) và bảo toàn tính nguyên tử của giao dịch (`AC-034`).

Module `audit` tái sử dụng trực tiếp các thành phần của `common`:

| Năng lực | Thành phần `common` | Cách `audit` sử dụng |
|---|---|---|
| Chuẩn hóa JSON (RFC 8785) | `common.crypto.JcsCanonicalizer` | Chuẩn hóa `canonical_payload` sang mảng byte UTF-8 tất định (từ chối khóa trùng lặp). |
| Băm mật mã (`SHA-256`) | `common.crypto.HmacService.sha256Hex` | Tính mã băm `record_hash` 64 ký tự hex chữ thường. |
| Ngữ cảnh truy vết | `common.context.RequestContextHolder` | Lấy `correlationId` và `requestId` tại ranh giới tích hợp. |
| Che dấu PII | `common.crypto.PiiMaskingUtils` | Caller chuẩn bị các trường đã che dấu; `AuditEventValidator` cưỡng chế allowlist. |
| Xử lý lỗi & Fallback | `common.error.ErrorCode.AUDIT_WRITE_FAILED`, `SecurityAuditFallbackLog` | Ánh xạ lỗi ghi kiểm toán tại biên API và ghi log dự phòng cho sự kiện `C3`. |

`AuditCanonicalJson` đóng vai trò lớp chuyển đổi dữ liệu Java và kiểm tra giới hạn số nguyên an toàn / độ sâu cấu trúc riêng của `audit`, sau đó ủy quyền hoàn toàn thuật toán RFC 8785 cho `common.crypto.JcsCanonicalizer`.

---

Phạm vi yêu cầu của task là FR-034–038; AC-018–022/034. Thiết kế toàn module nằm ở [design.md](../design.md), thứ tự phụ thuộc và tiêu chí theo dõi tại [kế hoạch task](README.md).

## 2. Nguồn và phụ thuộc

Nguồn cần đối chiếu gồm SRS, Database, API contracts, thiết kế liên quan trong docs-common và OpenAPI. Các mã quyết định cụ thể được giữ trong nguồn tham chiếu đầu tài liệu và phần đặc tả của task. Khi nguồn mâu thuẫn, ghi lại mục bị ảnh hưởng để owner phân xử trước khi thay đổi hành vi.

| Phụ thuộc | Hợp đồng và trách nhiệm |
|---|---|
| Module phối hợp | Common cung cấp JCS/hash/context; Identity cung cấp actor; Transfer/Admin/Fraud gọi public API và giữ transaction nghiệp vụ. |
| Common | Dùng context, lỗi an toàn, cấu hình và các primitive đã có. |
| QA và owner liên quan | Đối chiếu cùng vector với provider thật và lưu revision/môi trường của từng lượt. |

## 3. Đầu việc và tiêu chí nghiệm thu

Các mã dưới đây là mã truy vết tài liệu bổ sung ngày 13/12/2026. Chúng nhóm lại yêu cầu đã có để đối chiếu; kết quả lịch sử vẫn gắn với tên test trong báo cáo gốc.

| ID | Công việc | Đầu ra và điều kiện nghiệm thu |
|---|---|---|
| AUD-01.1 | Kiểm sự kiện và dữ kiện | Kiểm action/class/actor/outcome và allowlist trước khi ghi; giữ biểu diễn ID/Money chính xác và correlation/request ID. |
| AUD-01.2 | Ghi nối tiếp và transaction | C1/C2 MANDATORY cùng transaction caller; dùng chung khóa chuỗi, lấy prev_hash và append. Lỗi ghi làm hoàn tác transaction tương ứng. |
| AUD-01.3 | Sự kiện bảo mật và ranh giới | C3 standalone/fallback giữ quyết định từ chối. C4 theo catalog có thể chỉ log/metric. Consumer gọi public API, không ghi bảng audit trực tiếp. |

<a id="2-phạm-vi-triển-khai-scope"></a>

## 4. Phạm vi Triển khai (`Scope`)

### Các thành phần đã triển khai độc lập
- Danh mục hành động kiểm toán chuẩn (`AuditActionCatalog`) kèm siêu dữ liệu loại tác nhân (`actor_type`) và loại thực thể (`entity_type`) hợp lệ theo `design/01` §5.3.
- Bản ghi sự kiện bất biến `AuditEvent` thực hiện sao chép sâu (`deep copy`) và chuẩn hóa dữ liệu (`AuditSnapshotValues`) ngay khi khởi tạo.
- Bộ kiểm tra hợp lệ `AuditEventValidator`: kiểm tra allowlist từng loại thực thể (`design/01` §5.6), giới hạn kích thước payload (`<= 32 KiB`, độ sâu `<= 6`, tối đa `4096` nút) và kiểm tra thông tin client đã che dấu (`client_info_masked`).
- Giao thức tính chuỗi băm `v1` (`AuditHashing`).
- Dịch vụ điều phối `AuditRecorder` (`Propagation.MANDATORY` cho `C1`/`C2`), cổng outbound `AuditRecordWriterPort` (`application/port`) và adapter `AuditJdbcWriter` (`adapter/out`).
- Migration tạo bảng `banking.audit_log`, trigger chặn `UPDATE/DELETE/TRUNCATE`, phân quyền `banking_app` và bộ kiểm thử tích hợp trên PostgreSQL 16 Testcontainers.

### Hạng mục ghép nối theo kế hoạch lịch sử

Các đầu việc dưới đây phản ánh kế hoạch tại mốc ban đầu, không phải danh sách việc còn chờ hiện hành. Xem [thiết kế Audit hiện hành](../design.md) và [BE-INT-07](../../../workofteam/integration%20modules/BE-INT-07-verification.md) để đối chiếu API và luồng tích hợp.
- Mở cổng công khai `AuditModuleApi` (`recordInTransaction` cho `C1`/`C2` và `recordStandalone` cho `C3`) và kết nối trực tiếp với `identity`, `transfer`, `fraud`, `admin`.
- Đánh số lại migration từ `V2__create_audit_log.sql` thành `V5__create_audit_log.sql` theo chuỗi chuẩn `DEC-COM-001`.

---

<a id="3-kiến-trúc-phân-lớp--hợp-đồng-giao-tiếp-be-arch-00-42"></a>

## 5. Kiến trúc Phân lớp & Hợp đồng Giao tiếp (`BE-ARCH-00` §4.2)

Tuân thủ kiến trúc Hexagonal (`adapter/in -> application -> domain` và `application -> application/port <- adapter/out`):
- **`AuditRecordRef`** (`com.simulatedbank.banking.audit.application.port.AuditRecordRef`): Record bất biến `(long auditId, String recordHash, short hashVersion)`.
- **`AuditRecordWriterPort`** (`com.simulatedbank.banking.audit.application.port.AuditRecordWriterPort`): Outbound port định nghĩa thao tác ghi bản ghi kiểm toán.
- **`AuditRecorder`** (`com.simulatedbank.banking.audit.application.AuditRecorder`): Quản lý ranh giới giao dịch `@Transactional(propagation = Propagation.MANDATORY)`, kiểm tra phân loại `C1`/`C2`, thực thi `AuditEventValidator.validate`, đánh dấu `rollback-only` nếu phát sinh lỗi và ủy quyền ghi DB cho `AuditRecordWriterPort`.
- **`AuditJdbcWriter`** (`com.simulatedbank.banking.audit.adapter.out.AuditJdbcWriter`): Hiện thực `AuditRecordWriterPort`, kiểm tra mức cô lập `SHOW transaction_isolation == 'read committed'`, lấy khóa tuần tự `SELECT pg_advisory_xact_lock(4707744067222718542)`, đọc `prev_hash`, tính `record_hash` và thực hiện `INSERT ... RETURNING audit_id`.

Hợp đồng cổng nội bộ cung cấp cho các module khác (`design/05` §11.1):

```java
public interface AuditModuleApi {
    AuditRecordRef recordInTransaction(AuditEvent event);
    Optional<AuditRecordRef> recordStandalone(AuditEvent event);
}
```

---

<a id="4-quy-tắc-kiểm-tra-sự-kiện--chuẩn-hóa-snapshot-auditeventvalidator"></a>

## 6. Quy tắc Kiểm tra Sự kiện & Chuẩn hóa Snapshot (`AuditEventValidator`)

Bộ kiểm tra cưỡng chế các quy tắc:
- `actor_type` phải thuộc tập cho phép của `action`: `USER` yêu cầu `actor_user_id > 0`; `SYSTEM` có `actor_user_id = null`.
- `actor_role` không được rỗng; `entity_type` khớp với `action`; `entity_id` đúng định dạng an toàn.
- `outcome` thuộc `SUCCESS`, `FAILURE`, `REJECTED`.
- `correlation_id` và `request_id` đúng mẫu ký tự an toàn và độ dài giới hạn (`<= 64`).
- `amount` / `currency`: tiền tệ `VND`, không âm, tối đa 2 chữ số thập phân; nếu `amount == null` thì `currency` phải `null`.
- `before_state` và `after_state` tuân thủ nghiêm ngặt allowlist theo từng `entity_type` (`design/01` §5.6): chuẩn hóa ID thành chuỗi số, tiền tệ thành chuỗi thập phân cố định 2 chữ số lẻ (`"150000.00"`), bộ đếm thành số nguyên an toàn; cấm tuyệt đối số tài khoản đầy đủ, CCCD, mật khẩu, PIN, OTP, token, SĐT/email hoặc văn bản `description` / `notes` tự do.

---

<a id="5-giao-thức-chuỗi-băm-hash-chain-protocol-v1--design01-7273"></a>

## 7. Giao thức Chuỗi băm (`Hash Chain Protocol v1` — `design/01` §7.2–7.3)

- Payload chuẩn hóa JCS gồm 16 trường cố định của phiên bản `hash_version = 1`: `occurred_at` (UTC 6 chữ số thập phân microsecond), `actor_type`, `actor_user_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `before_state`, `after_state`, `amount`, `currency`, `correlation_id`, `request_id`, `outcome`, `client_info_masked`, `hash_version`.
- Công thức tính mã băm:
  $$\text{record\_hash} = \text{lowercase\_hex}\!\left(\text{SHA-256}\!\left(\text{UTF-8}(\text{JCS}(\text{canonical\_payload})) \;\|\; \text{"|"} \;\|\; \text{prev\_hash}\right)\right)$$
- Bản ghi đầu tiên trong chuỗi (`genesis`) dùng `prev_hash` gồm 64 ký tự `'0'`.
- Bắt buộc chạy ở mức cô lập **`READ COMMITTED`** trước khi lấy `pg_advisory_xact_lock` để luôn nhìn thấy bản ghi vừa commit của giao dịch liền trước.

---

<a id="6-thứ-tự-thực-thi-trong-giao-dịch-nghiệp-vụ-dec-trf-007"></a>

## 8. Thứ tự Thực thi trong Giao dịch Nghiệp vụ (`DEC-TRF-007`)

1. Kiểm tra tính hợp lệ của `AuditEvent` trước khi lấy khóa DB.
2. Trong giao dịch nghiệp vụ của caller (`T1`, `T2` hoặc giao dịch phê duyệt `admin`), caller hoàn tất và `flush` toàn bộ các câu lệnh ghi nghiệp vụ trước.
3. Ở pha cuối cùng trước khi commit, caller gọi `recordInTransaction` (trong `T2`, ghi tuần tự từng sự kiện `FRAUD_FLAG_CREATED` `C2` theo `flag_id ASC`, sau đó ghi sự kiện `TRANSFER_COMPLETED`/`FAILED` `C1`).
4. Các bên ghi Audit dùng chung khóa chuỗi để mỗi bản ghi nối tiếp đúng bản ghi trước nó, kể cả khi nhiều giao dịch cùng ghi. `AuditJdbcWriter` lấy khóa `pg_advisory_xact_lock(4707744067222718542)`, đọc `prev_hash`, chèn bản ghi vào `banking.audit_log` và trả về `AuditRecordRef`.
5. Nếu xảy ra bất kỳ lỗi nào khi ghi audit `C1`/`C2`, giao dịch của caller bị đánh dấu `rollback-only` và rollback toàn bộ (`fail-closed`).

---

## 9. Kế hoạch kiểm thử và bằng chứng

| Đầu việc | Tình huống cần đối chiếu | Oracle |
|---|---|---|
| AUD-01.1 | Kiểm sự kiện và dữ kiện ở luồng thành công, biên và khi lỗi | Kiểm action/class/actor/outcome và allowlist trước khi ghi; giữ biểu diễn ID/Money chính xác và correlation/request ID. |
| AUD-01.2 | Ghi nối tiếp và transaction ở luồng thành công, biên và khi lỗi | C1/C2 MANDATORY cùng transaction caller; dùng chung khóa chuỗi, lấy prev_hash và append. Lỗi ghi làm hoàn tác transaction tương ứng. |
| AUD-01.3 | Sự kiện bảo mật và ranh giới ở luồng thành công, biên và khi lỗi | C3 standalone/fallback giữ quyết định từ chối. C4 theo catalog có thể chỉ log/metric. Consumer gọi public API, không ghi bảng audit trực tiếp. |

Báo cáo và artifact được dẫn tại [bằng chứng của task](evidence/BE-AUD-01-verification-report.md). Test độc lập kiểm contract/mapping và hành vi thành phần. Kiểm transaction, khóa và dữ liệu liên module phải đối chiếu PostgreSQL cùng provider thật. Mỗi lượt ghi lệnh thực tế, revision, môi trường, expected, actual, artifact và giới hạn.

## 10. Phối hợp và điều kiện đóng

Đối chiếu từng tiêu chí mục 3 với báo cáo và artifact được dẫn ở phần kiểm thử và phạm vi provider/môi trường được ghi trong report. Mốc kiểm riêng thành phần, tích hợp và xác nhận người phụ trách được theo dõi riêng trong [kế hoạch](README.md). Trạng thái của một lần kiểm lịch sử được giữ theo phiên bản của lần đó.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.4` | 11–12/11/2026 | Khởi tạo đặc tả writer, giao thức chuỗi băm và đồng bộ với module `common`. |
| `v1.0` | 18/11/2026 | Chuẩn hóa văn phong tiếng Việt, cập nhật kiến trúc Hexagonal (`AuditRecordWriterPort` / `AuditJdbcWriter`) và đồng bộ `DEC-COM-001`, `DEC-TRF-007`. |

| Ngày | Thay đổi cấu trúc |
|---|---|
| 13/12/2026 | Chuẩn hóa mục tiêu, nguồn/phụ thuộc, đầu việc/AC, đặc tả, kiểm chứng và điều kiện đóng theo cấu trúc task Transfer. Giữ nội dung và kết quả lịch sử. |

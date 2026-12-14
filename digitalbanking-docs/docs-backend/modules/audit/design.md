# Module `audit` — Thiết kế chi tiết

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** BE-MOD-AUDIT-DESIGN
> **Phiên bản / ngày:** 2.0 / 13/12/2026
> **Owner:** Thịnh
> **Trạng thái:** Thiết kế tổng hợp theo các quyết định và hợp đồng đã ghi. Mốc kiểm chứng tra theo task và revision.
> **Phối hợp:** Transfer, Identity, Admin, Common và các owner liên quan theo mục 1.2.

Nguồn chuẩn gồm SRS, Database, System architecture, API contracts, thiết kế chung và OpenAPI. [Kế hoạch task](tasks/README.md) theo dõi công việc, phụ thuộc và tiêu chí. [Chỉ mục module](README.md) dẫn tới các báo cáo.

## 1. Phạm vi & Truy vết Yêu cầu

### 1.1. Trách nhiệm

BR-024–028, BR-041; FR-034–038, FR-053; AC-018–022/034; DEC-TRF-007 và DEC-FINAL-004.

| Nhóm yêu cầu | Thiết kế và tiêu chí cần đối chiếu |
|---|---|
| Phạm vi và owner | §1–2, tác nhân, public API và dữ liệu do module sở hữu |
| Dữ liệu và API | §3–4, ràng buộc, quyền, đầu vào/đầu ra và lỗi |
| Hành trình và khi lỗi | §5–6, transaction, side effect và bảo vệ dữ liệu |
| Điều kiện chấp nhận | §7 và mã đầu việc trong từng task |

### 1.2. Ranh giới và phụ thuộc

| Module / bên phối hợp | Trách nhiệm và hợp đồng |
|---|---|
| Transfer | C1 tạo intent và kết quả tiền, C2 tạo cờ cuối T2; caller flush nghiệp vụ trước khóa chuỗi. |
| Fraud và Admin | Ghi quyết định hậu kiểm, approval và legal hold cùng transaction C2. |
| Identity và Common | Principal/quyền, context, JCS, SHA-256 và lỗi an toàn. |
| Ops và storage | Cấu hình archive opt-in, quản lý artifact và điều tra lỗi theo runbook. |

### 1.3. Hiện trạng và phần tái sử dụng

Tái sử dụng contract và primitive Common hiện có. Đặc tả task giữ các chi tiết port, persistence và cấu hình. Các số test và trạng thái candidate thuộc lượt chạy ghi trong từng report; báo cáo tích hợp được dẫn trong README và kế hoạch task.

### 1.4. Quyết định và phạm vi kiểm chứng

Caller hoàn tất business writes rồi gọi Audit ở pha cuối transaction. C1/C2 lỗi hoàn tác transaction tương ứng. C3 có xử lý standalone/fallback. Archive kiểm hold, kiểm chuỗi, tạo và đọc lại artifact, rồi kiểm hold lại và ghi checkpoint cùng C2. Giữ nguồn sau archive.

Khi đối chiếu tiêu chí, đọc cả môi trường và revision. Các hành trình trên web triển khai, diễn tập lỗi và xác nhận owner phải có bằng chứng tương ứng. Những phần lịch sử được ghi theo mốc để tra được lý do thay đổi.

## 2. Thiết kế Class & Hợp đồng Interface

| Thành phần | Trách nhiệm |
|---|---|
| AuditModuleApi / AuditRecorder | Cổng ghi sự kiện trong transaction nghiệp vụ và ghi standalone theo class. |
| AuditJdbcWriter | Kiểm isolation, khóa chuỗi, tính hash và append bản ghi. |
| AuditQueryService / AuditChainVerifier | Tra cứu projection an toàn và kiểm toàn vẹn chuỗi. |
| AuditExportService / AuditController | Endpoint tra cứu/xuất theo quyền, ghi dấu vết trước trả tệp. |

Các module trao đổi qua public API/DTO của provider. Phụ thuộc và transaction của operation tuân theo [Modules contract](../../../docs-common/design/05.%20Modules%20contract.md). Các entity/repository thuộc module sở hữu dữ liệu.

## 3. Chi tiết Bảng Dữ liệu & SQL/Locking

Audit sở hữu audit_log, retention_policy, legal_hold và audit_archive_checkpoint. audit_log append-only, có canonical payload, prev_hash và record_hash. Chuỗi writer dùng khóa 4707744067222718542 trong READ COMMITTED. Quyền runtime và trigger bảo vệ UPDATE/DELETE/TRUNCATE theo thiết kế chung.

Schema đầy đủ, kiểu và ràng buộc được đối chiếu với [Database design](../../../docs-common/04.%20Database%20design%20%26%20analysis.md). Các phép đếm hoặc đọc projection tuân cùng mốc thời gian và completeness của contract.


## 4. Chi tiết Endpoint REST & Xử lý Lỗi

API-AUD-01..03 cung cấp danh sách, chi tiết và export. AUDIT_READ cho các vai trò được phép; AUDIT_EXPORT dành cho Auditor. Sự kiện AUDIT_EXPORTED phải commit trước trả file. API retention/hold theo hợp đồng FINAL, Admin giữ điều phối maker–checker.

Payload, nullability, HTTP status và mã lỗi đối chiếu [API contracts](../../../docs-common/07.%20API%20contracts.md) và [OpenAPI](../../../openapi/digital-banking-v1.yaml). Actor đến từ principal đã xác thực. Mã lỗi và Problem dùng hạ tầng Common.


### Hợp đồng REST API, Phân quyền RBAC và Luồng Xuất Dữ liệu (`Export Flow`)

#### Phân quyền theo `07` §3.4 & §8.6 (`DEC-ID-001`)
- `GET /api/v1/audit` (`API-AUD-01`) và `GET /api/v1/audit/{auditId}` (`API-AUD-02`): yêu cầu quyền **`AUDIT_READ`** (cấp cho các role `OPERATIONS`, `ADMIN`, `AUDITOR`).
- `GET /api/v1/audit/export` (`API-AUD-03`): yêu cầu quyền **`AUDIT_EXPORT`** (chỉ cấp duy nhất cho role **`AUDITOR`**; `ADMIN` không có quyền xuất dữ liệu kiểm toán).

#### Quy trình xuất dữ liệu an toàn (`API-AUD-03`)
1. Kiểm tra quyền `AUDIT_EXPORT` và tính hợp lệ của bộ lọc (`maxRows` từ `1` đến `10.000`, định dạng `CSV` hoặc `JSONL`).
2. Trong transaction đọc snapshot, truy vấn trang đầu tối đa 100 dòng và kiểm tra tổng số bản ghi khớp bộ lọc. Nếu tổng vượt `maxRows`, trả **`413 EXPORT_TOO_LARGE`**, không xuất kết quả bị cắt bớt.
3. Đọc các trang còn lại trong cùng snapshot, gom danh sách vào bộ nhớ, mã hóa thành byte CSV hoặc JSONL và tính `SHA-256` trên các byte đó. Cơ chế hiện tại không tạo tệp tạm.
4. Ghi và **commit thành công** sự kiện `AUDIT_EXPORTED` (`C2`) trong transaction riêng trước khi gửi byte về client. Nếu ghi audit thất bại, không trả nội dung xuất thành công.

---

<a id="lựa-chọn-kỹ-thuật-và-phép-kiểm-liên-quan"></a>

## 5. Luồng Xử lý & Ranh giới Giao dịch

Caller hoàn tất business writes rồi gọi Audit ở pha cuối transaction. C1/C2 lỗi hoàn tác transaction tương ứng. C3 có xử lý standalone/fallback. Archive kiểm hold, kiểm chuỗi, tạo và đọc lại artifact, rồi kiểm hold lại và ghi checkpoint cùng C2. Giữ nguồn sau archive.


### Giao thức Chuỗi băm (`Hash Chain Protocol v1` — `design/01` §7.2–7.3)

- Payload chuẩn hóa JCS gồm 16 trường cố định của phiên bản `hash_version = 1`: `occurred_at` (UTC 6 chữ số thập phân microsecond), `actor_type`, `actor_user_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `before_state`, `after_state`, `amount`, `currency`, `correlation_id`, `request_id`, `outcome`, `client_info_masked`, `hash_version`.
- Công thức tính mã băm:
  $$\text{record\_hash} = \text{lowercase\_hex}\!\left(\text{SHA-256}\!\left(\text{UTF-8}(\text{JCS}(\text{canonical\_payload})) \;\|\; \text{"|"} \;\|\; \text{prev\_hash}\right)\right)$$
- Bản ghi đầu tiên trong chuỗi (`genesis`) dùng `prev_hash` gồm 64 ký tự `'0'`.
- Bắt buộc chạy ở mức cô lập **`READ COMMITTED`** trước khi lấy `pg_advisory_xact_lock` để luôn nhìn thấy bản ghi vừa commit của giao dịch liền trước.

#### Ví dụ kiểm tra ba bản ghi

Bản ghi 1 có mã băm `H1`. Bản ghi 2 lưu `H1` làm `prev_hash` và có mã băm riêng `H2`. Bản ghi 3 lưu `H2` làm `prev_hash`. Liên kết này giúp đối chiếu nội dung và thứ tự các bản ghi, không phải là bản sao nội dung của bản ghi trước.

- Cơ sở dữ liệu chặn thao tác sửa, xóa hoặc xóa toàn bảng nhật ký thông thường. Nếu nội dung bản ghi 1 vẫn bị thay đổi, mã tính lại không khớp mã đã lưu. Bản ghi 2 và 3 không tự thay đổi; khi chạy verifier, kết quả là `MISMATCH` tại sai lệch đầu tiên gặp phải.
- Nếu bản ghi 2 đã commit bị mất, bản ghi 3 vẫn tham chiếu `H2`; khi chạy verifier trên chuỗi còn lại, liên kết này không khớp với bản ghi đứng trước.
- Nếu bản ghi cuối bị mất, phần chuỗi còn lại có thể vẫn hợp lệ. Chỉ kiểm phần còn lại không chứng minh được bản ghi cuối từng tồn tại; cần mốc đối chiếu độc lập để xác định việc đó. Việc viết lại toàn bộ chuỗi cũng không thể loại trừ chỉ bằng kiểm tra chuỗi nội bộ.

`MISMATCH` kèm lý do là kết quả kiểm định, không phải kết luận ai đã thay đổi dữ liệu. Verifier dừng ở sai lệch đầu tiên, không tự sửa hoặc phục hồi bản ghi, không tự giao việc. Người có quyền cần giữ nguyên hiện trạng và điều tra nguyên nhân; phân công, xử lý sự cố và khôi phục thuộc quy trình vận hành ngoài phạm vi chức năng kiểm định này.

---

### Thứ tự Thực thi trong Giao dịch Nghiệp vụ (`DEC-TRF-007`)

1. Kiểm tra tính hợp lệ của `AuditEvent` trước khi lấy khóa DB.
2. Trong giao dịch nghiệp vụ của caller (`T1`, `T2` hoặc giao dịch phê duyệt `admin`), caller hoàn tất và `flush` toàn bộ các câu lệnh ghi nghiệp vụ trước.
3. Ở pha cuối cùng trước khi commit, caller gọi `recordInTransaction` (trong `T2`, ghi tuần tự từng sự kiện `FRAUD_FLAG_CREATED` `C2` theo `flag_id ASC`, sau đó ghi sự kiện `TRANSFER_COMPLETED`/`FAILED` `C1`).
4. Các bên ghi Audit dùng chung khóa chuỗi để mỗi bản ghi nối tiếp đúng bản ghi trước nó, kể cả khi nhiều giao dịch cùng ghi. `AuditJdbcWriter` lấy khóa `pg_advisory_xact_lock(4707744067222718542)`, đọc `prev_hash`, chèn bản ghi vào `banking.audit_log` và trả về `AuditRecordRef`.
5. Nếu xảy ra bất kỳ lỗi nào khi ghi audit `C1`/`C2`, giao dịch của caller bị đánh dấu `rollback-only` và rollback toàn bộ (`fail-closed`).

---

### Quy trình Archive hiện hành

1. Kiểm tra storage đã cấu hình và không có legal hold `ACTIVE`; nếu có hold thì dừng với `409 LEGAL_HOLD_ACTIVE`.
2. Kiểm định chuỗi nguồn, chọn đoạn tiền tố liên tục của `audit_log` đủ 4 năm theo lịch, trong giới hạn mỗi lượt.
3. Tạo bản sao mã hóa và manifest có HMAC; đọc lại và kiểm định artifact.
4. Trong transaction cuối, kiểm tra lại hold và artifact, ghi `audit_archive_checkpoint` cùng `RETENTION_ARCHIVED` (`C2`). Lỗi audit làm rollback checkpoint.
5. Giữ nguyên toàn bộ `audit_log` nguồn. File còn lại khi transaction cuối thất bại không chứng minh archive đã commit.

Chi tiết: [thiết kế Audit §10](../../../docs-common/design/01.%20audit-traceability.md) và [quyết định FINAL](../../../docs-common/design/FINAL-2026-12-05.md).

---


### Tình huống nghiệp vụ và quyết định liên quan

| Tình huống | Quy tắc và lý do | Căn cứ |
|---|---|---|
| Một lệnh chuyển sắp hoàn tất | Ghi kết quả tiền và nhật ký bắt buộc trong cùng lần xử lý. Nếu ghi nhật ký lỗi và T2 hoàn tác, tại thời điểm rollback lệnh đã tiếp nhận ở T1 vẫn PENDING để đối soát hoặc xử lý recovery theo luồng Transfer. | BR-024, FR-034–038, AC-034 |
| Nhân viên quyết định trên một cờ | Lưu người thực hiện, hành động và đối tượng cùng quyết định. Nếu ghi audit lỗi, quyết định trên cờ cũng hoàn tác. | BR-025, thiết kế Audit, nhóm sự kiện C2 |
| Nhân viên tra soát hoặc cần mang dữ liệu ra khỏi hệ thống | Tra cứu theo quyền và mã liên kết. Xuất tệp cần quyền của Auditor và phải ghi nhận hành động xuất. Chuỗi băm giúp phát hiện bản ghi bị thay đổi. | BR-026–028, thiết kế Audit |
| Đến kỳ lưu trữ | Giữ bản gốc khi sao chép archive. Bất kỳ legal hold đang ACTIVE nào cũng chặn toàn bộ đợt archive để bảo toàn chứng cứ. | BR-041, FR-053, DEC-FINAL-004 |

[Thiết kế kiểm toán dùng chung](../../../docs-common/design/01.%20audit-traceability.md) · [Quyết định lưu giữ hiện hành](../../../docs-common/design/FINAL-2026-12-05.md) · [Task và kết quả theo nghiệp vụ](README.md)

## 6. Sự kiện Kiểm toán, Security & Metrics

Lịch sử chuyển tiền thể hiện kết quả tiền. Audit bổ sung ai thực hiện hành động trên đối tượng nào và lúc nào. Chuỗi băm giúp phát hiện dữ liệu đã ghi bị thay đổi; độ đúng dữ kiện đầu vào phụ thuộc kiểm tra nghiệp vụ. C4 có thể chỉ log/metric theo catalog. Export và legal hold là thao tác nhạy cảm có audit.


### Quy tắc Kiểm tra Sự kiện & Chuẩn hóa Snapshot (`AuditEventValidator`)

Bộ kiểm tra cưỡng chế các quy tắc:
- `actor_type` phải thuộc tập cho phép của `action`: `USER` yêu cầu `actor_user_id > 0`; `SYSTEM` có `actor_user_id = null`.
- `actor_role` không được rỗng; `entity_type` khớp với `action`; `entity_id` đúng định dạng an toàn.
- `outcome` thuộc `SUCCESS`, `FAILURE`, `REJECTED`.
- `correlation_id` và `request_id` đúng mẫu ký tự an toàn và độ dài giới hạn (`<= 64`).
- `amount` / `currency`: tiền tệ `VND`, không âm, tối đa 2 chữ số thập phân; nếu `amount == null` thì `currency` phải `null`.
- `before_state` và `after_state` tuân thủ nghiêm ngặt allowlist theo từng `entity_type` (`design/01` §5.6): chuẩn hóa ID thành chuỗi số, tiền tệ thành chuỗi thập phân cố định 2 chữ số lẻ (`"150000.00"`), bộ đếm thành số nguyên an toàn; cấm tuyệt đối số tài khoản đầy đủ, CCCD, mật khẩu, PIN, OTP, token, SĐT/email hoặc văn bản `description` / `notes` tự do.

---

<a id="5-giao-thức-chuỗi-băm-hash-chain-protocol-v1--design01-7273"></a>

## 7. Kịch bản Kiểm thử Module

| Đầu việc | Tình huống / oracle | Bằng chứng cần mở |
|---|---|---|
| AUD-01.1–3 | Validation/allowlist, concurrent chain và rollback caller | BE-AUD-01 report; BE-INT-07 |
| AUD-02.1–3 | Bộ lọc, quyền xuất, dữ liệu thay đổi và chuỗi sai | BE-AUD-02 report; evidence tích hợp theo index |
| AUD-03.1–3 | Hold ACTIVE, giữ nguồn, artifact tamper, checkpoint C2 rollback | FINAL-FIX mục Retention |

[Danh sách task và report](tasks/README.md) dẫn tới đúng artifact. Kết quả kiểm độc lập, tích hợp PostgreSQL và browser được ghi theo phạm vi riêng.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| 2.0 | 13/12/2026 | Viết lại thiết kế theo phạm vi/truy vết, interface, dữ liệu, endpoint, luồng transaction, bảo mật và kịch bản kiểm thử của mẫu Transfer. |

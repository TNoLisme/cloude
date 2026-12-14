# BE-AUD-02 — Đặc tả Tra cứu, Xuất dữ liệu và Kiểm định Chuỗi băm Audit

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-AUDIT-02` (`Task: BE-AUD-02`)
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Đặc tả tra cứu, xuất và kiểm định. Báo cáo 171 tests ghi nhận lượt kiểm riêng thành phần tra cứu và kiểm định chuỗi.
> **Owner:** Thịnh · **Reviewer:** Đạt (`identity`, `admin`), Phương (`common`, `ledger`), Vũ (`transfer`)
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/07. API contracts.md]] (§8.6), [[digitalbanking-docs/openapi/digital-banking-v1.yaml]], [[digitalbanking-docs/docs-common/design/01. audit-traceability.md]] (§7, §9, §13), [[digitalbanking-docs/docs-backend/modules/common/CURRENT-STATE.md]], [[digitalbanking-docs/docs-backend/modules/common/TKCT.md]], [[DECISIONS.md]] (`DEC-COM-001`, `DEC-ID-001`)

---


## 1. Mục tiêu và phạm vi

Thực hiện các yêu cầu `FR-036..038`, `AC-020..022`, `NFR-021`:
- Tra cứu danh sách và xem chi tiết bản ghi kiểm toán đã che dấu PII (`GET /api/v1/audit`, `GET /api/v1/audit/{auditId}`).
- Xuất dữ liệu bằng chứng kiểm toán ra định dạng `CSV` hoặc `JSONL` có giới hạn số dòng (`GET /api/v1/audit/export`).
- Kiểm định tính toàn vẹn của chuỗi băm mật mã trên bảng `banking.audit_log` (`AuditChainVerifier`).

Module tái sử dụng các thành phần sẵn có của `common`:
- `JcsCanonicalizer` và `HmacService.sha256Hex` để tái chuẩn hóa `canonical_payload` và kiểm tra mã băm.
- `RequestContextHolder` và `Clock` UTC để xử lý truy vết và khoảng thời gian lọc mặc định.
- `ErrorCode` (`AUDIT_NOT_FOUND` `404`, `EXPORT_TOO_LARGE` `413`, `AUTH_FORBIDDEN` `403`, `AUDIT_WRITE_FAILED` `500`, `VALIDATION_ERROR` `400`, `INTERNAL_ERROR` `500`, `SERVICE_UNAVAILABLE` `503`) và `ProblemWriter`.

---

Phạm vi yêu cầu của task là FR-034–038; AC-018–022. Thiết kế toàn module nằm ở [design.md](../design.md), thứ tự phụ thuộc và tiêu chí theo dõi tại [kế hoạch task](README.md).

## 2. Nguồn và phụ thuộc

Nguồn cần đối chiếu gồm SRS, Database, API contracts, thiết kế liên quan trong docs-common và OpenAPI. Các mã quyết định cụ thể được giữ trong nguồn tham chiếu đầu tài liệu và phần đặc tả của task. Khi nguồn mâu thuẫn, ghi lại mục bị ảnh hưởng để owner phân xử trước khi thay đổi hành vi.

| Phụ thuộc | Hợp đồng và trách nhiệm |
|---|---|
| Module phối hợp | Identity cấp AUDIT_READ/AUDIT_EXPORT; Audit Writer ghi sự kiện xuất; Common cung cấp lỗi và masking. |
| Common | Dùng context, lỗi an toàn, cấu hình và các primitive đã có. |
| QA và owner liên quan | Đối chiếu cùng vector với provider thật và lưu revision/môi trường của từng lượt. |

## 3. Đầu việc và tiêu chí nghiệm thu

Các mã dưới đây là mã truy vết tài liệu bổ sung ngày 13/12/2026. Chúng nhóm lại yêu cầu đã có để đối chiếu; kết quả lịch sử vẫn gắn với tên test trong báo cáo gốc.

| ID | Công việc | Đầu ra và điều kiện nghiệm thu |
|---|---|---|
| AUD-02.1 | Tra cứu có quyền và giới hạn | Bộ lọc/phân trang/sort theo hợp đồng; projection allowlist và dữ liệu đã che. Bản ghi vắng trả AUDIT_NOT_FOUND. |
| AUD-02.2 | Xuất dữ liệu có dấu vết | Chỉ quyền AUDIT_EXPORT của Auditor; kiểm maxRows, ghi AUDIT_EXPORTED trước khi trả file. Vượt giới hạn trả EXPORT_TOO_LARGE. |
| AUD-02.3 | Kiểm toàn vẹn | Verifier kiểm prev_hash/record_hash/hash version và payload theo giới hạn snapshot. Sequence gap do rollback và thời gian không đơn điệu được xử lý đúng. |

<a id="2-cấu-trúc-thành-phần-theo-kiến-trúc-hexagonal-be-arch-00-42"></a>

## 4. Cấu trúc Thành phần theo Kiến trúc Hexagonal (`BE-ARCH-00` §4.2)

| Thành phần | Tầng / Package | Trách nhiệm |
|---|---|---|
| `AuditSearchQuery` | `audit.domain` | Value object thuần Java biểu diễn và kiểm tra điều kiện lọc: khoảng thời gian tối đa 366 ngày (`from` inclusive mặc định `now - 30d`, `to` exclusive mặc định `now`), phân trang 0-based (`size` 1–100, mặc định 20), whitelist sắp xếp `occurredAt,desc\|asc`. |
| `AuditQueryPort` | `audit.application.port` | Outbound port định nghĩa hợp đồng đọc `search(AuditSearchQuery, Instant)` và `findDetail(long)` với các record dữ liệu bất biến. |
| `AuditDetailProjection` | `audit.application` | Bộ lọc bảo vệ khi đọc (`read-time defense-in-depth`): kiểm tra allowlist trên 14 loại thực thể và cấu trúc lồng `FRAUD_FLAG.matchedValue` (`amount`, `count`, `window`), bảo vệ độ chính xác số học, giới hạn kích thước JSONB text `<= 64 KiB` (compact `<= 32 KiB`) và tối đa `4096` nút (hỗ trợ tới 512 mã quyền trên `APP_USER`). |
| `AuditQueryService` | `audit.application` | Dịch vụ điều phối tra cứu, chỉ phụ thuộc vào `AuditQueryPort`, áp dụng `AuditDetailProjection` và ánh xạ sang các record view khớp hoàn toàn schema OpenAPI (`AuditPageView`, `AuditSummaryView`, `AuditDetailView`, `PageMetaView`). |
| `AuditQueryJdbcStore` & `AuditQuerySql` | `audit.adapter.out` | Hiện thực `AuditQueryPort` bằng truy vấn SQL tham số hóa, danh sách cột tường minh (không dùng `SELECT *`, truy vấn danh sách không đọc cột snapshot lớn) và thứ tự sắp xếp tất định `(occurred_at, audit_id)`. |
| `AuditChainVerifier` | `audit.verification` | Tái chuẩn hóa `canonical_payload` qua `JcsCanonicalizer`, đối chiếu từng trường trong payload với các cột tương ứng của dòng DB, kiểm tra `hash_version`, `prev_hash` và `record_hash`. |
| `AuditChainJdbcVerifier` | `audit.adapter.out` | Quét tuần tự bảng `banking.audit_log` theo lô keyset (`audit_id ASC`, mặc định `1.000` bản ghi/lô) tới mốc `upperAuditId` mà không làm tràn bộ nhớ đệm. |
| `AuditExportService` & `AuditController` | `audit.application` / `audit.adapter.in` | Thực thi xuất file `CSV`/`JSONL` có giới hạn (`maxRows <= 10.000`) qua các endpoint REST có kiểm tra quyền. |

---

<a id="3-quy-tắc-tra-cứu-và-kiểm-định-chuỗi-băm-data--hash-verification"></a>

## 5. Quy tắc Tra cứu và Kiểm định Chuỗi băm (`Data & Hash Verification`)

### Kiểm định chuỗi băm (`AuditChainVerifier` & `AuditChainJdbcVerifier`)
- Không bao giờ băm trực tiếp chuỗi `jsonb::text` do PostgreSQL trả về (vì PostgreSQL có thể thay đổi khoảng trắng hoặc thứ tự khóa trong `JSONB`). Thay vào đó, đọc `canonical_payload`, phân tích cú pháp và tái chuẩn hóa qua `common.crypto.JcsCanonicalizer`, sau đó tính `SHA-256` cùng `prev_hash`.
- Kiểm tra đồng thời:
  1. `hash_version` được hỗ trợ (`version = 1`) và khớp giữa cột DB với trường trong `canonical_payload`.
  2. Mã băm tính lại khớp tuyệt đối với cột `record_hash`.
  3. Cột `prev_hash` khớp với `record_hash` của bản ghi hợp lệ liền trước theo thứ tự `audit_id ASC` (hoặc bằng 64 ký tự `'0'` đối với bản ghi đầu tiên). Khoảng trống `audit_id` do giao dịch bị rollback là hợp lệ, nhưng việc xóa mất một bản ghi đã commit ở giữa chuỗi sẽ làm đứt liên kết `prev_hash` và được phát hiện khi chạy kiểm định chuỗi.
  4. Toàn bộ 15 trường dữ liệu trong `canonical_payload` khớp hoàn toàn với các cột tương ứng trên bảng `banking.audit_log` (phát hiện cả trường hợp sửa trực tiếp cột hiển thị mà không sửa `canonical_payload`).

### Quy tắc tra cứu (`AuditSearchQuery` & `AuditQueryService`)
- Mọi bộ lọc kết hợp theo phép `AND`; tham số `reference` ánh xạ vào `entity_type = 'TRANSFER' AND entity_id = :reference`.
- Thứ tự sắp xếp mặc định là `occurredAt,desc` (hỗ trợ cả `occurredAt,asc`), kèm khóa phụ `audit_id` cùng chiều để đảm bảo thứ tự trang ổn định khi có nhiều sự kiện trùng mốc thời gian.
- Thao tác đọc tra cứu không ghi thêm bản ghi vào `audit_log`.

---

<a id="4-hợp-đồng-rest-api-phân-quyền-rbac-và-luồng-xuất-dữ-liệu-export-flow"></a>

## 6. Hợp đồng REST API, Phân quyền RBAC và Luồng Xuất Dữ liệu (`Export Flow`)

### Phân quyền theo `07` §3.4 & §8.6 (`DEC-ID-001`)
- `GET /api/v1/audit` (`API-AUD-01`) và `GET /api/v1/audit/{auditId}` (`API-AUD-02`): yêu cầu quyền **`AUDIT_READ`** (cấp cho các role `OPERATIONS`, `ADMIN`, `AUDITOR`).
- `GET /api/v1/audit/export` (`API-AUD-03`): yêu cầu quyền **`AUDIT_EXPORT`** (chỉ cấp duy nhất cho role **`AUDITOR`**; `ADMIN` không có quyền xuất dữ liệu kiểm toán).

### Quy trình xuất dữ liệu an toàn (`API-AUD-03`)
1. Kiểm tra quyền `AUDIT_EXPORT` và tính hợp lệ của bộ lọc (`maxRows` từ `1` đến `10.000`, định dạng `CSV` hoặc `JSONL`).
2. Trong transaction đọc snapshot, truy vấn trang đầu tối đa 100 dòng và kiểm tra tổng số bản ghi khớp bộ lọc. Nếu tổng vượt `maxRows`, trả **`413 EXPORT_TOO_LARGE`**, không xuất kết quả bị cắt bớt.
3. Đọc các trang còn lại trong cùng snapshot, gom danh sách vào bộ nhớ, mã hóa thành byte CSV hoặc JSONL và tính `SHA-256` trên các byte đó. Hiện tại không tạo tệp tạm.
4. Ghi và **commit thành công** sự kiện `AUDIT_EXPORTED` (`C2`) trong transaction riêng trước khi gửi byte về client. Nếu ghi audit thất bại, không trả nội dung xuất thành công.

---

<a id="lựa-chọn-kỹ-thuật-và-phép-kiểm-liên-quan"></a>

## 7. Lựa chọn kỹ thuật và phép kiểm liên quan

| Thành phần | Quy ước áp dụng | Quyết định kỹ thuật | Bài kiểm thử bảo vệ |
|---|---|---|---|
| `AuditQueryPort` & `AuditRecordWriterPort` (`application.port`) | `BE-ARCH-00` §4.2 | Tách biệt hoàn toàn tầng `application` khỏi `JdbcTemplate` và câu lệnh SQL native; sử dụng các Java `record` thuần dữ liệu bất biến (`AuditRecordSummary`, `AuditRecordPage`, `AuditRecordDetail`, `AuditRecordRef`). | `AuditQueryServiceTest`, `AuditWriterIT`, `AuditBoundaryArchTest` |
| `AuditQueryJdbcStore`, `AuditQuerySql`, `AuditChainJdbcVerifier` (`adapter.out`) | `BE-ARCH-00` §4.2, `05. Technical stack.md` §4.3, `BE-CON-39/40` | Sử dụng `JdbcTemplate` với câu lệnh SQL tham số hóa và fixed projection cho bảng append-only `audit_log` (truy xuất trực tiếp các cột `JSONB` và quét keyset theo lô 1.000 dòng mà không gây tích tụ bộ nhớ đệm cấp 1 của JPA). | `AuditQueryJdbcStoreIT`, `AuditChainVerifierTest` |
| `AuditDetailProjection` (`application`) | `design/01` §5.6, `design/04` §7 | Xử lý hiện tượng PostgreSQL thêm khoảng trắng khi xuất `jsonb::text` bằng cách giới hạn văn bản thô `<= 64 KiB` trước khi parse và JSON nén `<= 32 KiB` sau khi parse, đồng thời cưỡng chế allowlist 14 loại thực thể và tối đa `4096` nút. | `AuditDetailProjectionTest`, `AuditQueryJdbcStoreIT` |
| `AuditQueryService` (`application`) | `BE-CON-14`, `BE-CON-46`, `07` §8.6 | Trải phẳng (`flatten`) các trường của `AuditSummary` lên cấp gốc của `AuditDetailView` (đánh dấu `@JsonIgnore` trên accessor phụ `summary()`) để khớp tuyệt đối với định nghĩa `allOf: AuditSummary` trong OpenAPI. | `AuditQueryServiceTest` |

## 8. Kế hoạch kiểm thử và bằng chứng

| Đầu việc | Tình huống cần đối chiếu | Oracle |
|---|---|---|
| AUD-02.1 | Tra cứu có quyền và giới hạn ở luồng thành công, biên và khi lỗi | Bộ lọc/phân trang/sort theo hợp đồng; projection allowlist và dữ liệu đã che. Bản ghi vắng trả AUDIT_NOT_FOUND. |
| AUD-02.2 | Xuất dữ liệu có dấu vết ở luồng thành công, biên và khi lỗi | Chỉ quyền AUDIT_EXPORT của Auditor; kiểm maxRows, ghi AUDIT_EXPORTED trước khi trả file. Vượt giới hạn trả EXPORT_TOO_LARGE. |
| AUD-02.3 | Kiểm toàn vẹn ở luồng thành công, biên và khi lỗi | Verifier kiểm prev_hash/record_hash/hash version và payload theo giới hạn snapshot. Sequence gap do rollback và thời gian không đơn điệu được xử lý đúng. |

Báo cáo và artifact được dẫn tại [bằng chứng của task](evidence/BE-AUD-02-verification-report.md). Test độc lập kiểm contract/mapping và hành vi thành phần. Kiểm transaction, khóa và dữ liệu liên module phải đối chiếu PostgreSQL cùng provider thật. Mỗi lượt ghi lệnh thực tế, revision, môi trường, expected, actual, artifact và giới hạn.

## 9. Phối hợp và điều kiện đóng

Đối chiếu từng tiêu chí mục 3 với báo cáo và artifact được dẫn ở phần kiểm thử và phạm vi provider/môi trường được ghi trong report. Mốc kiểm riêng thành phần, tích hợp và xác nhận người phụ trách được theo dõi riêng trong [kế hoạch](README.md). Trạng thái của một lần kiểm lịch sử được giữ theo phiên bản của lần đó.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.3` | 11–14/11/2026 | Khởi tạo đặc tả tra cứu, xuất dữ liệu và kiểm định chuỗi băm; đồng bộ với `common` và OpenAPI. |
| `v1.0` | 18/11/2026 | Chuẩn hóa văn phong tiếng Việt, cập nhật kiến trúc `AuditQueryPort` / `AuditDetailProjection` / `AuditChainJdbcVerifier` và đồng bộ phân quyền `DEC-ID-001`. |

| Ngày | Thay đổi cấu trúc |
|---|---|
| 13/12/2026 | Chuẩn hóa mục tiêu, nguồn/phụ thuộc, đầu việc/AC, đặc tả, kiểm chứng và điều kiện đóng theo cấu trúc task Transfer. Giữ nội dung và kết quả lịch sử. |

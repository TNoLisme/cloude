# BE-AUD-01 — Báo cáo Kiểm chứng Audit Writer

> **Dự án:** Digital Banking MVP · **Owner:** Thịnh
> **Mã tài liệu:** `BE-MOD-AUDIT-01-REPORT`
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Đã kiểm chứng thành phần (`Component Verified` — 139 tests PASS trên PostgreSQL 16 Testcontainers)
> **Đặc tả công việc:** [BE-AUD-01-audit-writer.md](../BE-AUD-01-audit-writer.md)

---

## 1. Trạng thái và phạm vi

Báo cáo giữ kết quả thành phần tại mốc 18/11/2026. Các dòng chờ tích hợp bên dưới phản ánh thời điểm đó. Đầu việc AUD-01.1–3 được nhóm lại trong task ngày 13/12; tên bài kiểm thử gốc và cặp expected/actual trong ma trận bên dưới dùng để đối chiếu từng tiêu chí.

## 2. Nguồn yêu cầu và tiêu chí nghiệm thu

[Thiết kế module](../../design.md) và [kế hoạch task](../README.md) ghi mã BR/FR/AC, trách nhiệm và đầu ra. Ma trận kiểm chứng ở mục 5 dẫn tới tên test cụ thể. Với các ca transaction liên module, đối chiếu thêm [report tích hợp](../../../../workofteam/integration%20modules/BE-INT-07-verification.md).

## 3. Môi trường và phiên bản nguồn

Môi trường được ghi trong báo cáo gốc là kiểm thử thành phần, PostgreSQL 16 qua Testcontainers và dữ liệu tổng hợp. Các yêu cầu Java/Docker và lệnh được giữ trong mục 5 khi bản gốc có ghi. Bản báo cáo ngày 18/11 chưa gắn một SHA cố định cho toàn bộ kết quả; tra evidence của mốc tích hợp để lấy revision tương ứng. Đợt sắp xếp ngày 13/12 chỉ đọc artifact đã có.

## 4. Quy trình đối chiếu

1. Chọn tiêu chí trong task, tìm dòng kiểm chứng và tên test ở mục 5.
2. Đọc điều kiện và kết quả mong đợi, rồi đối chiếu kết quả thực tế cùng phạm vi môi trường của lượt chạy.
3. Khi cần tái lập, dùng lệnh trong phần kết quả gốc và chuẩn bị dependency của suite. Lưu lượt chạy mới theo revision và môi trường mới.

## 5. Expected, Actual và artifact gốc

### Ma trận Kiểm chứng (`Verification Matrix`)

| Hạng mục kiểm tra | Lệnh thực thi | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|
| Kiểm tra domain & allowlist snapshot | `./gradlew test --tests '*AuditEventValidatorTest' --tests '*AuditSnapshotContractTest'` | Kiểm tra danh mục hành động, actor/outcome, allowlist theo thực thể, che dấu PII và quy tắc tiền tệ | **67 tests PASS** (40 validator + 27 snapshot contract) | **Verified** |
| Chuẩn hóa JCS & tính chuỗi băm `SHA-256` | `./gradlew test --tests '*AuditCanonicalJsonTest' --tests '*AuditHashingTest' --tests '*JcsCanonicalizerTest'` | Khớp vector RFC 8785 JCS, định dạng `canonical_payload` và công thức `record_hash` | **9 tests Audit + 44 tests Common JCS PASS** | **Verified** |
| Ghi `audit_log` trên PostgreSQL 16 & khóa chuỗi băm | `./gradlew test --tests '*AuditWriterIT'` | Áp dụng migration, kiểm tra `MANDATORY` TX, rollback theo caller, chặn `UPDATE/DELETE/TRUNCATE` với `banking_app`, độ chính xác microsecond UTC, kiểm tra `READ COMMITTED` | **14 tests PASS** trên container PostgreSQL 16.14 cô lập | **Verified** |
| Đua ghi chuỗi băm đồng thời (`Concurrent Chain Writers`) | Nằm trong `AuditWriterIT` | 8 luồng ghi đồng thời tạo thành 1 chuỗi băm liên tục không phân nhánh (`fork`), dữ liệu nghiệp vụ và audit commit nguyên tử | **PASS** | **Verified** |
| Kiểm tra ranh giới kiến trúc (`ArchUnit`) | `./gradlew test --tests '*ModuleBoundaryArchTest' --tests '*AuditBoundaryArchTest'` | Tầng `application` không phụ thuộc trực tiếp vào `adapter/out`; các module khác không import gói nội bộ của `audit` | **PASS** | **Verified** |
| Ghép nối caller thực tế (`identity`, `transfer`, `admin`, `fraud`) | Kiểm thử tích hợp liên module | Ghi nhận đầy đủ sự kiện `C1`/`C2` nguyên tử và `C3` standalone trên luồng nghiệp vụ thật | Chờ mở public port `AuditModuleApi` và ghép nối khi hợp nhất nhánh | **Chờ ghép tích hợp** |

---

### Bằng chứng Kỹ thuật Đã Triển khai

1. **Chuẩn hóa Snapshot ngay khi khởi tạo (`AuditSnapshotValues`):**
   - Chuẩn hóa mọi định danh (`ID`) thành chuỗi số, số tiền (`Money`) thành chuỗi thập phân cố định 2 chữ số lẻ và bộ đếm thành số nguyên an toàn ngay khi tạo bản sao bất biến `AuditEvent`.
   - Đảm bảo cả đầu vào băm JCS và cột `JSONB` lưu trong PostgreSQL nhận cùng một biểu diễn chính xác, loại bỏ hoàn toàn sai lệch dấu phẩy động hoặc ký hiệu số mũ.
2. **Ủy quyền RFC 8785 JCS và `SHA-256` cho `common`:**
   - `AuditCanonicalJson` kiểm tra độ sâu và kiểu dữ liệu Java rồi gọi `common.crypto.JcsCanonicalizer`; `AuditHashing` gọi `common.crypto.HmacService.sha256Hex`.
3. **Bảo đảm tính tuần tự của chuỗi băm (`READ COMMITTED` + `pg_advisory_xact_lock`):**
   - `AuditJdbcWriter` kiểm tra giao dịch hiện tại đang ở mức cô lập `READ COMMITTED` trước khi lấy khóa `pg_advisory_xact_lock(hashtextextended('audit:chain', 0))`, ngăn chặn hiện tượng chụp snapshot cũ (`REPEATABLE READ`) gây phân nhánh chuỗi băm khi có nhiều giao dịch chờ khóa.
4. **Tách bạch ranh giới Ports & Adapters (`BE-ARCH-00` §4.2):**
   - `AuditRecorder` (`application`) chỉ phụ thuộc vào outbound port `AuditRecordWriterPort` (`application/port`) và trả về `AuditRecordRef`. Toàn bộ câu lệnh SQL, `JdbcTemplate` và khóa advisory nằm trong `AuditJdbcWriter` (`adapter/out`).

---

### Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.5` | 11–14/11/2026 | Triển khai và kiểm chứng `AuditEventValidator`, `AuditCanonicalJson`, `AuditHashing` và `AuditWriterIT` (139 tests PASS). |
| `v0.6`–`v0.8` | 15/11/2026 | Tách `AuditRecordWriterPort`, `AuditRecordRef` (`application/port`) và `AuditJdbcWriter` (`adapter/out`) theo đúng chuẩn kiến trúc `BE-ARCH-00` §4.2. |
| `v1.0` | 18/11/2026 | Chuẩn hóa báo cáo kiểm chứng tiếng Việt và đồng bộ lộ trình ghép nối `DEC-COM-001`. |


## 6. Giới hạn và bàn giao tích hợp

Các số lượng PASS ở đây thuộc snapshot thành phần. Caller thật, quyền HTTP, browser, delivery và dữ liệu tiền chỉ được kết luận khi report tích hợp tương ứng có assertion. [Report tích hợp](../../../../workofteam/integration%20modules/BE-INT-07-verification.md) và [kế hoạch task](../README.md) dẫn đường đọc tiếp. Những ghi nhận lịch sử về tên khóa, migration và chờ ghép giữ nguyên ý nghĩa theo ngày của báo cáo.

## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Bổ sung phạm vi, nguồn/tiêu chí, môi trường/revision, cách đối chiếu và giới hạn theo cấu trúc evidence Transfer. Giữ bảng expected/actual và số liệu gốc. |

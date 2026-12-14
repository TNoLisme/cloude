# BE-AUD-02 — Báo cáo Kiểm chứng Tra cứu & Kiểm định Chuỗi băm Audit

> **Dự án:** Digital Banking MVP · **Owner:** Thịnh
> **Mã tài liệu:** `BE-MOD-AUDIT-02-REPORT`
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Đã kiểm chứng thành phần (`Component Verified` — 171 tests PASS trên PostgreSQL 16 Testcontainers; chờ mở REST Controller & Export)
> **Đặc tả công việc:** [BE-AUD-02-query-export-verification.md](../BE-AUD-02-query-export-verification.md)

---

## 1. Trạng thái và phạm vi

Báo cáo giữ kết quả thành phần tại mốc 18/11/2026. Các dòng chờ tích hợp bên dưới phản ánh thời điểm đó. Đầu việc AUD-02.1–3 được nhóm lại trong task ngày 13/12; tên bài kiểm thử gốc và cặp expected/actual trong ma trận bên dưới dùng để đối chiếu từng tiêu chí.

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

| Hạng mục kiểm tra | Thủ tục / Bài kiểm thử | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|
| Hợp đồng lọc & phân trang (`AuditSearchQuery`) | `AuditQueryContractTest` (6 tests), `AuditQuerySqlTest` (4 tests) | Điền mặc định `from`/`to` độc lập, giới hạn 366 ngày, phân trang 0-based `size` 1–100, whitelist sort `occurredAt,desc\|asc`, không dùng `SELECT *` | **10/10 tests PASS** | **Verified** |
| Bộ lọc bảo vệ khi đọc (`AuditDetailProjection`) | `AuditDetailProjectionTest` (26 tests) | Cưỡng chế allowlist trên 14 loại thực thể và `FRAUD_FLAG.matchedValue`, chặn số thực dấu phẩy động/số mũ, giới hạn raw JSONB `<= 64 KiB` (compact `<= 32 KiB`) và `<= 4096` nút (hỗ trợ tới 512 mã quyền) | **26/26 tests PASS** | **Verified** |
| Dịch vụ tra cứu & ánh xạ OpenAPI DTO (`AuditQueryService`) | `AuditQueryServiceTest` (9 tests) | Chỉ phụ thuộc vào `AuditQueryPort`, trả về `AuditPageView` và `AuditDetailView` phẳng theo `allOf: AuditSummary`, trả `404 AUDIT_NOT_FOUND` khi không tồn tại | **9/9 tests PASS** | **Verified** |
| Truy vấn & kiểm định trên PostgreSQL 16 (`AuditQueryJdbcStoreIT`) | `AuditQueryJdbcStoreIT` (16 tests) | Tie-break `(occurred_at, audit_id)`, kết hợp bộ lọc `AND` + `reference`, khoảng trống sequence sau rollback hợp lệ, `occurred_at` không đơn điệu hợp lệ, xóa dòng giữa chuỗi bị phát hiện `MISMATCH`, round-trip 512 roleCodes | **16/16 tests PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Kiểm định chuỗi băm (`AuditChainVerifier`) | `AuditChainVerifierTest` (10 tests) | Quét theo lô keyset tới `upperAuditId`, phát hiện sửa cột hiển thị mà không sửa payload, phát hiện sai `prev_hash`/`record_hash` hoặc `hash_version` lạ | **10/10 tests PASS** | **Verified** |
| Ranh giới kiến trúc Hexagonal (`ArchUnit`) | `ModuleBoundaryArchTest` (10 tests), `AuditBoundaryArchTest` (3 tests) | Tầng `application` không phụ thuộc `adapter/out`; các module khác không import gói nội bộ của `audit` | **13/13 rules PASS** | **Verified** |
| Xuất file `CSV`/`JSONL` & REST Controller (`API-AUD-01..03`) | Kiểm thử tích hợp HTTP với `IdentitySessionAuthenticator` thật | Phân quyền `AUDIT_READ` / `AUDIT_EXPORT`, trả `413 EXPORT_TOO_LARGE` khi vượt `maxRows`, commit `AUDIT_EXPORTED` (`C2`) trước khi gửi file | Chờ ghép nối REST Controller và `AuditExportService` | **Chờ ghép tích hợp** |

---

### Kết quả Chạy Kiểm thử Tổng hợp

Lệnh tái lập toàn bộ bộ kiểm thử của module `audit` và ranh giới kiến trúc:

```bash
./gradlew test \
  --tests '*AuditQueryContractTest' \
  --tests '*AuditQuerySqlTest' \
  --tests '*AuditQueryJdbcStoreIT' \
  --tests '*AuditDetailProjectionTest' \
  --tests '*AuditQueryServiceTest' \
  --tests '*AuditChainVerifierTest' \
  --tests '*AuditWriterIT' \
  --tests '*AuditEventValidatorTest' \
  --tests '*AuditSnapshotContractTest' \
  --tests '*AuditCanonicalJsonTest' \
  --tests '*AuditHashingTest' \
  --tests '*ModuleBoundaryArchTest' \
  --tests '*AuditBoundaryArchTest'
```

- **Kết quả:** `BUILD SUCCESSFUL` — **171 tests PASS**, `0` thất bại, `0` lỗi, `0` bỏ qua.

---

Chi tiết lựa chọn lưu trữ và ánh xạ tới bài kiểm thử nằm trong [task triển khai](../BE-AUD-02-query-export-verification.md).


## 6. Giới hạn và bàn giao tích hợp

Các số lượng PASS ở đây thuộc snapshot thành phần. Caller thật, quyền HTTP, browser, delivery và dữ liệu tiền chỉ được kết luận khi report tích hợp tương ứng có assertion. [Report tích hợp](../../../../workofteam/integration%20modules/BE-INT-07-verification.md) và [kế hoạch task](../README.md) dẫn đường đọc tiếp. Những ghi nhận lịch sử về tên khóa, migration và chờ ghép giữ nguyên ý nghĩa theo ngày của báo cáo.

## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Bổ sung phạm vi, nguồn/tiêu chí, môi trường/revision, cách đối chiếu và giới hạn theo cấu trúc evidence Transfer. Giữ bảng expected/actual và số liệu gốc. |

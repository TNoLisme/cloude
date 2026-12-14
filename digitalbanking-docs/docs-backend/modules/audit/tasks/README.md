# Kế hoạch triển khai module `audit`

> **Dự án:** Digital Banking MVP
> **Owner:** Thịnh
> **Ngày đối chiếu:** 13/12/2026
> **Nguồn thiết kế:** [Thiết kế chi tiết](../design.md)

## 1. Checklist và thứ tự phụ thuộc

| Task | Công việc | Phụ thuộc | Nơi đối chiếu trạng thái |
|---|---|---|---|
| [BE-AUD-01](BE-AUD-01-audit-writer.md) | Ghi Audit và chuỗi băm | Common cung cấp JCS/hash/context; Identity cung cấp actor; Transfer/Admin/Fraud gọi public API và giữ transaction nghiệp vụ. | [Báo cáo theo mốc](evidence/BE-AUD-01-verification-report.md) |
| [BE-AUD-02](BE-AUD-02-query-export-verification.md) | Tra cứu, xuất và kiểm định Audit | Identity cấp AUDIT_READ/AUDIT_EXPORT; Audit Writer ghi sự kiện xuất; Common cung cấp lỗi và masking. | [Báo cáo theo mốc](evidence/BE-AUD-02-verification-report.md) |
| [BE-AUD-03](BE-AUD-03-retention-legal-hold.md) | Lưu giữ và bảo toàn chứng cứ | Admin/Identity điều phối maker–checker và OTP của hold; Audit sở hữu hold/policy/checkpoint; storage cấu hình tường minh. | [Báo cáo theo mốc](../../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md) |

Thứ tự phụ thuộc: AUD-01 cung cấp writer cho sự kiện xuất và thay đổi hold/archive; AUD-02 và AUD-03 dùng lại writer và kiểm độc lập theo trách nhiệm.

## 2. Chi tiết công việc và tiêu chí nghiệm thu

### [BE-AUD-01 — Ghi Audit và chuỗi băm](BE-AUD-01-audit-writer.md)

**Nguồn yêu cầu:** FR-034–038; AC-018–022/034.

| Đầu việc | Tiêu chí |
|---|---|
| AUD-01.1 · Kiểm sự kiện và dữ kiện | Kiểm action/class/actor/outcome và allowlist trước khi ghi; giữ biểu diễn ID/Money chính xác và correlation/request ID. |
| AUD-01.2 · Ghi nối tiếp và transaction | C1/C2 MANDATORY cùng transaction caller; dùng chung khóa chuỗi, lấy prev_hash và append. Lỗi ghi làm hoàn tác transaction tương ứng. |
| AUD-01.3 · Sự kiện bảo mật và ranh giới | C3 standalone/fallback giữ quyết định từ chối. C4 theo catalog có thể chỉ log/metric. Consumer gọi public API, không ghi bảng audit trực tiếp. |

### [BE-AUD-02 — Tra cứu, xuất và kiểm định Audit](BE-AUD-02-query-export-verification.md)

**Nguồn yêu cầu:** FR-034–038; AC-018–022.

| Đầu việc | Tiêu chí |
|---|---|
| AUD-02.1 · Tra cứu có quyền và giới hạn | Bộ lọc/phân trang/sort theo hợp đồng; projection allowlist và dữ liệu đã che. Bản ghi vắng trả AUDIT_NOT_FOUND. |
| AUD-02.2 · Xuất dữ liệu có dấu vết | Chỉ quyền AUDIT_EXPORT của Auditor; kiểm maxRows, ghi AUDIT_EXPORTED trước khi trả file. Vượt giới hạn trả EXPORT_TOO_LARGE. |
| AUD-02.3 · Kiểm toàn vẹn | Verifier kiểm prev_hash/record_hash/hash version và payload theo giới hạn snapshot. Sequence gap do rollback và thời gian không đơn điệu được xử lý đúng. |

### [BE-AUD-03 — Lưu giữ và bảo toàn chứng cứ](BE-AUD-03-retention-legal-hold.md)

**Nguồn yêu cầu:** BR-041; FR-053; DEC-FINAL-004.

| Đầu việc | Tiêu chí |
|---|---|
| AUD-03.1 · Lưu giữ theo chính sách | Giữ nguồn tối thiểu 5 năm theo lịch, archive copy sau 4 năm. MVP giữ nguyên nguồn và không cung cấp purge runtime. |
| AUD-03.2 · Hold và archive | Bất kỳ hold ACTIVE nào chặn toàn batch. Kiểm chuỗi, sao chép mã hóa, kiểm artifact, kiểm lại hold trước ghi checkpoint. |
| AUD-03.3 · Checkpoint và phục hồi lỗi | Checkpoint và RETENTION_ARCHIVED C2 cùng transaction. Lỗi Audit hoàn tác checkpoint; file tồn tại riêng chưa chứng minh archive đã commit. |


## 3. Kiểm thử độc lập và kiểm tra sau khi ghép module

Khi phát triển độc lập, dùng fake/mock trong test theo hợp đồng provider trong Modules contract. Các vector biên và lỗi phải giữ cùng ý nghĩa khi chạy lại với provider thật. Test PostgreSQL xác minh ràng buộc, transaction và concurrency. API/browser xác minh thêm quyền và hành trình thực tế trong môi trường ghi ở report.

## 4. Quy tắc cập nhật tiến độ

Đầu việc chỉ được ghi đạt trong phạm vi bằng chứng đã chạy. Khi ghi mốc tích hợp, thêm report có revision và môi trường thay vì sửa kết quả component cũ. Ghi người review khi có xác nhận thực tế. Theo dõi dữ kiện còn thiếu bằng tiêu chí và owner chịu trách nhiệm.

## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Lập kế hoạch và tiêu chí từ các task hiện có, theo cấu trúc kế hoạch Transfer. |

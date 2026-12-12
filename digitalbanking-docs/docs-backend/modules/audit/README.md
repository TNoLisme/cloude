# Audit — truy vết ai đã làm gì

**Đọc trước:** [Thiết kế nghiệp vụ](design.md). Các đặc tả triển khai nằm trong `tasks/`, báo cáo kiểm riêng module nằm trong `tasks/evidence/`.


**Phụ trách: Thịnh.** Khi có tranh chấp, người tra soát cần biết giao dịch nào bị tác động, ai đã thực hiện hành động và kết quả là gì. Mã liên kết (correlation ID) giúp lần theo các bước của cùng một yêu cầu. Chuỗi băm giúp phát hiện thay đổi trong dữ liệu đã ghi.

| Task | Quyết định nghiệp vụ và lý do | Đặc tả | Kiểm chứng |
|---|---|---|---|
| BE-AUD-01 · Ghi nhật ký | Kết quả tiền và nhật ký bắt buộc phải được ghi cùng nhau để tránh tình huống tiền đã chuyển nhưng thiếu dấu vết. Quyết định thẩm định cờ cũng phải lưu cùng nhật ký người xử lý. | [Ghi sự kiện](tasks/BE-AUD-01-audit-writer.md) | [Kiểm riêng Audit](tasks/evidence/BE-AUD-01-verification-report.md) |
| BE-AUD-02 · Tra cứu và xuất | Nhân sự có quyền được tra cứu. Quyền xuất tệp dành cho Auditor vì một tệp có thể chứa nhiều bản ghi. Việc xuất cũng để lại dấu vết. | [Tra cứu, xuất, kiểm tra chuỗi](tasks/BE-AUD-02-query-export-verification.md) | [Báo cáo kiểm tra](tasks/evidence/BE-AUD-02-verification-report.md) |
| BE-AUD-03 · Lưu giữ | Archive tạo bản sao và giữ dữ liệu gốc. Khi có yêu cầu bảo toàn chứng cứ đang hiệu lực, toàn bộ đợt archive tạm dừng. | [Lưu giữ và legal hold](tasks/BE-AUD-03-retention-legal-hold.md) | [Kế hoạch kiểm ban đầu](tasks/BE-AUD-03-historical-test-plan.md) · [Kết quả FINAL-FIX](../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md) |

**Căn cứ.** [BRD, BR-024–028 và BR-041](../../../docs-common/02.%20BRD.md) · [SRS, FR-034–038 và FR-053](../../../docs-common/03.%20SRS.md) · [Thiết kế Audit](../../../docs-common/design/01.%20audit-traceability.md) · [Hợp đồng module, §11.1](../../../docs-common/design/05.%20Modules%20contract.md)

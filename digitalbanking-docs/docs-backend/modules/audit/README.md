# Audit — truy vết ai đã làm gì

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** BE-MOD-AUDIT-00
> **Ngày đối chiếu:** 13/12/2026
> **Owner:** Thịnh
> **Trạng thái:** Chỉ mục thiết kế, task và kết quả theo từng mốc; tham chiếu report để xác định phạm vi đã kiểm.

- [Thiết kế chi tiết](design.md) gồm truy vết yêu cầu, interface, dữ liệu, endpoint, luồng transaction, Audit/Security và kiểm thử.
- [Kế hoạch và checklist triển khai](tasks/README.md) gồm phụ thuộc, đầu việc, tiêu chí nghiệm thu và đường dẫn bằng chứng từng task.


**Cách đọc:** [Thiết kế chi tiết](design.md) giải thích nghiệp vụ và kỹ thuật; `tasks/` chứa đặc tả triển khai, còn `tasks/evidence/` lưu kết quả kiểm chứng theo từng mốc.


**Phụ trách: Thịnh.** Khi có tranh chấp, người tra soát cần biết giao dịch nào bị tác động, ai đã thực hiện hành động và kết quả là gì. Mã liên kết (correlation ID) giúp lần theo các bước của cùng một yêu cầu. Chuỗi băm giúp phát hiện thay đổi trong dữ liệu đã ghi.

## Tra cứu theo slide và phần thực hiện

| Nội dung | Thiết kế | Code thực hiện | Bằng chứng |
|---|---|---|---|
| Ghi sự kiện và nối chuỗi băm | [Thiết kế Audit](design.md) | [AuditRecorder](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditRecorder.java) · [AuditJdbcWriter](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/AuditJdbcWriter.java) | [Báo cáo writer](tasks/evidence/BE-AUD-01-verification-report.md) · [INT07-04](../../workofteam/integration%20modules/BE-INT-07-verification.md) |
| Tra cứu, kiểm tra và xuất | [Quyền và xuất dữ liệu](design.md) | [AuditController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java) · [Bộ kiểm chuỗi](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/AuditChainJdbcVerifier.java) | [Báo cáo tra cứu và kiểm chuỗi](tasks/evidence/BE-AUD-02-verification-report.md) |
| Audit bắt buộc gặp lỗi | [Ranh giới transaction](design.md) | [AuditRecorder](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditRecorder.java) | [INT07-04: rollback T2](../../workofteam/integration%20modules/BE-INT-07-verification.md) |
| Lưu trữ và bảo toàn chứng cứ | [Đặc tả retention và legal hold](tasks/BE-AUD-03-retention-legal-hold.md) | [Dịch vụ archive](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/RetentionArchiveService.java) | [FINAL-FIX: retention](../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md) |

**Ví dụ:** nhân viên xử lý một cờ Fraud. Quyết định trên cờ và nhật ký bắt buộc được lưu trong cùng transaction; nếu ghi nhật ký thất bại, transaction đó phải hoàn tác. Chuỗi băm giúp phát hiện thay đổi khi kiểm định, nhưng không tự chứng minh dữ kiện ban đầu là đúng.

## Tài liệu theo đầu việc

| Task | Quyết định nghiệp vụ và lý do | Đặc tả | Kiểm chứng |
|---|---|---|---|
| BE-AUD-01 · Ghi nhật ký | Kết quả tiền và nhật ký bắt buộc phải được ghi cùng nhau để tránh tình huống tiền đã chuyển nhưng thiếu dấu vết. Quyết định thẩm định cờ cũng phải lưu cùng nhật ký người xử lý. | [Ghi sự kiện](tasks/BE-AUD-01-audit-writer.md) | [Kiểm riêng Audit](tasks/evidence/BE-AUD-01-verification-report.md) |
| BE-AUD-02 · Tra cứu và xuất | Nhân sự có quyền được tra cứu. Quyền xuất tệp dành cho Auditor vì một tệp có thể chứa nhiều bản ghi. Việc xuất cũng để lại dấu vết. | [Tra cứu, xuất, kiểm tra chuỗi](tasks/BE-AUD-02-query-export-verification.md) | [Báo cáo kiểm tra](tasks/evidence/BE-AUD-02-verification-report.md) |
| BE-AUD-03 · Lưu giữ | Archive tạo bản sao và giữ dữ liệu gốc. Khi có yêu cầu bảo toàn chứng cứ đang hiệu lực, toàn bộ đợt archive tạm dừng. | [Lưu giữ và legal hold](tasks/BE-AUD-03-retention-legal-hold.md) | [Kế hoạch kiểm ban đầu](tasks/BE-AUD-03-historical-test-plan.md) · [Kết quả FINAL-FIX](../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md) |

**Căn cứ.** [BRD, BR-024–028 và BR-041](../../../docs-common/02.%20BRD.md) · [SRS, FR-034–038 và FR-053](../../../docs-common/03.%20SRS.md) · [Thiết kế Audit](../../../docs-common/design/01.%20audit-traceability.md) · [Hợp đồng module, §11.1](../../../docs-common/design/05.%20Modules%20contract.md)


## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Đồng bộ chỉ mục với cấu trúc thiết kế chi tiết và kế hoạch task theo Transfer. |

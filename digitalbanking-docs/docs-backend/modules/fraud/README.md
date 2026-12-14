# Fraud — phát hiện và thẩm định giao dịch bất thường

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** BE-MOD-FRAUD-00
> **Ngày đối chiếu:** 13/12/2026
> **Owner:** Thịnh
> **Trạng thái:** Chỉ mục thiết kế, task và kết quả theo từng mốc; tham chiếu report để xác định phạm vi đã kiểm.

- [Thiết kế chi tiết](design.md) gồm truy vết yêu cầu, interface, dữ liệu, endpoint, luồng transaction, Audit/Security và kiểm thử.
- [Kế hoạch và checklist triển khai](tasks/README.md) gồm phụ thuộc, đầu việc, tiêu chí nghiệm thu và đường dẫn bằng chứng từng task.


**Cách đọc:** [Thiết kế chi tiết](design.md) giải thích nghiệp vụ và kỹ thuật; `tasks/` chứa đặc tả triển khai, còn `tasks/evidence/` lưu kết quả kiểm chứng theo từng mốc.


**Phụ trách: Thịnh.** Khách hàng cần được nhắc khi đang chuẩn bị một giao dịch có dấu hiệu lạ. Nhân viên vận hành cần xem xét những lệnh chuyển đã được hệ thống tiếp nhận. Hai nhu cầu này phát sinh ở hai thời điểm và tạo ra hai kết quả khác nhau.

| Thời điểm | Ai làm gì? | Kết quả và lý do thiết kế |
|---|---|---|
| Khách đang nhập lệnh | Advisory đánh giá bản nháp và hiển thị mức cảnh báo nếu có. | Khách có thể kiểm tra lại người nhận hoặc số tiền trước khi xác nhận. Cảnh báo không tạo cờ hậu kiểm. [Ca C1–C5 trên trình duyệt QA](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md#kết-quả-theo-case) |
| Hệ thống xử lý lệnh đã tiếp nhận | Transfer gọi bộ quy tắc Fraud trước khi ghi nợ và ghi có. | Khi khớp quy tắc mặc định về giá trị lớn hoặc tần suất cao, hệ thống tạo cờ để Operations xem xét. Cờ lưu phiên bản quy tắc để giải thích kết quả về sau. [INT07-01, biên 4/5/6 intent](../../workofteam/integration%20modules/BE-INT-07-verification.md) |
| Sau khi có cờ | Operations đọc dữ kiện và chọn cho qua, đánh dấu chặn, chuyển xem xét tiếp hoặc đóng cờ. | Quyết định và nhật ký về người quyết định được lưu cùng nhau. Việc xử lý cờ không đảo một giao dịch đã hoàn tất. [VP-17, quyết định BLOCK, audit và đối chiếu tiền trước/sau](../../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md) |

## Tra cứu theo slide và phần thực hiện

| Nội dung | Thiết kế | Code thực hiện | Bằng chứng |
|---|---|---|---|
| Fraud: giá trị lớn và tần suất | [Quy tắc và ví dụ](design.md) | [Bộ đánh giá quy tắc](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/FraudRuleEvaluator.java) | [INT07-01 và INT07-02](../../workofteam/integration%20modules/BE-INT-07-verification.md) |
| Fraud: thẩm định cờ | [Đặc tả thẩm định](tasks/BE-FRD-01-rules-and-review.md) | [Dịch vụ thẩm định](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/application/FraudReviewService.java) | [VP-17: thẩm định và đối chiếu tiền](../../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md) |
| AI Advisory: cảnh báo trước xác nhận | [Cách chọn kết quả](design.md) · [Tích hợp SystemOne](tasks/BE-AI-05-integrated-systemone.md) | [Dịch vụ đánh giá bản nháp](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/PreTransferAdvisoryService.java) | [Chỉ mục bằng chứng Advisory](tasks/evidence/BE-AI-verification-index.md) |
| AI Advisory: C1–C5 và Burst | [Điều kiện từng tình huống](demo/BE-AI-07-cases-and-demo.md) | [Chính sách các tình huống](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/AdvisoryScenarioPolicy.java) | [Tích hợp ngày 09/12](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md) |

Bảng code chỉ ra thành phần chính; phần phối hợp Transfer, Audit và giao diện được giải thích trong tài liệu và báo cáo liên kết. Mỗi báo cáo ghi rõ môi trường, phiên bản và phạm vi của lượt kiểm.

## Chọn tài liệu theo câu hỏi

| Bạn cần biết | Tài liệu |
|---|---|
| Nhu cầu, điều kiện gắn cờ và tiêu chí chấp nhận là gì? | [BRD, BR-035–037](../../../docs-common/02.%20BRD.md) · [SRS, FR-044–048 và AC-026/027](../../../docs-common/03.%20SRS.md) |
| Lệnh thứ mấy bị gắn cờ? Ai được xử lý cờ? | [Thiết kế Fraud, §4, §6.3 và §7](../../../docs-common/design/03.%20fraud-detection-rules.md) · [BE-FRD-01, đặc tả module](tasks/BE-FRD-01-rules-and-review.md) |
| Fraud kết nối Transfer và Admin thế nào? | [Hợp đồng module, §11.2](../../../docs-common/design/05.%20Modules%20contract.md) · [Admin và quyền hậu kiểm, §3–4](../admin/BE-ADM-01-fraud-audit-integration.md) |
| Vì sao bản nháp được cảnh báo? Nếu SystemOne không trả điểm thì sao? | [Thiết kế Advisory](../../../docs-common/design/06.%20transfer-advisory.md) · [BE-AI-05, quy tắc kết hợp và dữ liệu](tasks/BE-AI-05-integrated-systemone.md) |
| Giải thích từng tình huống và cho ví dụ thế nào? | [BE-AI-07, kịch bản C1–C5 và burst](demo/BE-AI-07-cases-and-demo.md) |
| Đã kiểm chứng đến đâu? | [BE-FRD-01, kiểm riêng Fraud](tasks/evidence/BE-FRD-01-verification-report.md) · [BE-INT-07, tích hợp chuyển tiền](../../workofteam/integration%20modules/BE-INT-07-verification.md) · [Advisory, chỉ mục bằng chứng](tasks/evidence/BE-AI-verification-index.md) |
| Bàn giao kiểm thử hoặc tìm phương án cũ ở đâu? | [BE-AI-06, checklist bàn giao](archive/BE-AI-06-acceptance-handover.md) · [Hồ sơ nghiên cứu, QA và tích hợp cũ](archive/README.md) |

**Ví dụ.** Một khách có sáu lệnh nhỏ được tiếp nhận trong mười phút. Lệnh thứ sáu có thể khớp quy tắc tần suất dù từng lệnh đều dưới ngưỡng giá trị lớn. Nếu khách bấm lại cùng yêu cầu và được trả kết quả cũ, hệ thống không đếm thêm một lệnh.


## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Đồng bộ chỉ mục với cấu trúc thiết kế chi tiết và kế hoạch task theo Transfer. |

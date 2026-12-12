# Fraud — phát hiện và thẩm định giao dịch bất thường

**Đọc trước:** [Thiết kế nghiệp vụ](design.md). Các đặc tả triển khai nằm trong `tasks/`, báo cáo kiểm riêng module nằm trong `tasks/evidence/`.


**Phụ trách: Thịnh.** Khách hàng cần được nhắc khi đang chuẩn bị một giao dịch có dấu hiệu lạ. Nhân viên vận hành cần xem xét những lệnh chuyển đã được hệ thống tiếp nhận. Hai nhu cầu này phát sinh ở hai thời điểm và tạo ra hai kết quả khác nhau.

| Thời điểm | Ai làm gì? | Kết quả và lý do thiết kế |
|---|---|---|
| Khách đang nhập lệnh | Advisory đánh giá bản nháp và hiển thị mức cảnh báo nếu có. | Khách có thể kiểm tra lại người nhận hoặc số tiền trước khi xác nhận. Cảnh báo không tạo cờ hậu kiểm. [Ca C1–C5 trên trình duyệt QA](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md#kết-quả-theo-case) |
| Hệ thống xử lý lệnh đã tiếp nhận | Transfer gọi bộ quy tắc Fraud trước khi ghi nợ và ghi có. | Khi khớp quy tắc mặc định về giá trị lớn hoặc tần suất cao, hệ thống tạo cờ để Operations xem xét. Cờ lưu phiên bản quy tắc để giải thích kết quả về sau. [INT07-01, biên 4/5/6 intent](../../workofteam/integration%20modules/BE-INT-07-verification.md) |
| Sau khi có cờ | Operations đọc dữ kiện và chọn cho qua, đánh dấu chặn, chuyển xem xét tiếp hoặc đóng cờ. | Quyết định và nhật ký về người quyết định được lưu cùng nhau. Việc xử lý cờ không đảo một giao dịch đã hoàn tất. [VP-17, quyết định BLOCK, audit và đối chiếu tiền trước/sau](../../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md) |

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

# Fraud và cảnh báo trước chuyển tiền

## 1. Khách đang nhập nháp

Khách có thể dừng lại kiểm tra người nhận trước khi xác nhận. Advisory chỉ đánh giá dữ kiện của bản nháp hiện tại. Khách có thể sửa, bỏ nháp hoặc tiếp tục. Xác nhận và OTP vẫn theo luồng Transfer. Bảng dưới mô tả kết quả khách nhìn thấy và nguồn quyết định lưu trong vết đánh giá.


Rule C1–C5 và customer-wide burst cung cấp kết quả/facts cho SystemOne. Không có ML/training, thang điểm rule hoặc weighted fusion.

| Điều kiện | Kết quả khách hàng | Decision source trong trace |
|---|---|---|
| Provider SUCCESS, score >= red threshold | WARNING / RED | PROVIDER |
| Provider SUCCESS, yellow <= score < red | WARNING / YELLOW | PROVIDER |
| Provider SUCCESS, score < yellow | NO_WARNING / NONE; bỏ case/câu hỏi cảnh báo cũ | PROVIDER |
| Provider không có kết quả hợp lệ, rule WARNING | WARNING / YELLOW theo rule | RULE |
| Provider không có kết quả hợp lệ, rule NO_WARNING | NO_WARNING / NONE | RULE |
| Rule thiếu dữ liệu hoặc không khả dụng và không có provider hợp lệ | Giữ INSUFFICIENT_HISTORY hoặc UNAVAILABLE, level NONE | NONE |

**Quyết định và đánh đổi.** Theo DEC-AI-04, khách nhận một mức cảnh báo cho mỗi bản nháp. Khi SystemOne trả điểm hợp lệ, mức cuối dựa trên điểm đó. Ví dụ, nếu quy tắc phát hiện dấu hiệu bất thường nhưng điểm dưới 0,70, khách sẽ không thấy lời nhắc của quy tắc. Ngược lại, điểm cao có thể làm xuất hiện cảnh báo chung ngay cả khi chưa có tình huống C1–C5 tương ứng. Khi dịch vụ thiếu điểm hợp lệ, hệ thống vẫn có thể nhắc khách dựa trên quy tắc. [Quyết định DEC-AI-04](../../../../DECISIONS.md#dec-ai-04--provider-led-two-tier-warning-với-rule-input--fallback-08122026)

Cấu hình QA v2 dùng ngưỡng vàng 0,70 và đỏ 0,90. Các ca biên với dịch vụ chấm điểm mô phỏng kiểm việc chọn màu và xử lý lỗi. Muốn kết luận cách chọn này giảm cảnh báo nhầm hoặc đo nguy cơ bỏ sót, cần đối chiếu với dữ liệu có nhãn độc lập. Hai ngưỡng hiện tại chưa được hiệu chuẩn. [Báo cáo tích hợp, kết quả theo tình huống](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md#kết-quả-theo-case)

Hệ thống đọc ngưỡng theo phiên bản và thời điểm hiệu lực của cấu hình. Khi cấu hình thiếu, chồng lấn hoặc sai, hệ thống không tự dùng ngưỡng 0. Với nháp thiếu trung vị lịch sử tài khoản nguồn hoặc có kết quả quy tắc UNAVAILABLE, hệ thống bỏ qua bước gọi SystemOne.

C2/C5 tối đa một câu hỏi khi cảnh báo tương ứng được hiển thị. Đáp án chỉ ở FE, không gửi provider/audit/hash. Khách không thấy score, model, timeout hoặc nguồn fallback. Confirm không bị assessment khóa; advisory không quyết định OTP/limit/settlement/ledger.


## 2. Hệ thống đã tiếp nhận lệnh

Transfer đưa lệnh qua Fraud trước khi ghi nợ, ghi có. Quy tắc tần suất mặc định đếm các intent đã tiếp nhận của cùng khách hàng trong 600 giây. Đủ năm intent vẫn chưa vượt ngưỡng. Intent thứ sáu có thể tạo cờ kể cả khi từng khoản đều nhỏ. Phát lại kết quả lệnh cũ không tạo thêm intent. Cờ ghi phiên bản quy tắc để sau này Operations giải thích được vì sao lệnh bị đánh dấu.

## 3. Nhân viên xử lý cờ

Operations xem dữ kiện và chọn quyết định. ESCALATE chuyển cờ sang UNDER_REVIEW để tiếp tục xem xét. BLOCK đánh dấu cờ BLOCKED. Một giao dịch đã hoàn tất giữ nguyên vì đối tượng được thẩm định là cờ. Quyết định và nhật ký người quyết định phải được lưu cùng nhau.

| Tiêu chí | Nguồn quy định | Nơi đối chiếu kết quả |
|---|---|---|
| 4, 5, 6 intent cho lần lượt 0, 0, 1 cờ tần suất | [Thiết kế Fraud §6.3](../../../docs-common/design/03.%20fraud-detection-rules.md), SRS FR-044–048 | [BE-INT-07, dòng INT07-01](../../workofteam/integration%20modules/BE-INT-07-verification.md) |
| Operations thẩm định theo trạng thái cờ và ghi audit | [Thiết kế Fraud §7](../../../docs-common/design/03.%20fraud-detection-rules.md) | [VP-17, kiểm luồng review](../../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md) |
| Nháp C1–C5, burst và các mức cảnh báo | [Ma trận Advisory](../../../docs-common/design/07.%20transfer-advisory-scenarios-acceptance.md) | [Báo cáo ngày 09/12, bảng theo case và môi trường](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md) |

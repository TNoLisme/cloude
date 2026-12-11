# BE-AI-04 — Nghiên cứu shadow theo cặp giao dịch

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

> 06/12/2026 · Đang phát triển, chưa tích hợp runtime, chưa được BA/Risk/Security phê duyệt.

## Mục tiêu và phạm vi

Bổ sung nền tảng tính thử độ gần theo thời gian và các tình huống theo cặp gửi → nhận nhằm nghiên cứu phát hiện khoản thứ hai sớm hơn. Đây là cảnh báo advisory, không đổi T1/T2, hạn mức, OTP hoặc quyết định giao dịch. Không đưa model ML/training vào runtime.

## Thiết kế và hợp đồng

`TransactionHistory.advisoryPairShadow` là projection chỉ đọc do Transfer sở hữu. Đầu vào là customer, source, destination, [from,to) và ngân sách. Chỉ tính COMPLETED; 24h là [to-24h,to). Tối đa 500 giao dịch mới nhất của đúng cặp trong cửa sổ, đọc thêm một dòng để phát hiện cắt mẫu; quá giới hạn trả empty thay vì coi lịch sử thiếu là đầy đủ. Baseline cặp lấy trước 24h, số ngày tính theo UTC, median và số mẫu phải được cân nhắc trước sử dụng. Recent có count/tổng thực, count/tổng suy giảm half-life 2h, khoản gần nhất và tuổi. Đây là tham số thử nghiệm, không phải policy duyệt; giới hạn 90 ngày không chứng minh người nhận mới ngoài đời.

`AdvisoryScenarioScorer` tính điểm thực nghiệm: quan hệ chưa xuất hiện trong baseline và đúng một giao dịch gần đây kết hợp tỷ lệ tăng số tiền cùng suy giảm; cặp quen có ít nhất ba giao dịch ở ba ngày khác nhau được so median. Thiếu thông tin là unknown, cùng chủ không tính điểm cặp. Nhịp bất thường theo lịch sử cặp chưa có nên interaction chưa được tính. `AdvisoryShadowDecision` có hàm thử phối điểm SystemOne; không coi đó là xác suất, và hai trường hợp mới/quen loại trừ nhau.

## Trạng thái tích hợp

Các thành phần mới **chưa có caller runtime**: không có pipeline shadow, chưa lưu kết quả/feature vào trace, chưa gửi feature mới tới SystemOne, chưa áp dụng trọng số hay thay đổi UI/API hoặc quyết định rule OR SystemOne. Không có cơ chế rollout/disable shadow vì chưa kết nối. Backend đang chạy từ image cũ không có thay đổi này. Chưa coi thử nghiệm là tính năng hoàn thiện.

Khi tích hợp cần đầu tiên review contract liên module tại design/05, đặt feature flag mặc định tắt, budget độc lập không gây trễ hoặc ảnh hưởng kết quả chính, version snapshot và bảo đảm quyền/retention/privacy. Cần chọn và kiểm định policy, hiệu chuẩn score trước fusion, so sánh rule, OR và fusion với hard negatives; SystemOne đã nhận kết quả rule nên không độc lập. Không lộ hoạt động bên nhận hoặc điểm model cho khách.

## Kiểm thử và handover

Unit test kiểm điểm và unknown. PostgreSQL integration test dùng Testcontainers riêng, kiểm scope, median, decay và mẫu bị cắt. Kết quả thực tế tại [verification](BE-AI-04-verification.md); test toán không chứng minh hiệu quả phát hiện. FE/BE QA riêng `advisory-shadow-qa` dùng DB15434, BE18083, frontend5175; chưa có bằng chứng luồng đăng nhập/chuyển tiền hay SystemOne live. Không đụng các volume tồn tại.

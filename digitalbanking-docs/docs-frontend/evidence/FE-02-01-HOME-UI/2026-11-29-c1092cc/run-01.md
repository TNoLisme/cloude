# Phiếu chạy FE-02-01-HOME-UI / run-01

## 1. Định danh và đầu vào

29/11/2026, Codex. Nền `codex/fe-be-v1-integration@c1092cc`, working tree có thay đổi M6/M7/OTP UI trước lượt này. Nguồn đã đọc gồm README FE, tracker FE-02/04, roadmap, lifecycle, FE-02/04, CUST-HOME, iconography, UI/data standards, Common API §8.2/8.4 và OpenAPI v1 1.2.0.

User yêu cầu trang chủ hiển thị số tài khoản, mặc định che tiền và nút mắt để mở. Thẻ bên phải thay nội dung tài khoản bằng 5 giao dịch đi, dấu hỏi chuyển sang 5 giao dịch nhận.

## 2. Kiểm tra sẵn sàng

Người phụ trách FE trả lời câu hỏi trong chat 29/11/2026 “Chốt theo phương án này”. Giữ `accountNumberMasked`, hiển thị 5 giao dịch `COMPLETED` mới nhất của tài khoản đang chọn, mặc định tài khoản đầu tiên và cho đổi khi có nhiều tài khoản. Direction đi dùng `DEBIT`, nhận dùng `CREDIT`, không gộp `INTERNAL`. Dùng thứ tự mặc định server `createdAt,desc` với tie-break transfer ID theo BE hiện có.

## 3. Thay đổi và kịch bản

Đã thêm `V1HomeOverview` cho trang chủ v1. Một thẻ account bên trái và một thẻ recent bên phải, thay thẻ thông tin lặp trước đây. Với nhiều account có bộ chọn. Query page 0/size 5/status COMPLETED, accountId và direction theo scope. Dữ liệu cũ không hiện thay cho chiều mới trong lúc tải. Chi tiết giao dịch mở route đã có và link cuối thẻ mở lịch sử. Loading/rỗng/lỗi và retry độc lập với account.

Nút con mắt điều khiển trạng thái số dư theo account trong bộ nhớ, mặc định che. Catalog icon bổ sung mắt/mắt đóng, dấu hỏi và mũi tên đi/nhận cùng họ SVG outline. Responsive thu thành một cột ở ≤1100 px.

## 4. Đối chiếu hoàn thành

| Đầu ra | Expected | Actual | Kết quả / lệnh |
|---|---|---|---|
| Mặc định và nút mắt | Che số dư, chỉ mở khi bấm, về home/đổi account che lại | Component và Chrome đạt. Không đặt số dư vào text ẩn khi che | Đạt |
| Recent account/direction | Page0/size5/status COMPLETED/accountId/DEBIT. Đổi nhận CREDIT | QA BE trả năm dòng DEBIT. CREDIT trả rỗng, UI có thông báo. Quay DEBIT đúng dữ liệu | Đạt Chrome QA thật |
| Nhiều account và dữ liệu CREDIT | Chọn account mới đổi query và xóa dữ liệu cũ. CREDIT có dòng hiển thị đúng | Test fixture hai account và hai chiều đạt, mask reset theo account | Đạt component |
| Chi tiết recent | Bấm dòng mở chi tiết, về trang chủ che tiền | Chrome đã mở chi tiết có dữ liệu và quay lại default mask | Đạt |
| Responsive | Desktop hai cột, tablet/mobile xếp dọc, không overflow | 1440/768/360 đều 0px overflow sau sửa header wrap. Lượt đầu phát hiện header 768px tràn ngang | Đạt browser, ảnh dưới |
| Checks | TypeScript/lint/format/build/test phù hợp thay đổi đạt | 10/10 test ở 2 file, lint/typecheck/build đạt. Warning chunk size và Zod annotation đã có | `vitest run src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/accounts/v2/CustomerPanels.test.tsx --no-file-parallelism`, `tsc -b`, ESLint vùng sửa, Prettier, `vite build` |

Chrome `158.0.8127.88`, BE QA `18090`, SMS `18091`, FE artifact local `5178`. [qa-home.mjs](qa-home.mjs) nhận `APP_QA_PASSWORD`, `QA_SMS_TOKEN`, `QA_PLAYWRIGHT_MODULE` từ môi trường QA và không ghi secret. Lệnh `node qa-home.mjs` exit 0, không có pageerror. Build cuối có `index-ux2Iw-uy.js`; CSS thay sau sửa header. Lượt này không gọi mutation transfer.

[Desktop tiền đi](home-outgoing-desktop.jpg) · [Desktop tiền nhận rỗng](home-incoming-desktop.jpg) · [Mobile](home-mobile.jpg). Các ảnh được mở xem thực tế. Số tài khoản và counterparty đều lấy từ field masked. Số tiền giao dịch hiển thị theo từng dòng như đặc tả, nút mắt của thẻ account chỉ điều khiển số dư.

## 5. Tài liệu và review

Scope đã chốt trong câu trả lời của người phụ trách FE ngày 29/11/2026. Đã cập nhật CUST-HOME, FE-02/04, iconography, QA guide và tracker. Giao diện mới chờ người dùng xem và góp ý. Chưa commit/push/merge.

## 6. Kết quả lần chạy

Đã thực hiện phạm vi được chốt và kiểm trên API/Chrome QA cùng component. CREDIT có dữ liệu và chọn nhiều account được chứng minh bằng fixture component. QA thật trong lượt này chỉ có CREDIT rỗng. Chờ duyệt thiết kế mới.

# Phiếu chạy FE-REL-V1-M7 / customer UI review

## 1. Định danh và đầu vào

29/11/2026, Codex. Nền `codex/fe-be-v1-integration@c1092cc`, working tree có thay đổi M6/M7 và OTP UI. QA FE `127.0.0.1:5178`, BE M7 `18090`, OpenAPI v1 1.2.0. Người dùng yêu cầu đăng nhập customer để xem UI cần chỉnh. Đã đọc FE README, tracker, FE-02, hướng dẫn QA và các quy tắc browser. Các tiêu chí từ FE-TEST-03/04, FE-UI-04 và thiết kế màn customer áp dụng cho đánh giá tiếp theo.

## 2. Kiểm tra sẵn sàng

Backend QA và frontend đang chạy. User `qa-sender` và OTP từ mailbox QA theo cấu hình local. Chat cho phép đăng nhập và xem UI. Không có quyết định sửa bố cục hoặc nghiệp vụ trong lượt này.

## 3. Thay đổi và kịch bản

Mở trình duyệt in-app hiển thị cho người dùng. Đăng nhập password/OTP, xem Trang chủ, Lịch sử giao dịch, Hạn mức, Hồ sơ, Chuyển tiền, Chi tiết tài khoản và Kiểm tra kết quả chuyển tiền. Trở về dashboard và giữ tab để người dùng tiếp tục xem. Không gửi yêu cầu chuyển tiền trong lượt xem này.

## 4. Đối chiếu hoàn thành

| Nội dung | Kết quả quan sát | Trạng thái |
|---|---|---|
| Đăng nhập customer | OTP thành công, dashboard có user QA-SENDER, số tài khoản đã che và số dư | Đạt browser |
| Điều hướng | Các trang đã chọn mở đúng vùng customer, dữ liệu hiển thị | Đạt lượt xem desktop |
| Sidebar | Kiểm tra kết quả và Chuyển tiền đứng trước Trang chủ, ưu tiên điều hướng cần người dùng xem lại | Đề xuất |
| Dashboard | Số tài khoản, loại tiền, thời điểm lặp giữa hai thẻ. Có thể gom thông tin và tận dụng diện tích | Đề xuất |
| History | Nhãn và input lọc nằm nối tiếp, xuống dòng giữa nhãn Từ ngày và ô ngày | Đề xuất ưu tiên |
| Limits | Hạn mức hiệu lực và cấu hình lặp mỗi giao dịch/còn lại. Có thể đưa số liệu chính thành các vùng dễ đọc | Đề xuất |
| Profile/account/transfer | Các thẻ dùng chiều rộng khác với heading và vùng nội dung chung. Label trong form transfer gần sát ô trước | Đề xuất |
| Recovery | Thông báo lớn, nhãn/input và nút đang sát nhau, tên menu dài | Đề xuất |

## 5. Tài liệu và review

Các đề xuất chưa được người phụ trách FE chốt. Lượt này giữ thiết kế hiện hành và ghi kết quả quan sát. Browser in-app đã giữ dashboard cho người dùng. Chưa đánh giá lại responsive/mobile, lỗi nghiệp vụ hoặc nghiệm thu đầy đủ.

## 6. Kết quả lần chạy

Đã đăng nhập và xem các trang customer trên QA thật. Ưu tiên đề xuất chỉnh bộ lọc lịch sử, thứ tự menu và chuẩn hóa chiều rộng/khoảng cách nội dung. Lượt xem chưa có thay đổi code UI.

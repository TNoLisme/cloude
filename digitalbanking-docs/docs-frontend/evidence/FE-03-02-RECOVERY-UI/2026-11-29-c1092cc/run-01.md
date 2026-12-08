# Phiếu chạy FE-03-02-RECOVERY-UI / run-01

## 1. Định danh và đầu vào

29/11/2026, Codex. Nền `codex/fe-be-v1-integration@c1092cc`, working tree có các thay đổi M6/M7/OTP/Home UI trước lượt này. User yêu cầu “bỏ màn hình kiểm tra kết quả chuyển tiền ở customer”. Nguồn gồm README FE, tracker FE-03-02/GAP-09, lifecycle, roadmap, FE-03, CUST-TRANSFER, management/17, DEC-INT-023 và Common API v1/GET transfer theo reference.

## 2. Kiểm tra sẵn sàng

Menu thường trực có thể bỏ theo yêu cầu. Màn còn là nơi kiểm tra reference và xác nhận đối chiếu manual theo quyết định GAP-09. Đã hỏi FE chọn gộp vào Lịch sử hay chỉ ẩn menu và giữ màn cho tình huống cần kiểm tra. Phần chuyển luồng chờ quyết định.

## 3. Thay đổi và kịch bản

Bỏ mục **Kiểm tra kết quả chuyển tiền** khỏi sidebar customer.

## 4. Đối chiếu hoàn thành

ESLint `src/features/accounts/v1/V1CustomerDashboard.tsx --max-warnings=0`, `tsc -b`, `vite build` và `git diff --check` đạt. Build mới phục vụ QA có sidebar đã bỏ mục này. Chưa chạy browser cho luồng thay thế vì đang chờ quyết định.

## 5. Tài liệu và review

Đã cập nhật CUST-HOME và tracker với phạm vi sidebar đã xử lý. Phần bỏ route riêng còn chờ câu trả lời cho vị trí đối chiếu theo GAP-09.

## 6. Kết quả lần chạy

Đã bỏ mục menu trên customer. Chờ FE chọn gộp khả năng đối chiếu vào lịch sử hay chỉ ẩn mục sidebar trước khi xử lý đường dẫn và liên kết tương ứng.

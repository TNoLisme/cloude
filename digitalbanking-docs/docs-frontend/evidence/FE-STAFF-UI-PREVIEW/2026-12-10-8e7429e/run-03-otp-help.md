# Phiếu chạy FE-STAFF-UI-PREVIEW / run-03-otp-help

## 1. Định danh và đầu vào
10/12/2026 Asia/Bangkok / Codex. SHA nền8e7429ebcb6baff0809710440c1277e829dce054, working tree dirty hiện hữu. Task hỗ trợ đăng nhập nhân viên local; OpenAPI v1 1.9.0. Nguồn: run-01/02, compose.qa.yaml và docker/qa/sms.py. Quyết định chat: “tôi chưa lấy được otp”. Phạm vi: kiểm tra read-only mailbox và hướng dẫn lấy OTP.

## 2. Kiểm tra sẵn sàng
compose.qa.yaml đặt QA_SMS_TOKEN trong container SMS, không phải backend. Hướng dẫn trước lấy token từ backend là sai và được sửa. Không thay cấu hình hoặc credential.

## 3. Thay đổi và kịch bản
Không sửa source. Read-only `docker exec cloude-manual-20261210-040816-sms-1 python -c ...` dùng token trong process SMS để đọc localhost8080/messages?destination=0900000022, chỉ in số lượng và boolean, không in secret. Hướng dẫn người dùng đọc Config.Env đúng container SMS, copy mã mới nhất vào clipboard.

## 4. Đối chiếu hoàn thành
Lệnh kiểm tra exit0: messages=1, otpMessages=1, latestOtpAvailable=true. Không xác minh mã còn hiệu lực hoặc submit verify; người dùng yêu cầu challenge mới nếu mã hết hạn.

## 5. Tài liệu và review
Không thay feature/design/standards hoặc trạng thái tracker vì chỉ hỗ trợ vận hành. Không có phê duyệt UI/integration/merge. Không commit/push.

## 6. Kết quả
Mailbox QA có OTP cho qa-admin. Đã xác định lỗi hướng dẫn nguồn token và cung cấp lệnh độc lập với biến PowerShell của lượt trước; không hiển thị OTP/token trong chat/log.

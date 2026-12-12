# Notification — gửi OTP và thông báo kết quả

**Đọc trước:** [Thiết kế nghiệp vụ](design.md). Các đặc tả triển khai nằm trong `tasks/`, báo cáo kiểm riêng module nằm trong `tasks/evidence/`.


**Phụ trách: Thịnh.** Khách cần mã OTP để tiếp tục xác thực và cần biết kết quả sau khi chuyển tiền. Dịch vụ SMS mô phỏng có thể chậm hoặc gặp lỗi, nên hai việc có thời điểm gửi và cách xử lý lỗi riêng.

| Khi nào? | Cách xử lý | Vì sao? |
|---|---|---|
| Identity đã lưu yêu cầu xác thực | Gửi OTP qua cổng SMS. Identity quản lý thời hạn mã và điều kiện gửi lại. | Khách cần dùng mã cho đúng yêu cầu vừa tạo. Mã OTP bản rõ chỉ tồn tại tạm thời khi gửi. |
| Transfer ghi kết quả chuyển tiền | Trong cùng lần lưu kết quả, hệ thống ghi một việc cần gửi vào bảng thông báo (outbox). Sau khi lưu thành công, tiến trình gửi mới liên hệ cổng SMS. | Nếu giao dịch bị hoàn tác, hệ thống tránh gửi nhầm báo thành công. Nếu SMS lỗi sau đó, hệ thống thử lại việc gửi và giữ kết quả tiền đã ghi. |

Release đầu dùng SMS mô phỏng. Inbox trong ứng dụng và email nằm ngoài phạm vi release này theo BR-033.

| Câu hỏi | Tài liệu |
|---|---|
| Nếu gửi OTP lỗi hoặc SMS kết quả lỗi, hệ thống đã lưu gì và thử lại bước nào? | [Bảng xử lý lỗi SMS](design.md#khi-cổng-sms-gặp-lỗi) |
| Ai nhận, thông tin nào phải che, khi nào được thử lại? | [BE-NOT-01, đặc tả OTP và thông báo](tasks/BE-NOT-01-transactional-outbox.md) |
| Khi ghép với Identity, Customer và Transfer, nhóm kiểm thế nào? | [Báo cáo kiểm riêng Notification](tasks/evidence/BE-NOT-01-verification-report.md) · [BE-INT-08, kiểm tích hợp](../../workofteam/integration%20modules/BE-INT-08-verification.md) |
| Căn cứ nghiệp vụ nằm ở đâu? | [BRD, BR-033/034](../../../docs-common/02.%20BRD.md) · [SRS, FR-041–043 và AC-025](../../../docs-common/03.%20SRS.md) · [Hợp đồng module, §11.3](../../../docs-common/design/05.%20Modules%20contract.md) |

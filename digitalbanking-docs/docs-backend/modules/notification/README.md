# Notification — gửi OTP và thông báo kết quả

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** BE-MOD-NOTIFICATION-00
> **Ngày đối chiếu:** 13/12/2026
> **Owner:** Thịnh
> **Trạng thái:** Chỉ mục thiết kế, task và kết quả theo từng mốc; tham chiếu report để xác định phạm vi đã kiểm.

- [Thiết kế chi tiết](design.md) gồm truy vết yêu cầu, interface, dữ liệu, endpoint, luồng transaction, Audit/Security và kiểm thử.
- [Kế hoạch và checklist triển khai](tasks/README.md) gồm phụ thuộc, đầu việc, tiêu chí nghiệm thu và đường dẫn bằng chứng từng task.


**Cách đọc:** [Thiết kế chi tiết](design.md) giải thích nghiệp vụ và kỹ thuật; `tasks/` chứa đặc tả triển khai, còn `tasks/evidence/` lưu kết quả kiểm chứng theo từng mốc.


**Phụ trách: Thịnh.** Khách cần mã OTP để tiếp tục xác thực và cần biết kết quả sau khi chuyển tiền. Dịch vụ SMS mô phỏng có thể chậm hoặc gặp lỗi, nên hai việc có thời điểm gửi và cách xử lý lỗi riêng.

| Khi nào? | Cách xử lý | Vì sao? |
|---|---|---|
| Identity đã lưu yêu cầu xác thực | Gửi OTP qua cổng SMS. Identity quản lý thời hạn mã và điều kiện gửi lại. | Khách cần dùng mã cho đúng yêu cầu vừa tạo. Mã OTP bản rõ chỉ tồn tại tạm thời khi gửi. |
| Transfer ghi kết quả chuyển tiền | Trong cùng lần lưu kết quả, hệ thống ghi một việc cần gửi vào bảng thông báo (outbox). Sau khi lưu thành công, tiến trình gửi mới liên hệ cổng SMS. | Nếu giao dịch bị hoàn tác, hệ thống tránh gửi nhầm báo thành công. Nếu SMS lỗi sau đó, hệ thống thử lại việc gửi và giữ kết quả tiền đã ghi. |

Release đầu dùng SMS mô phỏng. Inbox trong ứng dụng và email nằm ngoài phạm vi release này theo BR-033.

## Tra cứu theo slide và phần thực hiện

| Nội dung | Thiết kế | Code thực hiện | Bằng chứng |
|---|---|---|---|
| OTP trước chuyển tiền | [OTP và xử lý lỗi](design.md#khi-cổng-sms-gặp-lỗi); Identity quản lý challenge và dùng cổng gửi OTP. | [Cổng gửi OTP](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/api/OtpGateway.java) | [INT08: transfer step-up](../../workofteam/integration%20modules/BE-INT-08-verification.md) |
| Lưu và gửi SMS kết quả | [Luồng outbox và worker](design.md) | [Worker gửi và thử lại](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/application/NotificationOutboxWorker.java) | [INT08: T2 và T3](../../workofteam/integration%20modules/BE-INT-08-verification.md) |
| Xử lý giao dịch hoàn tác | [Ranh giới outbox](tasks/BE-NOT-01-transactional-outbox.md) | [Test outbox](../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/notification/application/NotificationTransactionalOutboxIT.java) | [VP-02 và JUnit](tasks/evidence/BE-NOT-01-verification-report.md) |

Nếu lỗi khi **ghi outbox trước commit**, transaction tương ứng phải hoàn tác. Nếu đã commit kết quả và lỗi xảy ra khi **gửi SMS sau đó**, hệ thống giữ kết quả tiền và thử lại việc gửi thông báo, không thực hiện lại lệnh chuyển. SMS có thể đến muộn, trùng hoặc không đến khi hết lượt thử. Các lượt kiểm tích hợp dùng cổng SMS mô phỏng theo phạm vi báo cáo.

## Câu hỏi thường gặp

| Câu hỏi | Tài liệu |
|---|---|
| Nếu gửi OTP lỗi hoặc SMS kết quả lỗi, hệ thống đã lưu gì và thử lại bước nào? | [Bảng xử lý lỗi SMS](design.md#khi-cổng-sms-gặp-lỗi) |
| Ai nhận, thông tin nào phải che, khi nào được thử lại? | [BE-NOT-01, đặc tả OTP và thông báo](tasks/BE-NOT-01-transactional-outbox.md) |
| Khi ghép với Identity, Customer và Transfer, nhóm kiểm thế nào? | [Báo cáo kiểm riêng Notification](tasks/evidence/BE-NOT-01-verification-report.md) · [BE-INT-08, kiểm tích hợp](../../workofteam/integration%20modules/BE-INT-08-verification.md) |
| Căn cứ nghiệp vụ nằm ở đâu? | [BRD, BR-033/034](../../../docs-common/02.%20BRD.md) · [SRS, FR-041–043 và AC-025](../../../docs-common/03.%20SRS.md) · [Hợp đồng module, §11.3](../../../docs-common/design/05.%20Modules%20contract.md) |


## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Đồng bộ chỉ mục với cấu trúc thiết kế chi tiết và kế hoạch task theo Transfer. |

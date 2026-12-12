# Notification — thiết kế nghiệp vụ

| Hành trình | Điều kiện và kết quả mong đợi | Vì sao |
|---|---|---|
| Khách cần OTP | Identity lưu yêu cầu xác thực trước khi gửi mã qua SMS. Identity quyết định thời hạn mã và điều kiện gửi lại. | Mỗi mã gắn với một yêu cầu xác thực đã được tiếp nhận. |
| Khách chuyển tiền | Ghi việc cần gửi thông báo cùng kết quả chuyển tiền. Sau khi giao dịch được lưu thành công mới gửi SMS kết quả. | Nếu giao dịch hoàn tác, khách không nhận thông báo thành công cho khoản tiền chưa chuyển. |
| Cổng SMS lỗi sau khi tiền đã chuyển | Giữ kết quả giao dịch, thử lại việc gửi theo chính sách. Tách trạng thái gửi khỏi trạng thái tiền khi tra soát. | Tránh xử lý tiền lần hai khi vấn đề chỉ xảy ra ở khâu giao thông báo. |

## Khi cổng SMS gặp lỗi

| Lỗi xảy ra khi nào? | Dữ liệu sau lỗi | Kết quả phía khách hoặc API | Phần được thử lại |
|---|---|---|---|
| Gửi OTP cho bước xác thực bổ sung của lệnh chuyển | Identity đã lưu yêu cầu xác thực (challenge), sau đó hủy yêu cầu do gửi lỗi. Trong ca này chưa có lệnh chuyển hay bản ghi chống xử lý trùng. | API trả HTTP 503. | Gửi lại yêu cầu với cùng khóa chống trùng sẽ nhận challenge mới. Khách xác thực challenge mới trước khi tạo lệnh chuyển. |
| Gửi SMS kết quả sau khi chuyển tiền thành công | Giao dịch, bút toán và yêu cầu gửi trong outbox đã được lưu. | Kết quả chuyển tiền vẫn có hiệu lực. SMS có thể đến muộn hoặc hết lượt thử mà vẫn chưa giao được. | Notification thử gửi lại **cùng thông báo**, giữ nguyên khóa gửi. Khi tra soát, kiểm riêng trạng thái giao SMS và trạng thái tiền. |

[BE-INT-08, ca “Transfer step-up → T2 → T3”](../../workofteam/integration%20modules/BE-INT-08-verification.md) ghi nhận hai thời điểm lỗi và kết quả API, ledger trong môi trường tích hợp.

BR-033/034 quy định SMS mô phỏng cho release đầu và yêu cầu bảo vệ dữ liệu. SRS FR-041–043, AC-025 quy định hành vi cần kiểm. Trong báo cáo BE-NOT-01, dòng **Cô lập lỗi Gateway ở Pha T3** ghi kết quả thực tế khi gửi lỗi.

[Quyền và trách nhiệm giữa các module, §11.3](../../../docs-common/design/05.%20Modules%20contract.md) · [Báo cáo BE-NOT-01](tasks/evidence/BE-NOT-01-verification-report.md) · [Kiểm tích hợp BE-INT-08](../../workofteam/integration%20modules/BE-INT-08-verification.md)

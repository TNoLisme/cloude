# Kế hoạch triển khai module `notification`

> **Dự án:** Digital Banking MVP
> **Owner:** Thịnh
> **Ngày đối chiếu:** 13/12/2026
> **Nguồn thiết kế:** [Thiết kế chi tiết](../design.md)

## 1. Checklist và thứ tự phụ thuộc

| Task | Công việc | Phụ thuộc | Nơi đối chiếu trạng thái |
|---|---|---|---|
| [BE-NOT-01](BE-NOT-01-transactional-outbox.md) | OTP và transactional outbox | Identity quản lý lifecycle challenge; Transfer cung cấp outcome và transaction T2; CustomerDeliveryContact cung cấp contact theo purpose/consent; Common cung cấp context. | [Báo cáo theo mốc](evidence/BE-NOT-01-verification-report.md) |

NOT-01 bao phủ outbox, worker và OTP gateway. Kiểm độc lập các contract trước, sau đó ghép Identity/Customer/Transfer và kiểm từng thời điểm gửi.

## 2. Chi tiết công việc và tiêu chí nghiệm thu

### [BE-NOT-01 — OTP và transactional outbox](BE-NOT-01-transactional-outbox.md)

**Nguồn yêu cầu:** FR-041–043; AC-025; NFR-008.

| Đầu việc | Tiêu chí |
|---|---|
| NOT-01.1 · Ghi outbox cùng kết quả tiền | Validate masked payload, chèn trong T2, giữ unique transfer/customer/type/channel; lỗi enqueue làm hoàn tác T2, replay không tạo outcome mới. |
| NOT-01.2 · Claim, gửi và thử lại | Claim từng item trước gửi; gateway ngoài transaction; cập nhật có fencing token. Retry có giới hạn, giữ khóa gửi qua các lần giao lại. Lỗi gửi sau commit giữ kết quả tiền. |
| NOT-01.3 · OTP và cấu hình release | Gửi OTP sau commit challenge qua gateway riêng. Identity xử lý hủy/retry challenge. Release dùng SMS simulated, simulator bật tường minh; không lưu OTP bản rõ trong outbox. |


## 3. Kiểm thử độc lập và kiểm tra sau khi ghép module

Khi phát triển độc lập, dùng fake/mock trong test theo hợp đồng provider trong Modules contract. Các vector biên và lỗi phải giữ cùng ý nghĩa khi chạy lại với provider thật. Test PostgreSQL xác minh ràng buộc, transaction và concurrency. API/browser xác minh thêm quyền và hành trình thực tế trong môi trường ghi ở report.

## 4. Quy tắc cập nhật tiến độ

Đầu việc chỉ được ghi đạt trong phạm vi bằng chứng đã chạy. Khi ghi mốc tích hợp, thêm report có revision và môi trường thay vì sửa kết quả component cũ. Ghi người review khi có xác nhận thực tế. Theo dõi dữ kiện còn thiếu bằng tiêu chí và owner chịu trách nhiệm.

## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Lập kế hoạch và tiêu chí từ các task hiện có, theo cấu trúc kế hoạch Transfer. |

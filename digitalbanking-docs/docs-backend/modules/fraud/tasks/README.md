# Kế hoạch triển khai module `fraud`

> **Dự án:** Digital Banking MVP
> **Owner:** Thịnh
> **Ngày đối chiếu:** 13/12/2026
> **Nguồn thiết kế:** [Thiết kế chi tiết](../design.md)

## 1. Checklist và thứ tự phụ thuộc

| Task | Công việc | Phụ thuộc | Nơi đối chiếu trạng thái |
|---|---|---|---|
| [BE-FRD-01](BE-FRD-01-rules-and-review.md) | Bộ quy tắc và thẩm định cờ | Transfer cung cấp intent và giữ customer guard; Identity cung cấp principal/quyền; Audit ghi C2 cùng transaction; Admin/Operations sử dụng dịch vụ review. | [Báo cáo theo mốc](evidence/BE-FRD-01-verification-report.md) |
| [BE-AI-05](BE-AI-05-integrated-systemone.md) | Cảnh báo nháp Rule và SystemOne | Transfer kiểm quyền/ownership và cung cấp projection; Fraud đánh giá; FE hiển thị theo capability; SystemOne nhận aggregate; staff đọc trace theo quyền. | [Báo cáo theo mốc](evidence/BE-AI-verification-index.md) |

FRD-01 phục vụ đánh giá T2 và hậu kiểm. AI-05 phục vụ bản nháp trước xác nhận, dùng projection riêng. Hai task có hành trình và kết quả khác nhau; tích hợp phụ thuộc Transfer, Identity và các quyền tương ứng.

## 2. Chi tiết công việc và tiêu chí nghiệm thu

### [BE-FRD-01 — Bộ quy tắc và thẩm định cờ](BE-FRD-01-rules-and-review.md)

**Nguồn yêu cầu:** FR-044–048; AC-026/027.

| Đầu việc | Tiêu chí |
|---|---|
| FRD-01.1 · Đánh giá và phiên bản quy tắc | Giá trị lớn từ ngưỡng cấu hình; tần suất >5 intent trong (terminalAt−600s, terminalAt]. Replay không tạo intent mới. Cờ giữ rule/version và dữ kiện đã lọc. |
| FRD-01.2 · Lưu dữ liệu và cô lập lỗi | Cờ duy nhất theo transfer/rule/version. Lỗi engine chỉ được tiếp tục sau khi phục hồi savepoint và xác nhận transaction dùng được. Lỗi Audit bắt buộc hoàn tác toàn T2. |
| FRD-01.3 · Tra cứu và thẩm định | Chỉ Operations được ghi quyết định. OPEN/UNDER_REVIEW được xử lý, cờ terminal hoặc đang khóa trả 409. Quyết định và Audit cùng commit; BLOCK hậu kiểm giữ nguyên tiền đã chuyển. |

### [BE-AI-05 — Cảnh báo nháp Rule và SystemOne](BE-AI-05-integrated-systemone.md)

**Nguồn yêu cầu:** Extension theo DEC-AI-04/05; ma trận DESIGN-ADV-07.

| Đầu việc | Tiêu chí |
|---|---|
| AI-05.1 · Dữ kiện và kết quả rule | Chỉ đọc lịch sử được phép theo mốc thời gian thống nhất, phân biệt thiếu dữ liệu với giá trị 0. Rule C1–C5 và burst theo đúng phiên bản chính sách. |
| AI-05.2 · Kết hợp provider và tương thích | Điểm hợp lệ chọn NONE/YELLOW/RED theo cấu hình. Thiếu điểm hợp lệ dùng kết quả rule. Thiếu điều kiện gọi phải bỏ provider. Response v4 và client cũ giữ contract riêng. |
| AI-05.3 · Giải thích và bảo vệ dữ liệu | Customer chỉ nhận sáu trường v4. Trace best-effort, staff đọc theo quyền. Đổi nháp phải bỏ kết quả cũ; Confirm và OTP hoạt động theo Transfer. |


## 3. Kiểm thử độc lập và kiểm tra sau khi ghép module

Khi phát triển độc lập, dùng fake/mock trong test theo hợp đồng provider trong Modules contract. Các vector biên và lỗi phải giữ cùng ý nghĩa khi chạy lại với provider thật. Test PostgreSQL xác minh ràng buộc, transaction và concurrency. API/browser xác minh thêm quyền và hành trình thực tế trong môi trường ghi ở report.

## 4. Quy tắc cập nhật tiến độ

Đầu việc chỉ được ghi đạt trong phạm vi bằng chứng đã chạy. Khi ghi mốc tích hợp, thêm report có revision và môi trường thay vì sửa kết quả component cũ. Ghi người review khi có xác nhận thực tế. Theo dõi dữ kiện còn thiếu bằng tiêu chí và owner chịu trách nhiệm.

## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Lập kế hoạch và tiêu chí từ các task hiện có, theo cấu trúc kế hoạch Transfer. |

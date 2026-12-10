# STAFF-TX — Tra soát giao dịch nhân viên

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | STAFF-TX |
| Trạng thái UI | Tra cứu v1 theo mã tham chiếu |
| Route | /staff/transactions và /staff/transactions/:reference |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-04-transaction-history.md]] |
| Task thực hiện | FE-04-01 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

Workspace staff v1 theo bảng quyền API §3.5–3.6. Tra cứu chính xác bằng getTransfer, hỗ trợ Operations/Admin/Auditor và server kiểm quyền. Customer dùng luồng riêng.

## 2. Bố cục và thứ tự vùng

Heading, panel tra cứu và panel kết quả. Kết quả hiện reference, trạng thái, tiền, hai tài khoản đã che và mốc thời gian server. Hai số đã che dẫn tới chi tiết tài khoản. Enter gửi biểu mẫu. Deep link và reload dùng route có reference, 403/404 dùng thông báo của workspace.

## 3. Component và cấu hình

## 4. Style và kích thước

## 5. Trạng thái và tương tác

## 6. Responsive

## 7. Accessibility và nội dung

## 8. Cập nhật khi triển khai

## 9. Nhật ký

- 04/12/2026. [Kiểm chứng VP-14](../../../integration-e2e-audit/evidence/VP-14/2026-12-04-215431-428562b/run.md).

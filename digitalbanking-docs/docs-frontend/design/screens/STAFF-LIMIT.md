# STAFF-LIMIT — Đề xuất thay đổi hạn mức

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | STAFF-LIMIT |
| Trạng thái UI | Đã có form v1 trong workspace hồ sơ khách hàng |
| Route | /staff/customers/{customerId} |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]] |
| Task thực hiện | FE-05-01 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

V1 dùng hồ sơ exact-ID và danh sách tài khoản do API kiểm scope. Tại Panel hạn mức, maker mở form, chọn scope và nhập tiền/lý do/mốc ngày theo schema. Modal review và OTP dùng trực tiếp flow approval canonical.

## 2. Bố cục và thứ tự vùng

## 3. Component và cấu hình

## 4. Style và kích thước

## 5. Trạng thái và tương tác

## 6. Responsive

## 7. Accessibility và nội dung

## 8. Cập nhật khi triển khai

## 9. Nhật ký

- 04/12/2026. [FET-09 maker–checker hạn mức](../../../integration-e2e-audit/evidence/VP-13/2026-12-04-212756-4dd6c11/run.md).


## Cập nhật FINAL — 05/12/2026

FINAL Admin có Vận hành dữ liệu: preview tối đa100 missing customer, apply explicit batch, kích hoạt customer kèm default nguyên tử. Quyền recentMFA do server kiểm; policy baseline5M/20M hiển thị tách discretionary maker–checker.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].

# CUST-LIMITS — Hạn mức khách hàng

> 26/11/2026: người phụ trách FE duyệt bố cục mock hiện tại cho lát M3; bản customer v1 dùng lại `LimitsView`, GET `/api/v1/limits` với `accountId` tùy chọn, route `/customer/limits`. Không nối maker/checker. Thiết kế cuối vẫn có thể chỉnh. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M3/2026-11-26-edd5889/run-01.md]]

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-LIMITS |
| Trạng thái UI | Demo mock chỉ đọc — chưa chốt thiết kế cuối |
| Route đích | /customer/limits (đề xuất) |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]] |
| Task thực hiện | FE-05-01 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

FE-05-01-MOCK dùng `GET /api/v2/limits` theo YAML Draft FE/mock; chỉ CUSTOMER đọc self. UI preview dùng `/customer/limits?customerPreview=v2` hoặc `authPreview=v2`. Không có form đổi hạn mức, maker/checker hay step-up.

## 2. Bố cục và thứ tự vùng

Giữ shell CUSTOMER; chọn tài khoản từ `listAccounts`, vùng hạn mức hiệu lực và danh sách cấu hình CUSTOMER/ACCOUNT. Giá trị hiệu lực `null` hiển thị “Không có dữ liệu”, không biến thành 0.

## 3. Component và cấu hình

## 4. Style và kích thước

## 5. Trạng thái và tương tác

Loading/empty/error và thử lại; toolbar dev/test chọn default/empty/slow/error. Dữ liệu fixture tổng hợp không đặt quy tắc policy hoặc timezone reset.

## 6. Responsive

## 7. Accessibility và nội dung

## 8. Cập nhật khi triển khai

## 9. Nhật ký

19/11/2026: demo mock tại [[digitalbanking-docs/docs-frontend/evidence/FE-05-01-MOCK/2026-11-19-b9ba604/run-01.md]]. Thiết kế cuối chờ vòng review UI sau các task demo.

- 04/12/2026, VP-12. Chrome ở chế độ API v1 đọc bản hạn mức có hiệu lực trước và sau cutover QA đã duyệt. [Ảnh và phản hồi GET](../../../integration-e2e-audit/evidence/VP-12/2026-12-04-203933-3e3a349/run.md).


## FINAL 05/12/2026

Default CUSTOMER 5M/20M là row bền vững từ lifecycle create/activate/backfill, không phải fallback số hiển thị tại FE. Existing history không bị ghi đè. Cấu hình ACCOUNT/CUSTOMER chặt hơn và số usage vẫn đọc từ server. Hợp đồng: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]].

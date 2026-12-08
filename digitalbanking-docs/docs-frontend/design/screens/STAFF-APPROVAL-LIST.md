# STAFF-APPROVAL-LIST — Danh sách yêu cầu phê duyệt

> Trong bản FE-REL-V1-AUDIT-14, danh sách v1 đọc thêm metadata ACCOUNT_STATUS_CHANGE và RETENTION_HOLD.

> M4 v1 ngày 27/11/2026: shell staff Operations/Admin đã nối GET `/api/v1/admin/approvals`, lọc requestType và phân trang; không có thao tác duyệt/từ chối. Browser và dữ liệu approval có item đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | STAFF-APPROVAL-LIST |
| Trạng thái UI | Preview mock chỉ đọc — chưa chốt thiết kế cuối |
| Route đích | /staff/approvals (đề xuất) |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]], [[digitalbanking-docs/docs-frontend/features/FE-08-administration.md]] |
| Task thực hiện | FE-05-02 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

FE-05-02-MOCK dùng `listApprovals` v2 Draft FE/mock trong preview staff độc lập theo chốt người phụ trách FE 19/11/2026. Không suy ra staff role/scope từ fixture; GAP-07 còn mở.

## 2. Bố cục và thứ tự vùng

Danh sách metadata approval, lọc `requestType` và `status`, phân trang 0-based/size20. `sort` để mặc định vì YAML chưa có whitelist endpoint. Preview có kịch bản tổng hợp/rỗng/chậm/lỗi.

## 3. Component và cấu hình

## 4. Style và kích thước

## 5. Trạng thái và tương tác

Mỗi item dẫn đến chi tiết qua `approvalId`; list loading/empty/error có thử lại. Chỉ có GET; không tạo hoặc phê duyệt yêu cầu.

## 6. Responsive

## 7. Accessibility và nội dung

## 8. Cập nhật khi triển khai

## 9. Nhật ký

03/12/2026 — P2 preview v1 riêng có filter requestType/status, page 0-based size 20, GET list/detail theo actor, chọn dòng; thao tác Đọc lại để đối chiếu + checkbox xác nhận mới mở intent tiếp. Xác nhận thủ công không là proof BE. Không lấy list rỗng để tự xóa guard. [Run-02](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md).

19/11/2026: bản demo đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-05-02-MOCK/2026-11-19-65bd72f/run-01.md]].

## FE-FND-03-UIUX — 04/12/2026

Shell staff navigation active/skip link/contrast; MakerCheckerWorkspace CSS lấy token tương đương. Maker/checker policy và mutation safeguards giữ nguyên. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Approval metadata list và maker–checker entry kế thừa shell sáng, controls48/card16 và type/table scoped. Menu hiện đúng mayApprovals/capability cũ, trạng thái/mutation không thay. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.

# STAFF-LIMIT — Đề xuất thay đổi hạn mức

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | STAFF-LIMIT |
| Trạng thái UI | Chưa có UI màn đích — chờ cập nhật |
| Route đích | /staff/limits (đề xuất) |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]] |
| Task thực hiện | FE-05-01 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

P2 v1 UI/mock 03/12/2026: `MakerCheckerWorkspace` qua `/?makerCheckerPreview=v1`. Form customerId, accountId tùy chọn, hai hạn mức Money, effectiveFrom ISO và reason tối đa 500; review bất biến trước gửi. Validate >0, perTransaction <= daily; không hardcode trần. Loading/validation/challenge/unknown/retry/blocked/done theo controller. Grid tự xuống một cột, label thường trực và status live region. Chờ duyệt UI; không nối API thật. [Run-02](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md).

## 2. Bố cục và thứ tự vùng

## 3. Component và cấu hình

## 4. Style và kích thước

## 5. Trạng thái và tương tác

## 6. Responsive

## 7. Accessibility và nội dung

## 8. Cập nhật khi triển khai

## 9. Nhật ký

03/12/2026 run-03: workspace đã nối phiên thật tại `/staff/maker-checker`; menu cho Operations/Admin, CSRF từ session, remount khi actor/role/privilege/CSRF đổi, unmount khi logout đang chạy. UI chờ chốt tổng thể theo chỉ đạo mới, không chặn integration. [Evidence](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md).

## FE-FND-03-UIUX — 04/12/2026

Token trong MakerCheckerWorkspace và shell navigation/focus chung; không thay policy Money, trần, maker/checker hoặc contract. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Limits và maker–checker limit form kế thừa token/control/card authenticated. Không thay Money parser, trần policy server hoặc quyền cập nhật. Home summary chỉ đọc endpoint limits theo account hiện có. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.

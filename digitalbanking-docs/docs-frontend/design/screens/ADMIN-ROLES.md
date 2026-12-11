# ADMIN-ROLES — Quản trị role và privilege

> Trong bản FE-REL-V1-AUDIT-14, combobox nhân viên đích lấy staff directory phân trang. FE khóa lựa chọn khi BE từ chối và loại actor hiện tại khỏi danh sách.

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | ADMIN-ROLES |
| Trạng thái UI | Có preview FE-08-01-MOCK độc lập; UI đích chưa duyệt |
| Route đích | /admin/roles (đề xuất) |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-08-administration.md]] |
| Task thực hiện | FE-08-01 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

Preview dev/test theo OpenAPI v2 Draft `RoleChangeRequest` và `listApprovals`. Bốn operation được chọn trong form; dữ liệu user mẫu không chứng minh nguồn target hay quyền.

## 2. Bố cục và thứ tự vùng

Sidebar nhỏ của preview staff, header, cảnh báo phụ thuộc contract, ba bước Nhập → Kiểm tra → Gửi chờ contract. Form và review ở panel đầu; panel dưới đọc danh sách ROLE_CHANGE và liên kết sang approval chỉ đọc FE-05-02. Chưa thiết kế lại trang quản trị cuối.

## 3. Component và cấu hình

`RolePreview` tái dùng Brand/Heading/Panel, Ant Design Input/Select/Descriptions/Alert/Steps; GET qua `approvalApi.list`, fixture/handler FE-05-02 có sẵn. Không có handler POST mới. `rolePreviewDraft` tạo union theo operation, không giữ `roleCode` và `privilegeCode` cùng lúc.

## 4. Style và kích thước

Dùng token và AppLayout hiện có. Form rộng tối đa 560px, bước tiến tối đa 760px; không thêm màu hoặc hình trang trí mới.

## 5. Trạng thái và tương tác

Chọn operation/role, nhập reason tối đa 500 ký tự, xem lại và sửa; nút Tạo yêu cầu luôn disabled. Target user ID chỉ đọc là fixture tổng hợp. Danh sách có loading/error/empty/default theo GET mock; link mở approval preview riêng. Không có maker/checker hoặc challenge runtime.

## 6. Responsive

Panel và form theo bề rộng workspace; kiểm browser desktop/mobile trong phiếu task, không coi là duyệt UI cuối.

## 7. Accessibility và nội dung

Input/Select có nhãn, loading có `role=status`; cảnh báo và nút bị khóa có lý do bằng chữ. Không dùng màu làm tín hiệu duy nhất. Kịch bản danh sách cho phép xem dữ liệu mẫu/rỗng/tải chậm/lỗi trong preview.

## 8. Cập nhật khi triển khai

FE-08-01-MOCK chỉ bổ sung preview. Phần chọn target từ user search, capability, step-up, POST và kết quả APPLIED đợi GAP-03/07/08, FET-12/13 và API thật.

## 9. Nhật ký

03/12/2026 run-03: mở cùng workspace tại `/staff/maker-checker` bằng actor/CSRF v1 thật. Role form chỉ Admin; selector actor QA chỉ tồn tại ở preview mock. Payload đọc từ BE bỏ field optional null trước validate review; không đổi schema POST. [Evidence](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md).

03/12/2026 — P2 v1 preview mới: exact User ID QA, 4 operation, chỉ roleCode hoặc privilegeCode theo nhánh, reason, review rồi gửi; shared controller/step-up với FE-05. Maker không tự đề xuất cho chính mình; checker khác maker/target và có ADMIN + CHECKER. UI hiện hành ở `/?makerCheckerPreview=v1`; bản v2 bên trên giữ nguyên. [Run-02](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md).

- 21/11/2026: tạo preview theo yêu cầu người phụ trách FE trong chat; [[digitalbanking-docs/docs-frontend/evidence/FE-08-01-MOCK/2026-11-21-cd07f27/run-01.md]]. Chờ review UI.

## FE-FND-03-UIUX — 04/12/2026

Shell staff/primitive/token chung được cải thiện; không đổi role/capability/CHECKER hoặc state machine. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Role/privilege và maker–checker giữ policy/action/review/challenge hiện có; chỉ kế thừa shell/sidebar/token/card/controls sau đăng nhập. Không thêm role/privilege, không mở action từ thiết kế ảnh tĩnh. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

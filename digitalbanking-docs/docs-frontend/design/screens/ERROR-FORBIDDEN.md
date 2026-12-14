# ERROR-FORBIDDEN — Không có quyền truy cập

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | ERROR-FORBIDDEN |
| Trạng thái UI | Có source UI |
| Route trong code | /forbidden |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-01-auth-and-session.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/app/App.tsx dòng 144–158](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/app/App.tsx#L144-L158)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

AuthLayout → Ant Result 403 → title → subtitle → link quay lại.

## 3. Component và cấu hình

| ID | Component | Cấu hình | Hành động |
|---|---|---|---|
| ERROR-FORBIDDEN-RESULT | Result | status 403, title Bạn không có quyền truy cập, subTitle Khu vực này yêu cầu quyền phù hợp. | Hiển thị trạng thái |
| ERROR-FORBIDDEN-BACK | Link / Button primary | Về khu vực của bạn | Đi / để Home chọn landing |

## 4. Style và kích thước

Dùng AuthLayout theo [[digitalbanking-docs/docs-frontend/design/shared/02-layouts-and-navigation.md]]. h1/auth-sub/auth-row/auth-bottom, Form/Input/ActionButton và CodeField theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]]. auth-sub 13 px, margin 9px 0 25px, auth-bottom border-top, margin-top 24/padding-top 22, font 12. Icon/spacing Result theo Ant Design theme. Global .ant-result ở tối đa767 có padding20px 0.

## 5. Trạng thái và tương tác

Route render Result tĩnh, action đi / để điều hướng theo session/role trong Home. Guard của source chuyển tới /login nếu thiếu user, tới /forbidden khi sai role.

## 6. Responsive

AuthLayout chuyển căn trên và card padding 24×22 khi tối đa 767 px. Form dọc và nút block giữ đầy chiều rộng card. CodeField max-width 100% trên mobile. Breakpoint theo shared layouts.

## 7. Accessibility và nội dung

Result có title bằng text, action là link bọc Button. Cần kiểm chứng keyboard focus và heading semantics khi render.

## 8. Cập nhật khi triển khai

FE-FND-03 giữ thông báo và return path cùng route policy, cập nhật khi App router thay đổi.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

## Control quay lại — 12/12/2026

Control quay lại trong source/preview của màn kế thừa BackButton/BackLink có ArrowLeftOutlined, nền xanh nhạt, min44px, hover/focus/disabled và chữ wrap theo [shared navigation](../shared/02-layouts-and-navigation.md). Giữ destination/callback/flow/permissions hiện có; không đổi API. [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

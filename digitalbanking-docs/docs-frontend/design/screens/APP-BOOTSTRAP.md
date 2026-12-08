# APP-BOOTSTRAP — Khôi phục phiên ban đầu

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | APP-BOOTSTRAP |
| Trạng thái UI | Có source UI |
| Route trong code | Trước BrowserRouter khi app bootstrap |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-01-auth-and-session.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/app/App.tsx dòng 69–133](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/app/App.tsx#L69-L133)

[Source frontend/src/styles.css dòng 430–449](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L430-L449)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

main.bootstrap → Brand → section.bootstrap-card → h1 Đang khôi phục phiên → Loading hoặc ErrorPanel và hai action → Simulation.

## 3. Component và cấu hình

| ID | Component | Cấu hình | Hành động |
|---|---|---|---|
| BOOT-BRAND | Brand | Bản thường | Tĩnh |
| BOOT-CARD | section | h1 Đang khôi phục phiên | Chứa nội dung |
| BOOT-LOADING | Loading | Skeleton 4 dòng, role status | Trong boot |
| BOOT-ERROR | ErrorPanel | bootError | Khi refresh thất bại khác 401 |
| BOOT-RETRY | ActionButton | Thử khôi phục lại | Chạy bootstrap lại |
| BOOT-LOGIN | Button spaced | Đến đăng nhập | Clear session/error |
| BOOT-SIMULATION | Simulation | Nhãn mô phỏng | Tĩnh |

## 4. Style và kích thước

.bootstrap min-height 100dvh, flex column center, padding/gap 24. Card width 460/max-width100%, padding32, border #E1E7EF, radius14, trắng. Card h1 margin-bottom24. Shared primitive theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]].

## 5. Trạng thái và tương tác

Source bootstrap gọi refresh. 401 bỏ boot để router quyết định login, network/error khác giữ card lỗi. Retry dùng action lock. Đến đăng nhập xóa session local và bootError. Notice toàn app sau bootstrap là Alert warning closable bên trên Routes.

## 6. Responsive

Card max-width100% và wrapper padding24, không có override mobile riêng cho .bootstrap-card. Nội dung cao theo ErrorPanel và action.

## 7. Accessibility và nội dung

Loading role status, ErrorPanel role alert, nút có text. Đây là trạng thái app chưa có route, QA keyboard và error announcements khi retry.

## 8. Cập nhật khi triển khai

### P0 logout nhiều tab — runtime v1, 03/12/2026

Bootstrap API v1 chờ Web Lock lifecycle trước GET session vì endpoint xoay CSRF. Guard context được kiểm lại trước request đang xếp hàng và sau response, tránh phục hồi UI từ yêu cầu đã bị logout/invalidate. Loading/error/retry sử dụng bố cục và nhãn hiện có. Không tự bootstrap khi nhận signal, không truyền metadata/CSRF qua tab. [Phiếu thực hiện](../../evidence/FE-01-01-MULTITAB-LOGOUT/2026-12-03-c1092cc/run-01.md).

FE-FND-02/FE-01-01 chuyển bootstrap sang getSession theo FE-AUTH-01. Cập nhật nhãn/nút/state tại đây khi thay code.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## Bổ sung FE-01-01 — 17/11/2026, chưa duyệt

Preview v2 dùng `src/features/auth/v2/AuthFlow.tsx` và host `src/mocks/AuthPreview.tsx` (working tree nền frontend@6bceb5d). Trước khi cho tương tác form, gọi GET `/api/v2/auth/session` qua memory controller. Khung Brand → authCard → h1 Đang khôi phục phiên → Spin/status hoặc AuthError và hai nút → Simulation; tái dùng `.auth/.authCard` của AppLayout.module.css, không dùng refresh/Bearer của viewer legacy.

401 AUTH_SESSION_EXPIRED đi login; lỗi network/503/response không hợp lệ giữ màn lỗi, có Thử khôi phục lại hoặc Đến đăng nhập. Nút kiểm tra lại phiên ở login gọi bootstrap rõ ràng; không retry ngầm. Request cũ bị hủy khi context/unmount thay đổi; có test StrictMode. Cờ sessionStorage fixture do người phụ trách FE duyệt 17/11 chỉ giữ giá trị `1`, tái dựng dữ liệu tổng hợp khi reload, xóa khi logout. Không khẳng định có cookie/session thật; challenge chỉ ở memory, reload challenge không có session sẽ về login.

Loading có aria-busy/role status; AuthError role alert, tiêu đề nhận focus. Style desktop/mobile theo AuthLayout hiện có; browser responsive/keyboard chưa kiểm chứng. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-17-6bceb5d/result.md]].

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

Cập nhật18/11/2026: browser17/11 đã hiển thị login và màn phiên chung sau reload; lỗi first-load đã thêm gate chờ ServiceWorker.controller trước mount. Bản sửa chưa retest browser do IAB18/11 không attach được. Các giới hạn browser nêu trên tiếp tục mở; kết quả cuối ở [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-17-6bceb5d/result.md]].

### Host mới theo ảnh người dùng18/11/2026

Preview v2 dùng AuthSplitLayout hai nửa thay card cũ: artwork trái/BrandDB và nội dung phải max500px; <=767px ẩn artwork. Component/nội dung/route/lifecycle riêng của màn này giữ nguyên; không đổi contract hoặc quyền. Toolbar fixture thu gọn trong details ở góc dưới trái. Browser run03 có screenshot/mobile login200/reload/logout; chưa kiểm lại toàn bộ challenge/đa tab/API thật. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/layout-result.md]].

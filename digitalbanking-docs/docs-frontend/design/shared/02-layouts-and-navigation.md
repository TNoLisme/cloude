# Layout và điều hướng dùng chung

> FE-02-01 run-02: preview customer v2 riêng tái dùng `.shell/.customer/.sidebar/.topbar/.main` của AppLayout.module.css và Brand/Heading/Panel; `.customerPreviewNav` hiện hai nút tài khoản/hồ sơ khi <=767px thay sidebar ẩn. Toolbar fixture thu gọn; không áp menu/route policy staff hoặc nối auth sau login. [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-02.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Mã | UI-SHARED-02 |
| Mức mô tả | Đọc code/CSS, chưa kiểm chứng render lại |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn

- [Source frontend/src/layouts/Layouts.tsx dòng 22–210](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/layouts/Layouts.tsx#L22-L210).
- [Source frontend/src/layouts/AppLayout.module.css dòng 1–251](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/layouts/AppLayout.module.css#L1-L251).
- [Source frontend/src/styles.css dòng 430–478](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L430-L478).
- Theme và primitive tại [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]].

## 2. AuthLayout

~~~text
main.auth
  Brand
  section.authCard
    Nội dung màn hình qua Outlet
  Simulation
~~~

Desktop min-height 100dvh, padding 40px 20px, flex column căn giữa hai trục. Brand margin-bottom 28. Card width 460/max-width 100%, nền trắng, border #E1E7EF, radius 14, padding 32, shadow 0 5px 22px #173B5E0A. Simulation bên dưới margin-top 24, nền trong suốt và border 0.

Tối đa 767 px, wrapper padding 32px 20px và justify-start, card padding 24px 22px, Brand margin-top 20, subtitle 10 px. Form của màn hình tự xác định chiều cao theo nội dung.

## 3. BankingLayout desktop

~~~text
shell flex, min-height 100dvh
  sidebar sticky 224px
    Brand compact
    navigation
    footer mô phỏng
  workspace flex 1, min-width 0
    topbar
      breadcrumb/menu
      simulation/avatar/workspace/logout
    main-content
      mobile simulation
      nội dung màn hình qua Outlet
  customer bottom navigation
  staff navigation Drawer
~~~

Sidebar rộng/flex-basis 224 px, navy, trắng, padding 28px 16px 20px, sticky top 0 và cao 100dvh. Main max-width 1200, margin auto, padding 32px 40px 40px. Topbar trắng, min-height 80, border-bottom, padding 16×40, gap 16.

Topbar chứa breadcrumb Digital Banking/Nhân viên, Simulation, Avatar dùng chữ đầu displayName nền #EAF2FC/chữ #2868B2, tên 12 px, vai trò 10 px, nút workspace Swap và logout có title/aria-label. Logout loading theo ending.

### Staff v1 trên viewport nhỏ

Từ M7, `V1StaffWorkspace` dùng biến thể `.staffV1` của `AppLayout.module.css`. Đến 767 px, sidebar chuyển lên trước nội dung và các link xuống dòng theo chiều rộng. Thanh phiên cho tên người dùng và nút đăng xuất xuống dòng khi cần. Mã và tên sự kiện dài trong nội dung có thể ngắt dòng. [Kiểm chứng Chrome M7](../../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md).

## 4. Navigation state

Nav dọc gap 7. Item padding 13×14, radius 8, min-height 46, gap 12, font 13, icon 18, text #CAD8E6. Hover nền #204868/trắng. Active nền #2868B2/trắng, inset shadow 3px #84B7F1.

Customer có Tổng quan, Chuyển tiền, Lịch sử, Hồ sơ. Staff trong source hiện tại có Tra cứu khách, Tạo khách tại quầy theo OPERATOR/ADMIN, Audit theo AUDITOR/ADMIN, Risk theo OPERATOR/AUDITOR/ADMIN. Chuẩn quyền đích được triển khai tại FE-FND-02/GAP-07.

Chọn pathname đóng drawer và focus h1 nếu có. Skip link tới main-content đặt top -100, khi focus top 16, left 16, border 2 px primary, padding 12, z-index 100. Logout thất bại phát thông báo chưa xác nhận thu hồi phía server và vẫn điều hướng login theo source.

## 5. Responsive

| Điều kiện CSS | Layout quan sát trong code |
|---|---|
| Tối đa 1023 px | Topbar padding 16×28, main padding 28, topActions gap 12 |
| Staff từ 640 đến 1023 px | Sidebar 76, padding 24×10, ẩn nhãn/footer/brand text, icon item giữa |
| Customer tối đa 767 px | Ẩn sidebar, topbar min-height 64/padding 14×20, main padding 24px 18px 100px |
| Tối đa 767 px | Ẩn Simulation ở topActions và text person, hiện nhãn mô phỏng trong vùng main theo layout |
| Customer tối đa 767 px | BottomNav fixed bottom/left/right 0, z-index 10, trắng/border-top, padding 10px 8px max(10px,safe-area) |
| Customer bottom item | Cột icon/chữ, gap 5, padding 6×8, font 10, icon 20, active nền #EAF2FC/primary |
| Staff tối đa 639 px | Ẩn sidebar, hiện menu button, main padding 24×18, topbar padding 12×18 |
| Staff Drawer | Title Khu vực nhân viên, placement left, width 280, đóng qua onClose hoặc đổi route |

Drawer/modal global max-width theo viewport trong styles.css. Trang con dùng min-width 0 và .table-region khi có bảng. Kiểm chứng ranh giới CSS cần gồm 639/640, 767/768, 1023/1024 ngoài viewport nghiệm thu chung.

## 6. Quy tắc chỉnh sửa

Screen docs dẫn file này cho layout và chỉ mô tả phần nội dung trong Outlet. Khi đổi navigation, cập nhật route policy, file này và các screen bị đổi entry/exit. Các breakpoint trong tài liệu là breakpoint hiện có trong source, FE-FND-03 phải cập nhật source và docs cùng PR nếu chọn baseline khác.

## 7. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Mô tả AuthLayout/BankingLayout và CSS responsive | Đọc source theo metadata |

## Preview UI ngày 13/11/2026

PreviewShell bổ sung thanh chọn màn/trạng thái bằng AntD Select/Button và RHF/Zod ở ngoài app; styles .preview-toolbar/.preview-content trong digitalbanking-frontend/src/styles.css. Fieldset disabled khóa form legacy chưa chốt contract; trạng thái khóa được cập nhật khi route SPA đổi. Main chỉ nạp mock khi DEV và VITE_ENABLE_MOCKS=true. Bố cục source và tokens được giữ để review ban đầu; không thay policy/quyền đích. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

## Host auth v2 ngày17–18/11/2026 — chưa duyệt

`src/mocks/AuthPreview.tsx` dùng riêng Brand → main `.auth`/section `.authCard` từ AppLayout.module.css → Simulation, không bọc fieldset khóa của viewer legacy. Toolbar fixture tái dùng `.preview-toolbar` ngoài flow; route login/challenge/workspace giữ query authPreview=v2 để reload đúng host. Trước mount API consumer chờ worker có controller; dev timeout10s thì dừng khởi động. Không đổi token/CSS/breakpoint hoặc điều hướng nghiệp vụ. Browser17/11 thấy login và summary, chưa kiểm responsive/keyboard; sửa startup chờ retest vì IAB18/11 không attach. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-17-6bceb5d/result.md]].

### Thay host theo ảnh người dùng ngày18/11

Preview v2 nay dùng AuthSplitLayout (feature auth/v2) thay card AppLayout.module.css: artwork trái50%, Brand/form phải max500px; <=767px ẩn artwork. Login/bootstrap/challenge/summary cùng host, route và lifecycle giữ nguyên; legacy shell không đổi. Toolbar chuyển details thu gọn fixed bottom-left, vẫn có label/kịch bản/chức năng fixture. Chi tiết kích thước/nội dung tại AUTH-LOGIN; ảnh browser và phạm vi chờ kiểm chứng ở [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/layout-result.md]]. Đây là thay đổi bố cục được user yêu cầu, chưa phải phê duyệt UI sau sửa.


### Cập nhật ngày 18/11/2026 — CUSTOMER sau đăng nhập

Người phụ trách FE chốt trong chat: “tôi muốn sau khi đăng nhập thành công thì vào phần dashboard của customer, và trên màn hình chính của customer thì bỏ phần hiển thị trạng thái hoạt động của tài khoản ( đang hoạt động )”. Quyết định này thay thế phần giữ màn phiên chung sau login **đối với CUSTOMER**: trong preview auth v2, người dùng có userType và role CUSTOMER đến tổng quan `/customer?authPreview=v2`, dùng cùng controller phiên; không seed phiên customer riêng. Màn tổng quan không hiển thị status tài khoản; chi tiết vẫn đọc status theo contract. Vai trò khác giữ màn phiên chung; chưa chốt mapping GAP-07. Preview riêng vẫn tồn tại. Bản mock đang chờ review, không chứng minh runtime v2 hay quyền/ownership BE. Chi tiết: [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-03.md]].


### Run-04 ngày 18/11/2026 — trang chủ customer theo ảnh tham khảo

Theo yêu cầu người phụ trách FE trong chat 18/11, trang chủ mock dùng topbar thương hiệu/lời chào, sidebar trắng với icon và vùng active kiểu ảnh tham khảo. Menu chỉ có Trang chủ, Thông tin tài khoản và Hồ sơ của tôi, là các màn v2 đã nối trong FE-02-01. Nội dung chính hiển thị masked account, số dư khả dụng/asOf và thông tin tài khoản đọc từ GET /accounts; không dựng lãi suất, thẻ, vay, hóa đơn, khuyến mãi hoặc số liệu tổng hợp không có nguồn. Transfer/history có contract nhưng UI v2 thuộc task khác nên chưa mở menu ở đây. Dashboard tiếp tục không có nhãn trạng thái; màn chi tiết vẫn hiển thị status. Browser mock đã xem tại `/customer?authPreview=v2`; ảnh và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-04.md]]. Chờ review UI, không khẳng định API thật.


## FE-04-01-MOCK — demo customer ngày 19/11/2026

Theo yêu cầu người phụ trách FE ngày 18/11 và tiếp tục ngày 19/11, đã dựng demo CUSTOMER đọc danh sách `/transactions` và chi tiết `/transactions/{reference}` theo v2 FE/mock: status/account/direction/from-to/min-max/page20, masked counterparty, Money string, loading/empty/error và 403/404. `sort` dùng mặc định server theo chốt trong chat ngày 18/11: “Dùng thứ tự mặc định, chờ BE (đề xuất)”; whitelist sort của endpoint vẫn cần BE xác nhận trước bộ chọn. Không triển khai staff scope, transfer mutation/recovery hoặc kết luận quyền BE từ fixture. UI demo còn sửa sau, không ghi duyệt UI. Kết quả và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].

### P1 — Staff tra cứu / 03/12/2026

Shell v1 thêm menu Tra cứu tài khoản (`/staff/accounts`) và Tra soát giao dịch (`/staff/transactions`). Menu và direct URL theo cùng policy staff; hai menu hiện với Operations/Admin/Auditor, ẩn khi CUSTOMER hoặc mixed CUSTOMER role. AuthFlow allowlist có route list/detail mới chỉ khi host v1 (pathFor identity). Layout sidebar/topbar dùng style hiện hành; các form wrap trên mobile. [Phiếu chạy](../../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md).

## FE-FND-03-UIUX — 04/12/2026

V1CustomerDashboard dùng Link thay button điều hướng, aria-current và active cho transfer/recovery; V1StaffWorkspace dùng NavLink/style nav hiện hành, active cho cả route detail. Có skip link tới #customer-main/#staff-main (main tabIndex=-1). Staff link dùng #cad8e6 trên navy #173b5e, hover trắng/#204868, active trắng/#2868b2, focus trắng. Customer <=767 có menu hai cột đầy đủ phía trên nội dung, bỏ hai nút Trang chủ/Hồ sơ lặp trong main; staff mobile link wrap theo hàng. Không đổi capability hoặc allowlist route. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

V1 customer/staff dùng lớp banking-shell trong BankingAppearance: sidebar trắng240px, nav active xanh nhạt, header80px, main48px desktop. Customer mobile có Menu mở đủ route được phép +4link nhanh cố định có padding nội dung tránh che. Staff mobile links wrap. Security có SecurityWorkspaceShell với capability hiện hành. Không thay route policy hoặc login layout. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

### Customer header — bỏ Bảo mật lặp lại / 12/12/2026

Theo ảnh/chat người dùng, V1CustomerDashboard topbar giữ brand/lời chào/tên người dùng và Đăng xuất; bỏ nút Bảo mật ở topActions. Menu desktop/mobile vẫn giữ link Bảo mật /security/devices theo securitySettings; SecurityWorkspaceShell/staff và route policy không đổi. Không chỉnh CSS hoặc quyền. Chrome mock1440/768/360 xác minh header không còn nút trùng, logout vẫn hiện và menu mở được trang Bảo mật. [Phiếu/ảnh](../../evidence/FE-02-01-HEADER-SECURITY/2026-12-12-4ddaf17c/run-01.md). Chờ review UI.

## FE-04-01-TX-READABILITY — 12/12/2026

Theo chat/ảnh người dùng12/12, các control mang nghĩa quay lại dùng src/shared/ui/BackAction.tsx: BackButton (AntD) và BackLink (Router Link), ArrowLeftOutlined trang trí + nhãn chữ hiện có, nền xanh nhạt/viền xanh/radius12, min-height44px, hover/focus rõ và wrap chữ. Giữ callback/to/disabled và quy trình cũ, không dùng history(-1) ngầm hoặc thêm request. Áp customer account/history, auth recovery, staff lookup/audit/approval/roles, security shell, lỗi403/404 và các preview có control tương ứng; các màn kế thừa style chung. Nút Thực hiện giao dịch khác đã có arrow-left/nền primary giữ thiết kế hiện có. Chờ review UI; [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

V1StaffWorkspace hiển thị các vai trò của user.roles bằng tiếng Việt cạnh tên. CHECKER hiện riêng khi có trong user.privileges. Chỉ nhắc khả năng duyệt theo phạm vi nếu phiên có quyền mở approvals. Menu Tạo đề xuất dẫn tới /staff/maker-checker, Yêu cầu phê duyệt dẫn tới /staff/approvals. Auditor thấy Nhật ký kiểm toán trước các tra cứu. Tài khoản kiêm nhiệm vẫn giữ các mục theo vai trò được cấp. Nhãn và nút tự xuống dòng trên màn nhỏ. [Phiếu và ảnh](../../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md). Chờ người dùng review UI.


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Bỏ nút “Về khu vực làm việc” trong SecurityWorkspaceShell phía khách hàng, giữ đường về Trang chủ qua trình đơn. Nút quay lại của nhân viên vẫn giữ nguyên. [Phiếu kiểm tra](../../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

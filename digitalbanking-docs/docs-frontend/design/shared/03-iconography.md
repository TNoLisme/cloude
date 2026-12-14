# FE iconography — bản thiết kế 18/11/2026

## FE-FND-03-UI-REFRESH — 05/12/2026

Workspace sau đăng nhập thêm4 navigation SVG outline1,8px/currentColor: shield, transfer, check và close. Dùng Icon decorative cạnh nhãn chữ; status success/failure/recipient vẫn có chữ, không chỉ màu. Không thay tên/mapping/asset cũ hoặc icon của login. [Phạm vi](../../management/25-banking-ui-refresh.md), [evidence](../../evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md).

Trạng thái: Draft, chờ review UI/mock sau áp dụng trên customer mock. Căn cứ: yêu cầu người phụ trách FE trong chat 18/11/2026; FE-UI-01/04 và UI-SHARED-01. Không tạo nghiệp vụ, route hoặc API.

## Danh mục

| Nhóm | Nguồn | Quy cách | Dùng cho |
|---|---|---|---|
| Navigation | `src/assets/icons/navigation/*.svg` | Một họ outline nét 1.8, hình 24×24, đơn sắc qua `currentColor` | Sidebar, menu, chevron |
| Feature | `src/assets/icons/feature/*.svg` | Một họ flat duotone, xanh `#2868B2` + navy `#173B5E`, nền `#EAF2FC` | Tài khoản, hồ sơ |
| Illustration | `src/assets/icons/illustration/*.svg` | Vector nét/phẳng cùng bảng màu, khung 240×160 | Trạng thái danh sách tài khoản rỗng |

Không dùng emoji, gradient, shadow trong SVG. `catalog.ts` là nơi duy nhất import asset và map tên; không copy đường dẫn vào feature. `Icon` dùng mask và màu `currentColor`; trạng thái inactive/hover/active/disabled do control cha quyết định bằng CSS semantic colors. `FeatureIcon`/`Illustration` là ảnh trang trí (`alt=""`, `aria-hidden`) và luôn đi cùng text thật. Icon button độc lập cần tên accessible ở button. Size nav sm/md/lg = 16/20/24 px; feature = 32/48/64 px. Illustration co tối đa 240 px.

## Phạm vi triển khai

Đã tạo thư viện icon/asset. Phạm vi đã được chốt trong chat: customer mock hiện tại. Navigation AntD tương đương được thay bằng SVG outline cùng ý nghĩa; card account thêm SVG feature, trạng thái danh sách rỗng thêm illustration cùng text. Không thay màn legacy hay asset gốc.

## Kiểm tra

Ngày 29/11/2026 bổ sung `eye` và `eyeOff` vào catalog navigation cho thao tác che/hiện số dư trên customer v1, theo yêu cầu trong chat. Cùng phong cách outline 24×24, nét 1.8 và màu từ control cha.

Thẻ recent bổ sung `question`, `arrowUpRight`, `arrowDownLeft` cùng họ outline. Tên accessible cho nút dấu hỏi luôn nêu chiều giao dịch sẽ mở khi bấm. Icon đi/nhận đi cùng tiêu đề và dấu tiền, không chỉ dựa vào màu để phân biệt.

Typecheck và lint component; xem phiếu [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-ICONS/2026-11-18-b9ba604/run-01.md]]. Visual audit trước/sau và kiểm tra UI mock tại run-01.


## Chốt phạm vi áp dụng ngày 18/11/2026

Người phụ trách FE trả lời câu hỏi trong chat: “Customer mock hiện tại (đề xuất)”. Đã thay các icon menu của customer mock, thêm feature icon vào card tài khoản và illustration vào danh sách rỗng. Ảnh trước `FE-02-01/2026-11-18-b9ba604/dashboard-layout-run-04.jpg`, sau `FE-FND-03-ICONS/2026-11-18-b9ba604/customer-icons-after.jpg`. Các màn khác chưa thay.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

## FE-04-01-TX-READABILITY — 12/12/2026

Theo chat/ảnh người dùng12/12, các control mang nghĩa quay lại dùng src/shared/ui/BackAction.tsx: BackButton (AntD) và BackLink (Router Link), ArrowLeftOutlined trang trí + nhãn chữ hiện có, nền xanh nhạt/viền xanh/radius12, min-height44px, hover/focus rõ và wrap chữ. Giữ callback/to/disabled và quy trình cũ, không dùng history(-1) ngầm hoặc thêm request. Áp customer account/history, auth recovery, staff lookup/audit/approval/roles, security shell, lỗi403/404 và các preview có control tương ứng; các màn kế thừa style chung. Nút Thực hiện giao dịch khác đã có arrow-left/nền primary giữ thiết kế hiện có. Chờ review UI; [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

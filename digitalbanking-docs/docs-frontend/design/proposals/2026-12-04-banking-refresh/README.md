# Digital Banking — Banking Essential / Concept 01

> Giai đoạn triển khai tiếp trong chat05/12: người dùng cho áp bộ visual đã chỉnh vào UI dự án, **giữ nguyên màn đăng nhập để chốt sau**. Phần application code và giới hạn kiểm chứng ở [management25](../../../management/25-banking-ui-refresh.md), [evidence implementation](../../../evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md). Các hình tại folder này vẫn là concept, không phải screenshot runtime; frame01 đăng nhập không được triển khai.

> Cập nhật05/12/2026, chỉ thiết kế: Home desktop/mobile bỏ trạng thái hoạt động, thời điểm cập nhật, chú thích che số dư; review bỏ box kiểm tra và câu xác thực nếu được yêu cầu; OTP bỏ3 câu nhắc theo yêu cầu; bảo mật/passcode bỏ câu thao tác phụ thuộc quyền/trạng thái trong box lưu ý. Thu gọn khoảng trống và căn giữa review. Box người nhận, số dư che/icon mắt, expiry/countdown và logic action giữ nguyên. Nội dung lịch sử phía dưới không thay kết quả bản mới. [Evidence05/12](../../../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-05-c1092cc/run-01.md).

| Thuộc tính | Giá trị |
|---|---|
| Ngày / trạng thái | 04/12/2026 / Đề xuất — chờ review |
| Task | FE-FND-03-VISUAL-CONCEPT, con của FE-FND-03 |
| Nguồn yêu cầu | Chat: đề xuất và hình minh họa giao diện banking qua Figma; người dùng chọn “Tạo file đề xuất mới” |
| Mức chứng minh | Minh họa thiết kế bằng vector/raster; không phải ảnh chụp app hoặc file Figma đã tạo |
| Phạm vi source | Không thay application code, contract, dependency hoặc baseline design đã duyệt trong vòng concept này |
| Figma | Chờ cài/kết nối Figma; chưa có file key, URL hoặc frame native. Đã chốt sẽ dùng file đề xuất mới |

## 1. Hướng đề xuất

**Banking Essential** giữ navy/blue của dự án, giảm các mảng nền đậm trong workspace và làm rõ thứ bậc thông tin. Sidebar trắng, active nền xanh nhạt, nội dung có khoảng thở; navy tập trung vào thẻ tài khoản và vùng nhận diện đăng nhập. Mỗi màn có một hành động chính rõ ràng.

1. **Tài khoản là trọng tâm trang chủ:** số dư mặc định che, tài khoản đang chọn rõ; nút Chuyển tiền dễ thấy; một danh sách tối đa năm giao dịch hoàn thành với bộ chọn Chuyển đi/Nhận tiền.
2. **Chuyển tiền có nhịp rõ:** nhập → xem lại → kết quả; OTP/passcode là xác thực bổ sung khi server yêu cầu. Số tiền, tài khoản nguồn và người nhận được ưu tiên ở màn review.
3. **Trạng thái không gây hiểu nhầm:** thành công và chưa xác định kết quả dùng hai bố cục/nhãn khác nhau. Unknown hướng người dùng kiểm tra, giữ nguyên điều kiện retry/đối soát.
4. **Nhân viên tập trung tra soát:** bộ lọc tách khỏi bảng, dòng đang chọn rõ và chi tiết nằm bên cạnh; menu và nút xuất chỉ có khi capability cho phép.
5. **Mobile có ưu tiên riêng:** nội dung một cột, số tiền dưới tên thay vì ép tên thành cột hẹp; CTA cao 48 CSS px; navigation bốn mục chính và menu mở toàn bộ vùng được phép. Đây là phương án navigation đang đề xuất, chưa thay menu mobile hiện hành.

## 2. Bộ minh họa

So với CSS/source hiện hành đã đọc, các khác biệt có chủ đích là:

| Vùng | Hiện hành | Concept01 |
|---|---|---|
| Customer shell | Sidebar trắng284px, topbar min-height100px, nav item min-height66px | Sidebar trắng240px, topbar80px, nav active gọn48px; thêm không gian nội dung |
| Staff shell | Sidebar navy224px | Sidebar trắng240px dùng chung ngôn ngữ customer; giữ menu theo role/capability |
| Nội dung chính | Body mặc định14px; thông tin tùy module | Body mục tiêu16px, table/label14px, metadata tối thiểu12px; không tăng đồng loạt bảng staff |
| Hình học | Shared control8px, card12/14px | Control10px, panel16px; đây là đề xuất visual, chưa đổi theme |
| Trang chủ | Account và recent ở hai khối; hai hướng giao dịch đã có nhãn | Account card navy, CTA Chuyển tiền nổi bật; đề xuất thêm khối hạn mức từ dữ liệu đã có |

Nguồn đối chiếu: CustomerHome.module.css, AppLayout.module.css, theme.ts và management23. Sidebar customer vốn đã trắng; điểm mới là thu gọn và đồng nhất với staff, không mô tả nhầm toàn bộ giao diện cũ đều nền đậm.

Mở [gallery HTML](index.html) hoặc [ảnh tổng quan desktop](overview.png), [ảnh mobile](mobile-overview.png). Gallery có liên kết đến từng SVG và PNG. Desktop minh họa vùng app 1440×1000; mobile 390×1100. Mỗi ảnh thêm dải chú thích concept 48px bên ngoài UI. Viewport nghiệm thu dự án vẫn là 360/768/1440; hình mobile390 không thay bằng chứng responsive ở360.

| ID / Screen ID nguồn | Hình | Ý định thay đổi |
|---|---|---|
| 01 / AUTH-LOGIN | [PNG](assets/01-login.png) · [SVG](assets/01-login.svg) | Split layout, form rõ thứ bậc, phương thức passcode là action phụ theo availability |
| 02 / CUST-HOME | [PNG](assets/02-home.png) · [SVG](assets/02-home.svg) | Account summary navy, số dư che, recent direction có chữ và CTA Chuyển tiền |
| 03 / CUST-TRANSFER | [PNG](assets/03-transfer.png) · [SVG](assets/03-transfer.svg) | Form chính + khối hướng dẫn/hạn mức; trạng thái người nhận bên dưới field |
| 04 / CUST-TRANSFER — review | [PNG](assets/04-review.png) · [SVG](assets/04-review.svg) | Số tiền lớn, cặp nguồn–đích và nội dung dễ đối chiếu trước khi xác nhận |
| 12 / CUST-TRANSFER — challenge | [PNG](assets/12-transfer-challenge.png) · [SVG](assets/12-transfer-challenge.svg) | OTP, thời hạn và cooldown gửi lại tách nhau; OTP trống thì xác minh disabled |
| 05 / CUST-RESULT | [PNG](assets/05-receipt.png) · [SVG](assets/05-receipt.svg) | Biên nhận chỉ dùng khi server xác nhận COMPLETED |
| 06 / CUST-HISTORY | [PNG](assets/06-history.png) · [SVG](assets/06-history.svg) | Filter card, table rộng, amount căn phải, direction/status bằng chữ |
| 07 / STAFF-AUDIT | [PNG](assets/07-audit.png) · [SVG](assets/07-audit.svg) | Ví dụ Auditor: list/detail đồng thời; UTC, reference/correlation/action rõ |
| 08 / AUTH-WORKSPACE — security | [PNG](assets/08-security.png) · [SVG](assets/08-security.svg) | Thiết bị hiện tại, hạn dùng, action và form tên thiết bị phân nhóm |
| 09 / CUST-RESULT — unknown | [PNG](assets/09-unknown.png) · [SVG](assets/09-unknown.svg) | Nhãn chưa xác định, không biểu tượng thành công; retry/check theo controller |
| 10 / CUST-HOME mobile | [PNG](assets/10-mobile-home.png) · [SVG](assets/10-mobile-home.svg) | Account → CTA → recent, một cột, số tiền trên hàng riêng |
| 11 / CUST-TRANSFER mobile | [PNG](assets/11-mobile-transfer.png) · [SVG](assets/11-mobile-transfer.svg) | Form một cột, input 16px, khoảng thao tác rõ |

Đây là 12 khung đại diện cho hướng visual, không phải đã redesign và nghiệm thu toàn bộ danh mục màn của dự án. Account/profile detail, maker–checker, staff lookup/risk, auth lỗi và các state phụ còn áp hệ component chung ở bước triển khai sau review.

## 3. Token và component đề xuất

### Điều chỉnh box người nhận — 04/12/2026 / run-02

Theo yêu cầu người dùng **chỉ sửa thiết kế, chưa sửa code**, frame03 desktop và11 mobile thay dòng chữ xanh bằng box read-only ngay dưới Số tài khoản nhận. Box nền #F5F7FB, viền #DCE5EE, radius10; desktop cao92px, mobile96px với tên mẫu ngắn. Bên trong có nhãn **Người nhận**, tên **Nguyễn Thị B** màu nội dung đậm (20px desktop/19px mobile), và hàng riêng có dấu kiểm + **Đã xác minh người nhận**. Đây là thông tin hệ thống, không phải ô cho phép nhập/sửa tên.

Khi dựng native, box dùng Auto Layout/hug height để tên dài xuống dòng, không cố định chiều cao theo mẫu. Chỉ mô tả trạng thái resolve thành công trong hai khung hiện tại; không suy ra người dùng được tiếp tục khi chưa xác minh. Khi số tài khoản thay đổi, dữ liệu xác minh cũ phải mất hiệu lực theo flow hiện hành; không thêm rule/API mới. Tên và status không chỉ được phân biệt bằng màu. Bố cục amount/nội dung/CTA đã được dời để nhường chỗ cho box.

Đã cập nhật SVG/PNG, scene nguồn, ảnh tổng quan và ZIP; code frontend/backend không đổi trong run-02. [Phiếu kiểm tra](../../../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-04-c1092cc/run-02.md). Native Figma vẫn chưa được tạo.

[tokens.json](tokens.json) chứa giá trị đề xuất, không tự nạp vào theme ứng dụng.

| Vai trò | Giá trị / lý do |
|---|---|
| Brand/action | Navy #173B5E; primary/focus #2868B2, giữ nhận diện |
| Surface | Background #F5F7FB, panel trắng; nền active #EAF2FC |
| Nội dung | Main #223449; secondary #53667E để đọc tốt trên nền sáng |
| Control border | #8294A8; tách khỏi border trang trí #DCE5EE để dễ nhận diện input |
| Trạng thái | Success #237A52, warning #8A520A, error #B53A3A; luôn kèm chữ/icon đúng nghĩa |
| Chữ | Inter / Segoe UI; heading30, body16, table/label14, metadata12; Money dùng tabular numerals khi triển khai |
| Hình học | Panel radius16, control10; spacing4/8/12/16/24/32/48; CTA48px |

Các component cần dựng native trong Figma: AppShell/Sidebar/Header, PageHeader, AccountSummary, DirectionChoice, TransactionRow, FormField, Stepper, ReviewPair, StatusBadge, DataTable, ChallengePanel, Receipt/UnknownPanel và MobileNavigation. Cần variant default/hover/focus/disabled/pending/error, cùng Auto Layout và constraints. SVG chưa cung cấp native component, variable binding hoặc prototype interactions.

## 4. Giữ nguyên nghiệp vụ

- Không thêm thẻ thanh toán, QR, thanh toán hóa đơn, nạp tiền, đầu tư, biểu đồ chi tiêu/tổng hợp mới hoặc tính năng ngoài MVP.
- Các con số, tên, ID, ngày giờ là dữ liệu tổng hợp để đánh giá layout. Hạn mức ví dụ không phải trần production. Thẻ tài khoản không phải card/payment product.
- Số dư ban đầu che; số tài khoản và PII dùng masked fields theo contract. Resolver chỉ hiện tên trong phạm vi đã cho phép. Staff Auditor không được suy ra quyền đọc full profile từ menu minh họa.
- Input số tiền minh họa giữ chuỗi digits `1250000`; review/receipt dùng formatter VND. Chưa đổi parser thành input có dấu phân nhóm.
- OTP/passcode/TTL/cooldown lấy từ server/controller. Frame12 mô tả mã trống, verify disabled do chưa nhập; cooldown gửi lại không tự khóa verify khi mã hợp lệ và verify không bị rate-limit.
- Unknown có reference tổng hợp và ví dụ các điều kiện thao tác đã được thỏa. Khi thiếu reference hoặc còn cooldown/pending/budget guard, action tương ứng phải disabled theo code hiện có. Không tạo intent/key mới khi retry.
- Khối hạn mức trên home chỉ là đề xuất đưa dữ liệu GET limits hiện có lên trang, chưa có quyết định thêm request/cache behavior vào home runtime. Cần dùng adapter/query scope hiện hành và kiểm loading/error độc lập nếu triển khai.

## 5. Chuyển lên Figma

Tên file đã đề xuất: **Digital Banking — UI Refresh / Concept 01**. Người dùng đã chọn tạo file mới. Các page dự kiến:

| Page | Nội dung |
|---|---|
| 00 — Read me | Brief, phạm vi, version, điểm cần review |
| 01 — Foundations | Color/type/spacing, components và interaction variants |
| 02 — Customer desktop | Home, nhập, review, challenge, receipt, history, unknown |
| 03 — Auth & security | Login, passcode và device management |
| 04 — Staff | Audit list/detail; các màn staff khác sau khi hướng chung được review |
| 05 — Responsive | Mobile minh họa; bổ sung360/768 và stress cases khi dựng native |

Các SVG là nguồn vector chuẩn bị cho bước nhập/dựng lại trên Figma. Sau nhập phải kiểm font/layer/text, tách dải chú thích khỏi app frame và dựng lại Auto Layout/components; không coi nhập SVG là đã có hệ component. PNG là ảnh xem nhanh. [Gallery](index.html) là gallery local, không phải Figma link.

**Chưa có Figma URL/file key/frame IDs hoặc native canvas được ghi trong lần chạy này.** Cài/kết nối Figma là đầu vào cần thiết để tiếp tục tạo file mới và xác minh khung hình trên Figma. Không tự ghi artifact local là bản thiết kế đã xuất bản ở Figma.

## 6. Kiểm tra và bước tiếp

Đã render PNG từ cùng scene vector bằng System.Drawing/Segoe UI; kiểm ảnh desktop tổng quan và các ảnh chính/mobile. [render-check.json](render-check.json) kiểm text nằm trong canvas, không thay kiểm Auto Layout, zoom, accessibility hoặc browser runtime. Bảng màu có phép tính tương phản tĩnh ở [quality-check.json](quality-check.json).

Trình tự tiếp: hoàn tất file Figma khi kết nối sẵn sàng → review visual direction và các lựa chọn sidebar/account card/navigation → áp shell/tokens trước → triển khai từng nhóm màn với MSW/contract → browser/regression và cập nhật evidence theo FE-TEST-03. Không coi concept được tạo là người dùng đã duyệt UI; không đóng task cha hoặc GAP từ ảnh.

Nguồn quyết định và giới hạn: [phiếu chạy](../../../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-04-c1092cc/run-01.md), [management24](../../../management/24-banking-visual-concept.md). Skill dùng checklist tĩnh; Python search không chạy được, không có output design-system tự sinh được xác nhận. Đã đọc thủ công đúng hàng Banking/Traditional Finance trong colors.csv; không áp palette navy/gold mẫu lên dự án.

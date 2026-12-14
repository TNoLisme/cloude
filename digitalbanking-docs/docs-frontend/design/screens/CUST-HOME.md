# CUST-HOME — Tổng quan khách hàng

> Concept05/12/2026: bỏ trạng thái hoạt động, thời điểm cập nhật và chú thích che số dư trên home desktop/mobile; giữ số dư che/icon mắt. Không thay UI runtime hoặc logic account/cache. [Thiết kế](../proposals/2026-12-04-banking-refresh/README.md), [evidence](../../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-05-c1092cc/run-01.md).

> Cập nhật FE-02-01 18/11: preview v2 riêng tại `/customer?customerPreview=v2` đã nối CustomerAccountCard với mock listAccounts. Thẻ tái dùng Panel/balance-card, đọc accountNumberMasked, availableBalance string, status và asOf; nút chi tiết nằm trong card để không bị breakpoint legacy ẩn trên mobile/tablet. Loading, rỗng, lỗi và retry có trong preview. Transfer/history chưa nối; auth v2 vẫn vào màn phiên chung. [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-02.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-HOME |
| Trạng thái UI | Có source UI |
| Route trong code | /customer |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-02-customer-and-accounts.md]], [[digitalbanking-docs/docs-frontend/features/FE-04-transaction-history.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/accounts/AccountPages.tsx dòng 58–155](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/accounts/AccountPages.tsx#L58-L155)

[Source frontend/src/styles.css dòng 125–174](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L125-L174)

[Source frontend/src/styles.css dòng 479–524](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L479-L524)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

BankingLayout customer → Heading Tổng quan/subtitle tên user → ErrorPanel account → một overview-grid cho mỗi account → Panel Giao dịch gần đây → footnote.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| HOME-HEADING | Heading | Tổng quan, Xin chào displayName | Tĩnh |
| HOME-ACCOUNT-ERROR | ErrorPanel | accounts.error | Refetch accounts |
| HOME-BALANCE | Panel/.balance-card | CreditCardOutlined, Tài khoản VND, Status, masked number, Money balance | Đọc số dư server |
| HOME-TRANSFER | Button primary + Swap | Chuyển tiền | /customer/transfers/new |
| HOME-HISTORY | Button + History icon | Lịch sử giao dịch | /customer/transfers |
| HOME-INFO | Panel title Thông tin tài khoản | AccountInfo Descriptions một cột, owner/number/currency/status/openedAt | Xem chi tiết tài khoản theo accountId |
| HOME-RECENT | Panel + HistoryList recent | Giao dịch gần đây, subtitle Các giao dịch đã hoàn tất của bạn | Tải 5 COMPLETED, link Xem tất cả |
| HOME-FOOTNOTE | p.footnote | Số dư được hiển thị theo kết quả đã xác nhận của hệ thống | Tĩnh |

## 4. Style và kích thước

overview-grid dùng minmax(0,1.8fr) và minmax(260px,1fr), gap/margin-bottom24. Panel số dư có border-top4px primary. Balance amount36px/750, line-height1.25, letter-spacing-1.2, navy. Balance-top justify-between, margin-bottom25. Icon account nền #EAF2FC, padding10/radius9, font18. Shared [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]].

## 5. Trạng thái và tương tác

Account pending dùng Loading, rỗng thành công dùng EmptyState Bạn chưa có tài khoản, lỗi có retry. Có dữ liệu map từng account thành một grid. Giao dịch gần đây có loading/error riêng theo HistoryList. Action chuyển tiền vẫn hiện ở card trong source, guard/PIN xử lý khi vào route.

## 6. Responsive

Tối đa1100 overview-grid một cột và ẩn panel thông tin thứ hai. Tối đa767 amount32px, balance-top margin-bottom22, overview margin-bottom20, action nowrap gap8 với button12px/padding8×10. Recent dùng card mobile thay bảng theo CUST-HISTORY. Layout theo [[digitalbanking-docs/docs-frontend/design/shared/02-layouts-and-navigation.md]].

## 7. Accessibility và nội dung

Heading h1 có tabIndex -1, status có text/icon. Thông tin account là Descriptions. Kiểm chứng keyboard giữa card/link và vùng recent theo FET-03/14.

## 8. Cập nhật khi triển khai

FE-02-01 cập nhật DTO/balance/status theo server, FE-04-01 cập nhật recent list theo contract, route đích của history theo FE-ARCH-03.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].


### Cập nhật ngày 18/11/2026 — CUSTOMER sau đăng nhập

Người phụ trách FE chốt trong chat: “tôi muốn sau khi đăng nhập thành công thì vào phần dashboard của customer, và trên màn hình chính của customer thì bỏ phần hiển thị trạng thái hoạt động của tài khoản ( đang hoạt động )”. Quyết định này thay thế phần giữ màn phiên chung sau login **đối với CUSTOMER**: trong preview auth v2, người dùng có userType và role CUSTOMER đến tổng quan `/customer?authPreview=v2`, dùng cùng controller phiên; không seed phiên customer riêng. Màn tổng quan không hiển thị status tài khoản; chi tiết vẫn đọc status theo contract. Vai trò khác giữ màn phiên chung; chưa chốt mapping GAP-07. Preview riêng vẫn tồn tại. Bản mock đang chờ review, không chứng minh runtime v2 hay quyền/ownership BE. Chi tiết: [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-03.md]].


### Run-04 ngày 18/11/2026 — trang chủ customer theo ảnh tham khảo

Theo yêu cầu người phụ trách FE trong chat 18/11, trang chủ mock dùng topbar thương hiệu/lời chào, sidebar trắng với icon và vùng active kiểu ảnh tham khảo. Menu chỉ có Trang chủ, Thông tin tài khoản và Hồ sơ của tôi, là các màn v2 đã nối trong FE-02-01. Nội dung chính hiển thị masked account, số dư khả dụng/asOf và thông tin tài khoản đọc từ GET /accounts; không dựng lãi suất, thẻ, vay, hóa đơn, khuyến mãi hoặc số liệu tổng hợp không có nguồn. Transfer/history có contract nhưng UI v2 thuộc task khác nên chưa mở menu ở đây. Dashboard tiếp tục không có nhãn trạng thái; màn chi tiết vẫn hiển thị status. Browser mock đã xem tại `/customer?authPreview=v2`; ảnh và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-04.md]]. Chờ review UI, không khẳng định API thật.


### Iconography mock ngày 18/11/2026

Người phụ trách FE chốt áp dụng trên customer mock hiện tại trong chat 18/11. Menu Trang chủ/Thông tin tài khoản/Hồ sơ dùng `Icon` outline trong catalog, màu theo trạng thái của nút; thẻ account dùng `FeatureIcon` hai màu; danh sách account rỗng dùng `Illustration` đi cùng text. Không đổi nội dung, route hay API. SVG và quy tắc tại [[digitalbanking-docs/docs-frontend/design/shared/03-iconography.md]], ảnh trước/sau ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-ICONS/2026-11-18-b9ba604/run-01.md]].


### FE-04-01-MOCK dashboard gần đây ngày 19/11/2026

Vùng Giao dịch gần đây trên CUST-HOME đọc GET `/transactions` page0/size5/status=COMPLETED, hiển thị counterparty masked theo response, Money và thời điểm; có link chi tiết và Xem lịch sử. Loading/empty/error/retry độc lập với tài khoản. Đây là demo mock theo FE-04, không thay quyết định về UI cuối hoặc chứng minh server. [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].

### FE-02-01-V1-API ngày 24/11/2026

Màn thật `/customer` sau auth v1 dùng cùng bố cục topbar/sidebar ba mục customer và `CustomerAccountCard`; source `src/features/accounts/v1/V1CustomerDashboard.tsx`. Dữ liệu GET `/api/v1/accounts`, query theo userId/customerId, số tài khoản đã mask, số dư khả dụng và asOf từ server; có loading/rỗng/lỗi/refresh thủ công. Account status không hiện trên trang chủ. History/limits và công cụ fixture không xuất hiện trong runtime v1. HTTP QA thật đạt nhưng browser sau OTP bị chặn bởi INT-10 privileges; chưa có screenshot dashboard v1 hay duyệt thiết kế cuối. [[digitalbanking-docs/docs-frontend/evidence/FE-02-01-V1-API/2026-11-24-eb4e2e7/run-01.md]].


### FE-BE-INT-10 & chốt UI M2 ngày 25/11/2026

Sau khi sửa projection `AuthResponse.user.privileges` (`DEC-INT-021`), Playwright browser E2E (`http://localhost:5173`) đã vào được `/customer`, xác nhận hiển thị đúng số dư/masked account, không hiện account status trên trang chủ, và lưu ảnh chụp thực tế tại `screenshots/m2-customer-home.png`; người phụ trách FE đã chốt UI M2 ngày 25/11/2026. [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]].

### Thay đổi số dư trang chủ ngày 29/11/2026

User yêu cầu bỏ màn kiểm tra kết quả chuyển tiền ngày 29/11/2026. Đã gỡ mục thường trực khỏi sidebar. Vị trí đối chiếu GAP-09 và route còn chờ user chốt tại [Recovery UI run-01](../../evidence/FE-03-02-RECOVERY-UI/2026-11-29-c1092cc/run-01.md).

Người phụ trách FE yêu cầu mặc định che số dư và mở bằng nút con mắt. Trang chủ v1 dùng `CustomerAccountCard` với trạng thái che trong bộ nhớ của thẻ. Nút có tên accessible **Hiện số dư** hoặc **Ẩn số dư**, số tiền chỉ có trong nội dung hiển thị khi mở. Account number lấy từ `accountNumberMasked` của API. Bộ icon mắt nằm trong catalog SVG outline. [Home UI run-01](../../evidence/FE-02-01-HOME-UI/2026-11-29-c1092cc/run-01.md).

User chốt trong chat 29/11/2026 cho thẻ bên phải dùng 5 giao dịch COMPLETED mới nhất của tài khoản đang chọn. Mặc định `DEBIT`, dấu hỏi chuyển sang `CREDIT` và bấm lần nữa quay lại. Một thẻ lịch sử duy nhất. Với nhiều account có bộ chọn, mặc định account đầu tiên. Account ở trái, recent ở phải trên desktop, xếp dọc ≤1100 px. Query dùng API v1 `listTransactions`, size 5, page 0 và thứ tự mặc định server. Mỗi dòng có icon đi/nhận, counterparty đã che, ngày giờ, Money và chevron mở chi tiết. Chế độ rỗng/lỗi/tải có phản hồi riêng.

## FE-FND-03-UIUX — 04/12/2026

Bộ chọn có chữ Chuyển đi/Nhận tiền thay icon dấu hỏi; pressed state và accessible name; tên người nhận wrap, font chính14px, thời gian12px. Giữ accountId/direction/COMPLETED/size5, masking và balance che ban đầu. Menu mobile đầy đủ hai cột và bỏ hai nút trùng. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

V1HomeOverview + HomeAccountSummary thay panel trắng bằng account navy; masked account, số dư che/icon mắt, bỏ status/asOf/chú thích ở home. GET limits(accountId) có query user/account/no retry/gcTime0 và state riêng, không mock mức số. Recent giữ5COMPLETED và direction, reset balance theo user/account. CTA chuyển tiền. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

## FE-02-01-SELF-FULL-NUMBERS — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage. Source v1: HomeAccountSummary/V1HomeOverview, AccountInformation/AccountDetail, CustomerProfileView, M5TransferPage (source/own-account selectors) và HistoryView (account filter). Những mô tả masked ở các mốc trước giữ lịch sử; trong phạm vi self đã chốt, UI ưu tiên accountNumber/phone do BE trả. Không thay số tiền/description/destination trong request, không đổi các trường tài khoản masked ở review/receipt/counterparty. Khi phone=null hiển thị Chưa cập nhật; giữ số0 đầu. [Phiếu](../../evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md), chờ review UI/API hosted và task cha vẫn mở.

## FE-04-01-TX-READABILITY — 12/12/2026

TransactionAmount (src/shared/ui) dùng formatter Money chính xác hiện có, CREDIT → +/token success xanh #237a52; DEBIT → −/token error đỏ #b53a3a. INTERNAL/enum không biết giữ trung tính không dấu, vì không được tự chọn góc nhìn khác API. Dấu hỗ trợ phân biệt ngoài màu. Áp các số tiền theo direction response ở history customer list/detail/recent, home v1 và staff list/detail. Số dư, hạn mức, review và receipt không có direction không suy diễn thành dòng tiền đã ghi nhận. Không đổi amount/payload/BE/precision/timezone. Back controls theo shared navigation, chờ review UI; [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Nút mắt cạnh số tài khoản điều khiển số trên thẻ và trong bộ chọn. Nút cạnh số dư hoạt động độc lập. Nhấn vào số hoặc dấu mũi tên để mở thông tin tài khoản. Đổi tài khoản sẽ che lại cả hai. [Phiếu kiểm tra](../../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

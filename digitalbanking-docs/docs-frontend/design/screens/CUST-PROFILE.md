# CUST-PROFILE — Hồ sơ cá nhân

> Trong bản FE-REL-V1-AUDIT-14, panel CCCD self chỉ hiển thị trạng thái chưa lưu hoặc giá trị masked. Form nhập thay thế cần recent MFA và xóa giá trị khỏi form trước khi gửi.

> Cập nhật FE-02-01 18/11: preview riêng `/customer/profile?customerPreview=v2` gọi mock getMyProfile; `CustomerProfilePanel` dùng fullName, phoneMasked/emailMasked, status, createdAt; null/thiếu hiển thị “Chưa có thông tin”. Loading/error/retry có trong preview; không suy ra PIN. [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-02.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-PROFILE |
| Trạng thái UI | Có source UI |
| Route trong code | /customer/profile |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-02-customer-and-accounts.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/accounts/AccountPages.tsx dòng 194–254](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/accounts/AccountPages.tsx#L194-L254)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

BankingLayout customer → Heading Hồ sơ/Thông tin cá nhân chỉ đọc → ErrorPanel → Loading hoặc Panel narrow Thông tin của bạn → Descriptions → actions PIN.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| PROFILE-INFO | Descriptions column1 | Họ và tên, điện thoại, email, ngày tham gia, PIN giao dịch | Giá trị từ query profile |
| PROFILE-PIN-STATUS | Descriptions item | Đã thiết lập / Chưa thiết lập theo isPinSet | Đọc |
| PROFILE-PIN-CHANGE | Button primary | Đổi PIN khi đã thiết lập | /customer/pin/change |
| PROFILE-PIN-RESET | Button | Quên PIN khi đã thiết lập | /customer/pin/reset |
| PROFILE-PIN-SETUP | Button primary | Thiết lập PIN khi chưa có | /customer/pin/setup |
| PROFILE-ERROR | ErrorPanel | query.error | Retry refetch |

## 4. Style và kích thước

Panel narrow và .actions flex-wrap/gap12 theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]]. Ngày format theo shared date, label/value Descriptions Ant Design.

## 5. Trạng thái và tương tác

Pending Loading, error ErrorPanel. Query.data render panel. isPinSet quyết định hai action hoặc setup. Đây là hồ sơ đọc theo component hiện có.

## 6. Responsive

Một cột dữ liệu, panel body24×20 trên mobile, action wrap tự nhiên. Main layout theo [[digitalbanking-docs/docs-frontend/design/shared/02-layouts-and-navigation.md]].

## 7. Accessibility và nội dung

Các field là Descriptions read-only, actions có text rõ. Source trả phone/email được render trực tiếp, FE-FND-02 phải đồng bộ field masked/permission trước phát hành.

## 8. Cập nhật khi triển khai

FE-02-01 và GAP-01 chốt phạm vi PIN, cập nhật link/field theo API đích. Bất kỳ đổi masking/copy/action phải cập nhật PROFILE-*.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

### FE-02-01-V1-API ngày 24/11/2026

Runtime v1 mở `/customer/profile`, gọi GET `/api/v1/customers/me`, tái dùng panel hồ sơ chỉ đọc cho fullName, phoneMasked/emailMasked nullable, status và createdAt. Không hiện PIN/action legacy. Loading/lỗi/retry độc lập với danh sách account. QA HTTP thật đạt response 200 và masking; browser sau OTP chờ INT-10 privileges. [[digitalbanking-docs/docs-frontend/evidence/FE-02-01-V1-API/2026-11-24-eb4e2e7/run-01.md]].


### FE-BE-INT-10 & chốt UI M2 ngày 25/11/2026

Sau sửa `INT-10`, Playwright browser E2E đã kiểm chứng `/customer/profile` (masked phone, reload khôi phục phiên `GET /api/v1/auth/session` + logout 204) kèm screenshot `m2-customer-profile.png`, và người phụ trách FE đã chốt UI M2 ngày 25/11/2026. [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]].

30/11/2026 — phụ đề v1 đổi thành “Thông tin cá nhân của bạn.” theo yêu cầu dùng câu chữ cho người dùng thực tế; khả năng chỉ đọc và schema không đổi. [Phiếu chỉnh UI/copy](../../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-01.md).


## FE-FND-03-UI-REFRESH — 05/12/2026

CustomerProfilePanel giữ dữ liệu masked và null labels; không đổi API hoặc quyền. Kế thừa shell trắng/sidebar240, card16px, controls48 và text trong authenticated theme. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-CUSTOMER-UI-REFINE — 10/12/2026

Cập nhật customer runtime v1 theo chat10/12: Heading Hồ sơ có nút CCCD của tôi ở action bên phải, icon thẻ căn cước/mũi tên, gradient xanh và shadow nhẹ. CustomerProfileView riêng v1 thay CustomerProfilePanel v2 trên runtime; giữ preview v2 độc lập. Hai card thông tin cá nhân và tài khoản cá nhân chia hai cột, xếp dọc dưới900px. Bỏ trạng thái/ngày tham gia. Họ tên/điện thoại/email giữ nguồn profile, liên hệ masked/null fallback. Card tài khoản dùng listAccounts cùng scope user/customer, liệt kê accountNumberMasked và currency, link detail; loading/error/retry/empty độc lập, lỗi không xóa card cá nhân. Không thêm số dư hoặc dữ liệu account đầy đủ.

Modal CCCD: width600/max-width browser, title có icon, hero gradient navy/xanh, card giá trị masked nền xanh nhạt, note khóa và vùng nhập có icon. Không dùng đồ họa chứng nhận đã KYC. Nội dung vẫn optional, masked last4, 12digits, clear-before-send/close, CSRF/fresh MFA, request cancellation/session isolation và no automatic POST retry. Nút Save/Reload giữ tên accessible, icon decorative aria-hidden. UIUXPreview dev/MSW bổ sung GET/POST đúng operation CCCD, chỉ giữ masked value trong memory, không chứng minh security BE. Source chưa commit trên nền8e7429e. [Run-01](../../evidence/FE-CUSTOMER-UI-REFINE/2026-12-10-8e7429e/run-01.md).

## FE-02-01-SELF-FULL-NUMBERS — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage. Source v1: HomeAccountSummary/V1HomeOverview, AccountInformation/AccountDetail, CustomerProfileView, M5TransferPage (source/own-account selectors) và HistoryView (account filter). Những mô tả masked ở các mốc trước giữ lịch sử; trong phạm vi self đã chốt, UI ưu tiên accountNumber/phone do BE trả. Không thay số tiền/description/destination trong request, không đổi các trường tài khoản masked ở review/receipt/counterparty. Khi phone=null hiển thị Chưa cập nhật; giữ số0 đầu. [Phiếu](../../evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md), chờ review UI/API hosted và task cha vẫn mở.


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Hồ sơ là ngoại lệ hiển thị trực tiếp số tài khoản chính chủ theo API, kể cả khi người dùng vừa ẩn số trên màn khác. Không có nút mắt cho số tài khoản trong hồ sơ. [Phiếu kiểm tra](../../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

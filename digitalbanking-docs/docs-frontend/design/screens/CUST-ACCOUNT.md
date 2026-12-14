# CUST-ACCOUNT — Chi tiết tài khoản

> Cập nhật FE-02-01 18/11: preview riêng `/customer/accounts/:accountId?customerPreview=v2` gọi mock getAccount; `CustomerAccountDetailPanel` trình bày owner.fullName, masked number, availableBalance, currency/status/createdAt/asOf, giữ Money decimal string. Có loading/403/404/retry/quay lại, direct URL/reload theo fixture; không có action transfer. [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-02.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-ACCOUNT |
| Trạng thái UI | Có source UI |
| Route trong code | /customer/accounts/:accountId |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-02-customer-and-accounts.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/accounts/AccountPages.tsx dòng 58–93](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/accounts/AccountPages.tsx#L58-L93)

[Source frontend/src/features/accounts/AccountPages.tsx dòng 156–193](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/accounts/AccountPages.tsx#L156-L193)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

BankingLayout customer → Heading Chi tiết tài khoản/subtitle ownership → ErrorPanel → Loading hoặc Panel narrow Tài khoản VND.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| ACCOUNT-TITLE | Heading | Chi tiết tài khoản | Tĩnh |
| ACCOUNT-ERROR | ErrorPanel | query.error | Refetch detail |
| ACCOUNT-PANEL | Panel narrow | Tài khoản VND | Khối dữ liệu |
| ACCOUNT-BALANCE | Money.balance-value | query.data.balance | Hiển thị tiền |
| ACCOUNT-INFO | AccountInfo/Descriptions column1 colon=false | Chủ tài khoản, masked number, loại tiền, Status, ngày mở | Đọc dữ liệu |
| ACCOUNT-TRANSFER | Button primary trong Link | Chuyển tiền | /customer/transfers/new |

## 4. Style và kích thước

Panel narrow max-width644/margin auto/body28×32, balance36px, Descriptions content wrap theo global. Heading/card/theme tại [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]].

## 5. Trạng thái và tương tác

Pending Loading. Query error có retry và không có card nếu query.data chưa tồn tại. Đã có row render account info; trạng thái account hiện bằng Status. Source không có action sửa account trên màn này.

## 6. Responsive

Panel narrow mobile body24×20, balance32px, Descriptions label max-width140 ở tối đa767. Customer layout có bottom nav và padding-bottom100.

## 7. Accessibility và nội dung

Title và retry text rõ, Descriptions trình bày nhãn/giá trị, chuyển tiền là link/Button. Kiểm chứng long masked account/text wrapping và keyboard.

## 8. Cập nhật khi triển khai

FE-02-01 giữ accountId string, cập nhật status/DTO mới. Nếu bổ sung điều kiện disabled chuyển tiền hoặc show masked owner theo quyền, cập nhật ACCOUNT-* trong file này.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

### FE-02-01-V1-API ngày 24/11/2026

Runtime v1 mở `/customer/accounts/:accountId` từ danh sách hoặc direct URL, gọi `getAccount`. `V1CustomerDashboard` hiện số dư, số tài khoản mask, currency, status, ngày mở, asOf và **mã khách hàng** từ `owner.customerId`; không dùng `owner.fullName` của preview v2 vì v1.1.0 không có field đó. 403/404 hiện lỗi an toàn và nút quay lại, không render detail cũ. QA HTTP thật đã kiểm 200/403/404; browser còn chờ INT-10 privileges. [[digitalbanking-docs/docs-frontend/evidence/FE-02-01-V1-API/2026-11-24-eb4e2e7/run-01.md]].


### FE-BE-INT-10 & chốt UI M2 ngày 25/11/2026

Sau sửa `INT-10`, Playwright browser E2E đã kiểm chứng luồng từ trang chủ vào `/customer/accounts/:accountId` (`Mã khách hàng`, số tài khoản mask, trạng thái) kèm screenshot `m2-customer-detail.png`, và người phụ trách FE đã chốt UI M2 ngày 25/11/2026. [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]].


## FE-FND-03-UI-REFRESH — 05/12/2026

AccountDetail v1 giữ nguyên fields owner.customerId/masked account/Money/status/created/asOf và quyền API. Chỉ kế thừa shell trắng, panel radius16, body/control/type và responsive của BankingAppearance; không bỏ trạng thái/thời điểm ở detail khi yêu cầu05/12 chỉ nói home. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-02-01-ACCOUNT-UI — 10/12/2026

Thay thế bố cục detail v1 mô tả ở trên theo yêu cầu người dùng trong chat 10/12/2026 và ảnh tham chiếu. Route giữ /customer/accounts/:accountId. Heading Tài khoản nguồn; AccountInformation render tổng số dư khả dụng dạng vòng đỏ, nút che/hiện (che mặc định), số lượng và danh sách tài khoản với tên từ auth.user.displayName, accountNumberMasked và số dư VND từ listAccounts. Tổng tính bằng BigInt minor units, kể cả tổng vượt độ dài Money của một tài khoản. Vòng là trang trí tổng số dư, không biểu diễn tỷ trọng.

Bỏ mã khách hàng, trạng thái, ngày mở/cập nhật khỏi UI customer này. Không sửa AccountDetail dùng cho staff, DTO, BE hoặc quyền. getAccount vẫn kiểm direct URL trước khi hiển thị; sau đó tải listAccounts với key chứa user/customer. Loading/error/retry/empty có nội dung riêng, lỗi không render số dư cũ.

Bên dưới là Truy vấn lịch sử giao dịch: select Số tài khoản (thẻ tài khoản cũng chọn cùng giá trị), ngày từ/đến và nút Truy vấn. Ngày từ inclusive, ngày đến exclusive, UTC+07 theo lịch sử hiện hành; không tự đặt khoảng ngày. Submit hợp lệ mở route lịch sử hiện có với accountId/from/to, page mặc định 0. Không có định dạng tập tin, PDF hoặc nút tải.

CSS module AccountInformation: desktop chia 2 cột, tối đa650px xếp dọc; form chuyển từ nhãn/control/action sang một cột trên mobile. Nút eye có accessible name/pressed, form có label và lỗi role alert; số tài khoản giữ masked theo Security. Source chưa commit trên nền8e7429e. Checks/review: [phiếu chạy](../../evidence/FE-02-01-ACCOUNT-UI/2026-12-10-8e7429e/run-01.md); chưa duyệt UI cuối hoặc nghiệm thu task cha.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

## FE-02-01-SELF-FULL-NUMBERS — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage. Source v1: HomeAccountSummary/V1HomeOverview, AccountInformation/AccountDetail, CustomerProfileView, M5TransferPage (source/own-account selectors) và HistoryView (account filter). Những mô tả masked ở các mốc trước giữ lịch sử; trong phạm vi self đã chốt, UI ưu tiên accountNumber/phone do BE trả. Không thay số tiền/description/destination trong request, không đổi các trường tài khoản masked ở review/receipt/counterparty. Khi phone=null hiển thị Chưa cập nhật; giữ số0 đầu. [Phiếu](../../evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md), chờ review UI/API hosted và task cha vẫn mở.

## Control quay lại — 12/12/2026

Control quay lại trong source/preview của màn kế thừa BackButton/BackLink có ArrowLeftOutlined, nền xanh nhạt, min44px, hover/focus/disabled và chữ wrap theo [shared navigation](../shared/02-layouts-and-navigation.md). Giữ destination/callback/flow/permissions hiện có; không đổi API. [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Dùng một nút mắt cho tất cả số tài khoản và số dư trên màn hình, bao gồm bộ chọn trong biểu mẫu tra cứu lịch sử. Khi che, không hiển thị bốn số cuối. Nếu có nhiều tài khoản, phân biệt bằng số thứ tự. [Phiếu kiểm tra](../../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

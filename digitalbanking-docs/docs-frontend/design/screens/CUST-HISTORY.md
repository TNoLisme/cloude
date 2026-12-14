# CUST-HISTORY — Lịch sử giao dịch

> 26/11/2026: người phụ trách FE duyệt bố cục mock hiện tại cho lát tích hợp M3. Bản customer v1 dùng lại `HistoryView`, GET `/api/v1/transactions`, route `/customer/history`, page 0-based và sort mặc định; chi tiết tại `/customer/history/:reference`. Thiết kế cuối vẫn có thể chỉnh. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M3/2026-11-26-edd5889/run-01.md]]

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-HISTORY |
| Trạng thái UI | Có source UI |
| Route trong code | /customer/transfers |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-04-transaction-history.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/transfers/HistoryPages.tsx dòng 39–252](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/transfers/HistoryPages.tsx#L39-L252)

[Source frontend/src/styles.css dòng 315–385](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L315-L385)

[Source frontend/src/styles.css dòng 525–562](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L525-L562)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

Heading Lịch sử giao dịch → Panel không title → Form.filters → HistoryList gồm ErrorPanel/loading/empty → desktop table hoặc mobile cards → Tải thêm ở panel-bottom.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| HISTORY-STATUS | Select allowClear | status, Tất cả trạng thái, options COMPLETED/AWAITING_OTP/EXPIRED/FAILED | Submit filter |
| HISTORY-FROM | Input datetime-local | Từ · giờ Việt Nam | Chuyển UTC khi submit |
| HISTORY-TO | Input datetime-local | Đến (không bao gồm), phụ thuộc from, validation to > from | Chuyển UTC |
| HISTORY-FILTER | Button primary | Lọc | Cập nhật filters state |
| HISTORY-TABLE | Table | rowKey transferId, pagination=false, scroll.x650, 4 cột | Link counterparty tới detail |
| HISTORY-DIRECTION | Direction icon/text | INCOMING mũi tên xuống nền xanh lá, còn lại lên nền xanh dương, name và masked account | Label Tiền vào/Tiền ra |
| HISTORY-TIME | Table cell | Thời gian · giờ Việt Nam | date formatter |
| HISTORY-AMOUNT | Money + prefix | Căn phải, dấu +/−, incoming xanh lá | Giá trị amount |
| HISTORY-STATUS-CELL | Status | Raw enum từ response | Đọc |
| HISTORY-MOBILE | TransactionCard Link | Bên trái icon/name/direction/time, bên phải amount/status | Toàn card đi detail |
| HISTORY-MORE | Button | Tải thêm, loading theo isFetchingNextPage | Cursor next page |

## 4. Style và kích thước

Bảng theo shared theme, direction flex gap10, icon32×32/radius8, name link13px/600, small11px. Amount nowrap/tabular. Incoming icon nền #EAF7EF và text #237A52, outgoing icon nền #EDF3FC/text primary. Filters và table-region theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]].

## 5. Trạng thái và tương tác

Pending Loading, không row và không lỗi EmptyState Chưa có giao dịch phù hợp. ErrorPanel retry next page nếu lỗi fetchNextPage, còn lại refetch. Rows nối các pages rồi dedupe transferId. Chỉ hiện Tải thêm khi hasNextPage và recent=false. HistoryList recent dùng chung trên CUST-HOME, limit5/COMPLETED và ẩn Tải thêm.

## 6. Responsive

Trên767 dùng desktop Table trong vùng cuộn650. Tối đa767 ẩn desktop, hiện mobile cards. Card padding17px 0/gap10/font11/border-bottom, name12, detail10, amount/status cột phải/gap6, tag10px/margin0. Filter field full-width theo shared CSS.

## 7. Accessibility và nội dung

Label cho filter, link counterparty/mobile card, status text và tiền kèm dấu. Input datetime-local theo browser. Kiểm chứng bàn phím/vùng cuộn, chuỗi dài và thiết bị nhỏ tại FET-08/14.

## 8. Cập nhật khi triển khai

FE-04-01 chuyển page 0-based, /transactions, direction mới và route reference. Cập nhật filter/options/table và tiêu chí hiển thị ở file này khi code đổi.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## 10. Phần UI chưa có code

### Pagination theo page của contract mới

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].


## FE-04-01-MOCK — demo customer ngày 19/11/2026

Theo yêu cầu người phụ trách FE ngày 18/11 và tiếp tục ngày 19/11, đã dựng demo CUSTOMER đọc danh sách `/transactions` và chi tiết `/transactions/{reference}` theo v2 FE/mock: status/account/direction/from-to/min-max/page20, masked counterparty, Money string, loading/empty/error và 403/404. `sort` dùng mặc định server theo chốt trong chat ngày 18/11: “Dùng thứ tự mặc định, chờ BE (đề xuất)”; whitelist sort của endpoint vẫn cần BE xác nhận trước bộ chọn. Không triển khai staff scope, transfer mutation/recovery hoặc kết luận quyền BE từ fixture. UI demo còn sửa sau, không ghi duyệt UI. Kết quả và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].


## FE-FND-03-UI-REFRESH — 05/12/2026

HistoryView native table có col headers/scope, người giao dịch+masked account+reference, time, direction, amount căn phải, status badge chữ. Filter card vẫn đủ trường/UTC/schema/page/URL. Table nằm trong region có tên/tabIndex và cuộn riêng; mobile không bỏ cột. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-CUSTOMER-UI-REFINE — 10/12/2026

Bộ lọc có header gradient xanh dương, FilterOutlined và tiêu đề Bộ lọc giao dịch. Body xanh nhạt, control trắng, nhãn xanh đậm; nút Lọc primary có icon decorative. Responsive giữ cặp label/control desktop, một cột mobile. Bỏ thời gian cập nhật/asOf khỏi panel Giao dịch của tôi. Không đổi thời gian giao dịch, Money/masking/filter UTC/pagination và query adapter. Phạm vi bỏ trường Trạng thái đang chờ người dùng xác nhận (ô lọc hay cả cột kết quả); chưa tự áp dụng vào phần phụ thuộc. [Run-01](../../evidence/FE-CUSTOMER-UI-REFINE/2026-12-10-8e7429e/run-01.md).


Bổ sung cùng lượt10/12: đã bỏ ô Trạng thái trong bộ lọc customer v1, là phần chung của cả hai cách hiểu đã hỏi. Không sửa query/schema/status giao dịch; cột kết quả và detail đang giữ nguyên, chờ người dùng chốt nếu muốn bỏ thêm cột. Preview v2 riêng giữ bộ lọc cũ.


Chốt cuối trong chat10/12/2026: người dùng chọn “Chỉ bỏ ô Trạng thái trong bộ lọc; giữ trạng thái ở kết quả và chi tiết giao dịch”. Đã thực hiện đúng trên customer v1; câu hỏi phạm vi ở ghi chú trước đã đóng.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

## FE-04-01-COMPLETED-HISTORY — 12/12/2026

HistoryView customer (v1 và preview) chỉ lấy giao dịch COMPLETED bằng API status filter trước phân trang. URL status cũ không thể chọn FAILED/PENDING; nút Lọc/Trang trước/Trang sau/Về lịch sử luôn tạo URL status=COMPLETED. Bỏ ô chọn Trạng thái trong preview, giữ cột Trạng thái và detail hiện có. Subtitle nêu “Các giao dịch đã hoàn tất của bạn.”; giao diện lọc còn lại và empty/loading/error không đổi. Chỉ đạo mới thay phần chọn trạng thái của preview trong ghi chú cũ. [Phiếu chạy](../../evidence/FE-04-01-COMPLETED-HISTORY/2026-12-12-f9e549f7/run-01.md). Chưa review/browser/API hosted mới.

## FE-04-01-COLLAPSIBLE-FILTER — 12/12/2026

Header xanh của bộ lọc thêm nút Thu gọn bộ lọc/Mở rộng bộ lọc với chevron lên/xuống. Mặc định mở. Thu gọn giữ header và danh sách kết quả, ẩn vùng nhập/nút Lọc bằng hidden wrapper (vẫn mount để giữ draft). Button có aria-expanded/aria-controls=history-filter-fields, keyboard Enter/Space, focus ring trắng; control ẩn không vào tab order. Trạng thái toggle chỉ trong component; không xóa draft/filter đã áp dụng, không đổi URL/phân trang/query/COMPLETED hoặc gọi API. Mobile<=600px nút chiếm một hàng đầy chiều rộng, header wrap, giữ tương phản. Style scoped HistoryView.module.css; cùng HistoryView cho customer v1/preview, không sửa staff.

Đã kiểm browser1440/768/360 và15 regression tests; chờ review UI. [Phiếu/ảnh](../../evidence/FE-04-01-COLLAPSIBLE-FILTER/2026-12-12-4ddaf17c/run-01.md).

## FE-02-01-SELF-FULL-NUMBERS — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage. Source v1: HomeAccountSummary/V1HomeOverview, AccountInformation/AccountDetail, CustomerProfileView, M5TransferPage (source/own-account selectors) và HistoryView (account filter). Những mô tả masked ở các mốc trước giữ lịch sử; trong phạm vi self đã chốt, UI ưu tiên accountNumber/phone do BE trả. Không thay số tiền/description/destination trong request, không đổi các trường tài khoản masked ở review/receipt/counterparty. Khi phone=null hiển thị Chưa cập nhật; giữ số0 đầu. [Phiếu](../../evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md), chờ review UI/API hosted và task cha vẫn mở.

## FE-04-01-TX-READABILITY — 12/12/2026

TransactionAmount (src/shared/ui) dùng formatter Money chính xác hiện có, CREDIT → +/token success xanh #237a52; DEBIT → −/token error đỏ #b53a3a. INTERNAL/enum không biết giữ trung tính không dấu, vì không được tự chọn góc nhìn khác API. Dấu hỗ trợ phân biệt ngoài màu. Áp các số tiền theo direction response ở history customer list/detail/recent, home v1 và staff list/detail. Số dư, hạn mức, review và receipt không có direction không suy diễn thành dòng tiền đã ghi nhận. Không đổi amount/payload/BE/precision/timezone. Back controls theo shared navigation, chờ review UI; [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Nút mắt cạnh bộ chọn tài khoản chỉ bật tắt số chính chủ. Ban đầu và khi thu gọn bộ lọc, các số này đều bị che. Không thay dữ liệu giao dịch. [Phiếu kiểm tra](../../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

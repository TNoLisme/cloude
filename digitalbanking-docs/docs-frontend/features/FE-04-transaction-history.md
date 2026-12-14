# FE-04 — Lịch sử và chi tiết giao dịch

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-04 |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

## 1. Mục tiêu và phạm vi

Customer xem lịch sử của mình, staff tra soát trong phạm vi quyền. Danh sách và chi tiết là read-only, giao dịch có reference liên kết trạng thái/receipt FE-03.

## 2. Nguồn và phụ thuộc

Yêu cầu tại [[digitalbanking-docs/docs-common/03. SRS.md]], API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

FR-023–024/027–030/039–040, UC-008–009, AC-014–016/023–024. Contract 07 §8.4, [[04-transfer-and-ledger]].

[[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-PAGE-01 — Filter và phân trang]], [[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-DATA-01 — Kiểu dữ liệu và định dạng]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-02 — CSRF và quyền]].

## 3. Màn hình và điều hướng

Trang chủ v1 bổ sung thẻ giao dịch gần đây theo quyết định ngày 29/11/2026. Dùng `listTransactions`, page 0/size 5/status COMPLETED và accountId hiện hành. Đổi chiều bằng dấu hỏi từ DEBIT sang CREDIT, giữ một thẻ duy nhất. Link dòng mở trang chi tiết hiện có, link cuối thẻ mở lịch sử. [Kiểm chứng Home UI](../evidence/FE-02-01-HOME-UI/2026-11-29-c1092cc/run-01.md).

CUST-HISTORY, CUST-TX và STAFF-TX theo route map. Customer scope theo session. Staff filter customer/account chỉ khi được quyền. Row link tới detail reference, route state giữ filter khi quay lại.

### Design UI của màn hình

- [[digitalbanking-docs/docs-frontend/design/screens/CUST-HOME.md]] ghi phần giao dịch gần đây dùng chung.
- [[digitalbanking-docs/docs-frontend/design/screens/CUST-HISTORY.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/CUST-TX.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/STAFF-TX.md]].

Trạng thái đã có code và các vùng chờ cập nhật được ghi trong từng file. Quy tắc cập nhật tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 4. Luồng người dùng

1. Parse và validate filter/page/sort từ URL theo allowlist.
2. Gọi listTransactions cho scope hiện hành, hiển thị page/asOf.
3. Đổi filter reset page, render response mới nhất.
4. Mở getTransaction để xem direction/counterparty/amount/status/time/reference masked.
5. Nếu cần xem trạng thái transfer hiện tại, gọi getTransfer theo FE-03 và quyền hiện hành.

## 5. Trạng thái giao diện

Loading/refetch/empty/filter-empty/error theo FE-UI-03. PENDING có nhãn đang xử lý, COMPLETED/FAILED theo server. 403/404 detail có đường về danh sách. Direction DEBIT/CREDIT/INTERNAL trình bày có nhãn chữ.

## 6. Thành phần và dữ liệu

HistoryFilter, TransactionTable/MobileCard, Pagination, TransactionDetail. Query key chứa scope/filter/page/sort. ID/reference string, amount Money, counterparty masked. Filter áp dụng trong URL chỉ gồm giá trị đã phân loại an toàn.

## 7. Tương tác API

| operationId | Method / path |
|---|---|
| listTransactions | GET /transactions |
| getTransaction | GET /transactions/{reference} |
| getTransfer | GET /transfers/{reference} |

Query supported theo YAML gồm account/customer khi được phép, status/direction, from/to, minAmount/maxAmount, page/size/sort. Direction yêu cầu accountId theo contract.

## 8. Validation và thông báo

From trước to, minAmount không lớn hơn maxAmount, size/sort theo API-PAGE-01. UTC range chuyển từ timezone hiển thị. Không chèn raw filter vào thông báo lỗi. Nếu page vượt total sau refetch, về trang cuối hợp lệ và tải lại có giới hạn.

## 9. Trường hợp đặc biệt

Back/forward/reload giữ filter an toàn. Đổi user hủy response/cache cũ. Date range qua ranh giới ngày kiểm chứng UTC. Staff mất quyền giữa phiên hiển thị 403. Export history chưa có operation trong baseline, yêu cầu phát sinh đi qua change control.

## 10. Tiêu chí nghiệm thu

FET-08 chứng minh danh sách/chi tiết, empty/filter-empty, page/reset, date range, direction, amount precision và read-only theo AC-014–016. FET-03/13 hỗ trợ ownership/cache/masking theo AC-023/024. Mobile và keyboard tại FET-14.

## 11. Liên kết triển khai

FE-04-01 tại [[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]]. Công việc tiếp theo gồm page 0-based, filter UTC và detail/route theo reference. Evidence gắn FET-08.

Ngày 26/11/2026, người phụ trách FE duyệt UI mock lịch sử cho lát M3. Shell customer v1 đã nối GET `/api/v1/transactions` và `/{reference}` qua adapter riêng; không gửi `customerId`/`sort`, giữ server default. Adapter/component, QA HTTP filter/page/empty UTC/403/404 và Chrome browser list/detail/reload đã đạt; review PR và merge giữ riêng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M3/2026-11-26-edd5889/run-01.md]].

## 12. Vấn đề cần chốt

Scope staff/permission theo GAP-07. Trường filter/sort được chốt bởi contract, mọi nhu cầu thêm query cần cập nhật nguồn API. Route là đề xuất FE chờ review.


## FE-04-01-MOCK — demo customer ngày 19/11/2026

Theo yêu cầu người phụ trách FE ngày 18/11 và tiếp tục ngày 19/11, đã dựng demo CUSTOMER đọc danh sách `/transactions` và chi tiết `/transactions/{reference}` theo v2 FE/mock: status/account/direction/from-to/min-max/page20, masked counterparty, Money string, loading/empty/error và 403/404. `sort` dùng mặc định server theo chốt trong chat ngày 18/11: “Dùng thứ tự mặc định, chờ BE (đề xuất)”; whitelist sort của endpoint vẫn cần BE xác nhận trước bộ chọn. Không triển khai staff scope, transfer mutation/recovery hoặc kết luận quyền BE từ fixture. UI demo còn sửa sau, không ghi duyệt UI. Kết quả và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].


### FE-04-01-MOCK dashboard gần đây ngày 19/11/2026

Vùng Giao dịch gần đây trên CUST-HOME đọc GET `/transactions` page0/size5/status=COMPLETED, hiển thị counterparty masked theo response, Money và thời điểm; có link chi tiết và Xem lịch sử. Loading/empty/error/retry độc lập với tài khoản. Đây là demo mock theo FE-04, không thay quyết định về UI cuối hoặc chứng minh server. [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].

### P1 — Staff tra cứu / 03/12/2026

Shell v1 thêm `/staff/transactions`, `/:reference`, `/staff/accounts` và `/:accountId`. Operations/Admin/Auditor theo policy tập trung `canReadStaffTransactions`/`canReadStaffCustomerAccounts`; customer hoặc snapshot trộn role CUSTOMER bị chặn trước request. GET dùng cùng client phiên staff, query key có prefix `staff-v1`, user, roles, filter/ID; signal hủy request và cache xóa qua host hiện hành. Auth allowlist chỉ mở các route mới trong host v1.

Danh sách giao dịch lọc customerId/accountId/status/direction/from/to/minAmount/maxAmount, page 0-based, size 20 và thứ tự mặc định server; direction cần accountId. Mốc thời gian nhập ISO có múi giờ, từ inclusive/đến exclusive. Money so sánh bằng BigInt. ID/reference và filter an toàn giữ trong URL; đổi filter reset page 0, link detail/back giữ filter. Reference nhập trực tiếp gọi getTransaction; chi tiết có số tiền/status/direction/tài khoản che/time/correlation. Không có mutation. Các trường masked lấy từ response. Account detail dùng projection v1 owner.customerId/status, không yêu cầu fullName.

Kiểm chứng và phần còn mở tại [run-01](../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md). Chưa nghiệm thu API/browser thật hoặc duyệt UI.


## FE-FND-03-UI-REFRESH — 05/12/2026

History list chuyển sang native semantic table với time/counterparty+masked account+reference/direction/Money/status, scroll trong region có tên và focus. Filter/page/URL/UTC/query giữ nguyên. Form danh sách không làm lộ PII hoặc thêm endpoint. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].


## Điểm vào từ thông tin tài khoản — 10/12/2026

CUST-ACCOUNT bổ sung form Số tài khoản/Khoảng thời gian/Truy vấn theo ảnh người dùng. Submit mở /customer/history với accountId và from/to UTC (từ inclusive, đến exclusive, UTC+07 như HistoryView), không tự điền mốc ngày hoặc thêm export. Kết quả và chi tiết vẫn dùng màn lịch sử hiện có; không thay endpoint/filter contract. [Phiếu UI](../evidence/FE-02-01-ACCOUNT-UI/2026-12-10-8e7429e/run-01.md).


## FE-CUSTOMER-UI-REFINE — 10/12/2026

Bộ lọc có icon/header xanh dương, nền nhập xanh nhạt/control trắng. Bỏ asOf khỏi panel danh sách; timestamp giao dịch và API/filter UTC giữ nguyên. Phạm vi bỏ trạng thái đang chờ câu trả lời của người dùng, không tự đổi contract. [Phiếu chạy](../evidence/FE-CUSTOMER-UI-REFINE/2026-12-10-8e7429e/run-01.md). Chờ review UI, không đóng task cha/integration.


Bổ sung cùng lượt10/12: đã bỏ ô Trạng thái trong bộ lọc customer v1, là phần chung của cả hai cách hiểu đã hỏi. Không sửa query/schema/status giao dịch; cột kết quả và detail đang giữ nguyên, chờ người dùng chốt nếu muốn bỏ thêm cột. Preview v2 riêng giữ bộ lọc cũ.


Chốt cuối trong chat10/12/2026: người dùng chọn “Chỉ bỏ ô Trạng thái trong bộ lọc; giữ trạng thái ở kết quả và chi tiết giao dịch”. Đã thực hiện đúng trên customer v1; câu hỏi phạm vi ở ghi chú trước đã đóng.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

## FE-04-01-COMPLETED-HISTORY — 12/12/2026

Theo chỉ đạo người dùng trong chat12/12/2026, danh sách lịch sử customer chỉ hiển thị giao dịch thành công COMPLETED. HistoryView v1 và preview dùng chung luôn gửi status=COMPLETED tới listTransactions, kể cả URL cũ có FAILED/PENDING; query key/filter/page dùng cùng trạng thái cố định để server phân trang đúng tập kết quả. Không còn control lựa chọn trạng thái ở preview; giữ nhãn trạng thái kết quả/detail, các bộ lọc account/direction/date/money, quyền/masking và API chi tiết theo reference. Staff lookup và API/schema không đổi. Quyết định FE này thay phần danh sách mọi trạng thái đã mô tả trước; không thay trạng thái money path hoặc sign-off common. [Phiếu chạy](../evidence/FE-04-01-COMPLETED-HISTORY/2026-12-12-f9e549f7/run-01.md).

### FE-04-01-COLLAPSIBLE-FILTER — 12/12/2026

Theo chat người dùng, bộ lọc lịch sử customer có Thu gọn/Mở rộng ở header, mặc định mở. Ẩn chỉ phần nhập/nút Lọc, giữ draft và filter đã áp dụng, URL/query/page và tập COMPLETED. Không reset filter hay refetch chỉ do toggle; kết quả và điều hướng vẫn dùng được, keyboard/screen reader có expanded/controls. Không lưu preference qua reload hoặc đổi API/BE/staff. [Design](../design/screens/CUST-HISTORY.md), [phiếu/checks](../evidence/FE-04-01-COLLAPSIBLE-FILTER/2026-12-12-4ddaf17c/run-01.md).

## Chi tiết dễ đọc và số tiền theo chiều — 12/12/2026

Chốt chat/ảnh12/12 thay lựa chọn giữ status customer detail trước đây: CUST-TX bỏ dòng Trạng thái và Chiều giao dịch, đổi nhãn Tạo lúc thành Thời gian giao dịch (vẫn createdAt server). Số tiền nằm trong vùng tóm tắt với thời gian; metadata dùng dl grid nhãn trên/giá trị dưới, desktop2 cột/mobile1 cột, mã/nội dung dài wrap. Direction vẫn được giữ trong API và dùng cho +xanh CREDIT/−đỏ DEBIT, INTERNAL trung tính, không biến amount thành số âm trong request. History list và staff vẫn giữ trạng thái/chiều chữ hiện có. Back giữ filter/page, thêm icon/nền theo shared BackAction. Chờ review UI/mock; [phiếu](../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Bộ lọc giao dịch của nhân viên dùng “Mã khách hàng” và “Mã tài khoản”. Giữ nguyên truy vấn customerId, accountId và điều kiện lọc theo chiều. [Phiếu kiểm tra](../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Bộ lọc theo tài khoản của chính chủ mặc định che số. Bấm mắt để xem, thu gọn bộ lọc để che lại. Truy vấn chỉ dùng accountId. Dữ liệu bên giao dịch và biên lai vẫn theo bản đã che trên máy chủ. [Phiếu kiểm tra](../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

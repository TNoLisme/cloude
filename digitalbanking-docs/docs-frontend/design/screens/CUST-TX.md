# CUST-TX — Chi tiết giao dịch

> 26/11/2026: UI mock được duyệt cho lát M3, nối customer v1 theo `reference` qua GET `/api/v1/transactions/{reference}`; giữ chi tiết chỉ đọc và masked counterparty. Thiết kế cuối còn có thể chỉnh. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M3/2026-11-26-edd5889/run-01.md]]

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-TX |
| Trạng thái UI | Có source UI |
| Route trong code | /customer/transfers/:transferId |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-04-transaction-history.md]], [[digitalbanking-docs/docs-frontend/features/FE-03-transfers.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/transfers/HistoryPages.tsx dòng 253–348](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/transfers/HistoryPages.tsx#L253-L348)

[Source frontend/src/features/transfers/TransferPage.tsx dòng 43–146](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/transfers/TransferPage.tsx#L43-L146)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

Heading Chi tiết giao dịch → ErrorPanel/Loading → Panel narrow Thông tin giao dịch → receipt-amount → Descriptions → alert/state OTP → action kiểm tra và về lịch sử.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| TX-AMOUNT | .receipt-amount/Money/Status | Amount và status server, căn giữa | Đọc |
| TX-DESCRIPTIONS | Descriptions column1 | Mã giao dịch, lời nhắn hoặc —, thời gian tạo, hoàn tất | Read-only |
| TX-FAILED | Alert error | Giao dịch thất bại, failureCode | Hiện FAILED |
| TX-EXPIRED | Alert warning | Giao dịch đã hết hạn. Tiền chưa được chuyển | Hiện EXPIRED |
| TX-OTP | TransferOtp | CodeField/Countdown/action theo CUST-TRANSFER | Chỉ AWAITING_OTP và ownsSource |
| TX-UNKNOWN | Alert info | Trạng thái mới từ hệ thống, cập nhật để kiểm tra | Enum ngoài danh sách source |
| TX-REFRESH | Button | Kiểm tra trạng thái | query.refetch |
| TX-BACK | Link | Về lịch sử | /customer/transfers |

## 4. Style và kích thước

Panel narrow theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]]. Amount trong receipt-amount không có .receipt cha, vẫn nhận amount30px, dashed separator và margin. Descriptions một cột, action .actions.spaced gap12/margin-top24.

## 5. Trạng thái và tương tác

Pending dùng Loading, lỗi detail có retry. Query accounts xác định ownership nguồn trước hiện OTP, người nhận giữ read-only. OTP onUpdate refetch detail. FAILED/EXPIRED dừng OTP; enum ngoài whitelist hiển thị info alert. Route trong source dùng transferId.

## 6. Responsive

Panel body mobile24×20, receipt amount27px, content descriptions wrap anywhere, actions wrap. Layout customer và bottom nav theo [[digitalbanking-docs/docs-frontend/design/shared/02-layouts-and-navigation.md]].

## 7. Accessibility và nội dung

Labeled descriptions, text trạng thái/error, link về lịch sử. Keyboard/focus khi query đổi cần kiểm chứng theo FET-07/08.

## 8. Cập nhật khi triển khai

FE-04-01/FE-03-02 chuyển reference/DTO và trạng thái theo contract. Route đích CUST-TX ở /customer/history/:reference, màn CUST-RESULT độc lập được tạo file chờ code.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].


## FE-04-01-MOCK — demo customer ngày 19/11/2026

Theo yêu cầu người phụ trách FE ngày 18/11 và tiếp tục ngày 19/11, đã dựng demo CUSTOMER đọc danh sách `/transactions` và chi tiết `/transactions/{reference}` theo v2 FE/mock: status/account/direction/from-to/min-max/page20, masked counterparty, Money string, loading/empty/error và 403/404. `sort` dùng mặc định server theo chốt trong chat ngày 18/11: “Dùng thứ tự mặc định, chờ BE (đề xuất)”; whitelist sort của endpoint vẫn cần BE xác nhận trước bộ chọn. Không triển khai staff scope, transfer mutation/recovery hoặc kết luận quyền BE từ fixture. UI demo còn sửa sau, không ghi duyệt UI. Kết quả và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]].

## FE-FND-03-UIUX — 04/12/2026

Các giá trị màu/radius/spacing chung trong HistoryView.module.css chuyển sang token, không đổi query/filter/page/UTC hoặc quyền. Shell v1 có skip link/menu active và mobile navigation theo shared. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

HistoryView detail giữ fields/query/reference/return-list và Money/server data. Áp shell/card/type/control mới qua BankingAppearance; không thêm download/refund hoặc endpoint. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-MONEY-INTEGER-UI — 10/12/2026

Các giá trị dùng formatter Money chung bỏ ,00 khi phần lẻ bằng0; giữ nguyên phần lẻ thực khác0 theo chốt người dùng trong chat. Không làm tròn/cắt, không đổi dữ liệu/schema/API. Shared design/standards và [phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md) ghi chi tiết.

## Thiết kế hiện hành — FE-04-01-TX-READABILITY, 12/12/2026

Route /customer/history/:reference, source HistoryView.tsx/module.css trên working tree nền31798035. Phần này thay bố cục detail cũ: BackButton Về lịch sử có icon/nền xanh, cách card24px; card tối đa840px, header icon swap và heading20px, vùng amount/time nền nhẹ theo chiều, số tiền26–38px. Bỏ status/dòng chiều theo ảnh/chat người dùng, chỉ thay nhãn createdAt thành Thời gian giao dịch, không dùng completedAt thay nguồn thời gian. Chi tiết dl có mã giao dịch full row monospace, đối tác/tài khoản masked2 cột, nội dung/mục đích full row, viền ngăn và khoảng cách20px. Mobile≤600px1 cột, padding16–20px, wrap mã/nội dung/tiền dài. CREDIT +xanh, DEBIT −đỏ, INTERNAL trung tính. Loading/403/404/retry/readonly và filter/page khi back giữ nguyên. Chưa hosted API/human acceptance; [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

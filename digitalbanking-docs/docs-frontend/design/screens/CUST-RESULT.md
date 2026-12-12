# CUST-RESULT — Kiểm tra kết quả chuyển tiền và đối chiếu

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.1 / 28/11/2026 |
| Trạng thái tài liệu | Đã mô tả lát GAP-09; kiểm chứng tích hợp M5 còn mở |
| Baseline | Khung được FE chốt 09/11/2026; cập nhật GAP-09 theo ủy quyền FE trong chat 28/11/2026, không ghi duyệt UI cuối |
| Screen ID | CUST-RESULT |
| Trạng thái UI | Có GET status/reconciliation; chưa có receipt sau submit M5 |
| Route hiện tại | /customer/transfers/recovery |
| Route receipt đích trước đây | /customer/transfers/:reference là đề xuất, chưa mở |
| Task | FE-03-02 / GAP-09, DEC-INT-023 |
| Source | src/features/transfers/v1/TransferRecoveryView.tsx, transfer-status-api.ts, transfer-recovery.ts |
| Owner | Frontend |

## 1. Nguồn và phạm vi

Common 07 §5.3/5.4 và GET transfer reference/history; FE-03; API-IDEM-01/FE-SEC-03; management/17-gap09-fe-recovery-decision.md. Chỉ GET theo contract BE v1, không thêm lookup-by-key hoặc mutation. Nút gửi tiền vẫn chờ GAP-08.

## 2. Bố cục

Customer dashboard shell/Ant theme hiện có → banner cảnh báo nếu flag còn → Heading “Kiểm tra kết quả chuyển tiền” → Panel tra mã giao dịch, link lịch sử, kết quả masked và vùng xác nhận manual khi cần đối chiếu.

## 3. Thành phần và trạng thái

Input Mã giao dịch có label/autocomplete off, validate Reference YAML. Button Kiểm tra trạng thái gọi GET một lần/click và loading, không tự poll/retry; 429 có Retry-After hợp lệ thì khóa nút tới deadline server, sửa reference không reset cooldown. Descriptions một cột gồm reference/status/amount/source masked/destination masked/thời điểm tạo/correlation, không render raw Problem detail. Nếu GET thành công nhưng gỡ cờ storage lỗi, UI giữ kết quả server và báo riêng lỗi cập nhật cảnh báo.

PENDING ghi “Đang xử lý — tiếp tục đối chiếu”, không cho acknowledge kết thúc. 404 ghi chưa tìm thấy không chứng minh yêu cầu cũ chưa thực hiện; 403/network lỗi giữ flag. Input đổi abort/bỏ response cũ, xóa kết quả/checkbox.

Khi sau reload không còn binding attempt, terminal GET bất kỳ không tự xóa flag. Checkbox “Tôi đã xác định được kết quả…” và nút Kết thúc đối chiếu là khai báo manual sau history/tra soát, không BE proof hoặc lệnh tài chính. Không thấy lịch sử chưa chứng minh thất bại; không auto resend.

## 4. Guard và dữ liệu

Flag localStorage db.transfer-review-required.v1 = 1 không chứa user/reference/key/payload/PII; không TTL và không bị xóa khi logout. Reference chỉ memory, detach khi phiên đổi. Web Locks serialize admission/ack cùng origin; storage/lock không dùng được thì không chạy callback gửi ở GAP-08. Clear marker không là bằng chứng tài chính.

GET terminal chỉ tự clear cho reference đã được live attempt bind từ response tin cậy; sau reload mất binding, không suy ra dựa amount/time/history.

## 5. Style / responsive / accessibility

Tái sử dụng Heading/Panel và Ant tokens, không thêm palette/ảnh/icon mới. Input full width, descriptions 1 cột; label gắn input, checkbox có text, button disabled/loading, trạng thái có chữ và warning. Browser responsive/focus chưa kiểm trong run này, không ghi audit screenshot giả.

## 6. Evidence và giới hạn

[[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-03.md]]. UI/component/guard checks ghi kết quả thực tế theo run. E2E mutation timeout→reload→recovery và FET-07 vẫn chờ GAP-08 nối guard và API/browser, không đóng M5.
# Trạng thái v1 mới nhất — M5 ngày 28/11/2026

M5TransferPage hiển thị receipt 201 COMPLETED, 422 FAILED có reference; correlation request hiện tại và body gốc tách nhãn. Kết quả terminal invalidate tài khoản/hạn mức, lỗi refresh không đổi trạng thái tiền. 202/PENDING/network/5xx là chưa xác định; GET thủ công theo reference. Cờ GAP-09 đã nối mutation; reload/rời trang giữ cảnh báo, không giữ key/body/reference/OTP. Manual reconciliation là khai báo user. Tài liệu management/18, run-04 ghi giới hạn API/component/browser và gate merge thực tế. Thiết kế cuối vẫn mở.

### P1 — Biên nhận chuyển tiền / 03/12/2026

Biên nhận terminal v1 tại `/customer/transfers/new` dùng `TransferReceipt`: mã giao dịch, trạng thái tiếng Việt, số tiền chính xác kèm VND, tài khoản nguồn/nhận từ `accountNumberMasked`, thời điểm tạo từ `createdAt` server (formatter chung Asia/Ho_Chi_Minh). Không lấy thời gian máy hoặc dữ liệu nhập form để dựng biên nhận. Không đưa correlation thô trở lại UI theo yêu cầu điều chỉnh form 30/11.

201/replay và terminal GET có receipt được hiển thị trực tiếp. 422 FAILED chỉ có reference thì đọc `getTransfer` một lần bằng query theo user/reference; không retry tự động, refetch focus/reconnect hoặc POST lại. Request có AbortSignal, cache receipt được thu hồi khi không còn consumer và dùng cơ chế xóa cache theo phiên hiện hữu. Chỉ hiển thị chi tiết nếu reference/status khớp kết quả terminal; đọc lỗi hoặc kết quả mâu thuẫn giữ trạng thái đã xác nhận và báo chưa tải được chi tiết, dẫn người dùng qua link Lịch sử/Đối chiếu hiện hữu. PENDING/unknown/rejected không mở receipt terminal.

FET-04/AC-014/AC-023: kiểm các field server, Money tối đa, masking, success/replay, FAILED đọc GET, 404/429/500, status không khớp và abort khi rời màn. Đây là kiểm thử FE/MSW, chưa thay evidence browser/API thật hoặc nghiệm thu task cha. [Phiếu chạy](../../evidence/FE-03-02-RECEIPT/2026-12-03-c1092cc/run-01.md).

## FE-FND-03-UIUX — 04/12/2026

Khi terminal receipt được gắn trong transfer, focus heading kết quả; unknown focus vùng đối chiếu. Panel h2 tabIndex=-1, theme tokens theo shared. Reference/status/amount/time từ server và quy tắc tra cứu/retry giữ nguyên. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

TransferReceipt có icon terminal theo status và Money lớn nếu server receipt khớp reference/status; các fields nguồn/đích masked/time từ server như cũ. FAILED chỉ reference vẫn GET một lần qua query như trước. Unknown của M5 có icon cảnh báo/thông tin khác thành công, giữ retry/check guards; không dựng tên người nhận/nội dung không có trong DTO. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.

## FE-03-02-RECEIPT-UI — 12/12/2026

Theo chat người dùng12/12: màn thành công bỏ dòng Trạng thái, đổi nhãn completedAt thành “Thời gian hoàn thành giao dịch” (thiếu completedAt vẫn ghi Thời điểm tạo), đổi nút về form thành “Thực hiện giao dịch khác” với icon quay lại và box riêng. Review và receipt dùng TransferSummary.module.css: số tiền lớn trên nền nhẹ, nhãn trên/giá trị đậm bên dưới, phân cách từng trường, xuống dòng cho dữ liệu dài và mobile. Receipt chỉ dùng field server/reference/status khớp; số tài khoản vẫn masked, không dựng dữ liệu từ form. Review giữ recipient đã xác minh, nội dung và mục đích; nút xác nhận/sửa, OTP/retry/guard giữ nguyên. Chờ review UI, không thay nghiệm thu task cha/API thật. [Phiếu chạy](../../evidence/FE-03-02-RECEIPT-UI/2026-12-12-f9e549f7/run-01.md).

# CUST-RESULT — Kiểm tra kết quả chuyển tiền và đối chiếu

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.1 / 28/11/2026 |
| Trạng thái tài liệu | Đã mô tả lát GAP-09; kiểm chứng tích hợp M5 còn mở |
| Baseline | Khung được FE chốt 09/11/2026; cập nhật GAP-09 theo ủy quyền FE trong chat 28/11/2026, không ghi duyệt UI cuối |
| Screen ID | CUST-RESULT |
| Trạng thái UI | Có GET status/reconciliation và biên nhận sau submit v1 |
| Route hiện tại | /customer/transfers/recovery và /customer/transfers/new |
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

## VP-06 · Biên nhận cùng chủ và khác chủ

Biên nhận ở `/customer/transfers/new` hiển thị mã giao dịch, trạng thái, số tiền, tài khoản nguồn/nhận đã che và thời điểm từ kết quả server. Dùng `completedAt` với COMPLETED hoặc `failedAt` với FAILED khi có projection giao dịch. Nếu timestamp terminal vắng, hiện `createdAt` với nhãn **Thời điểm tạo**. Giờ hiển thị theo Asia/Ho_Chi_Minh và phần tử `time` giữ ISO gốc. Problem 422 terminal hiển thị mã giao dịch và lý do được BE xác nhận. Correlation request và body gốc vẫn có nhãn riêng.

## VP-09 · Restart JVM thật ngày04/12/2026

FET-07/E2E-TRF-04C được kiểm qua Chrome/API thật: proxy nhận201 đã commit rồi kill JVM trước khi trảresponse, khởi động JVM mới và replay exact201 cùng intent. Browser hiển thị Unknown; reload không POST và mất reference trong memory. GET thủ công trảCOMPLETED, cờ GAP-09 vẫn giữ do không còn binding live attempt. Chrome10/10 và snapshot PostgreSQL đạt; không đổi mãFE hoặc chốt UI/M5 tổng. [Phiếu VP-09](../../../integration-e2e-audit/evidence/VP-09/2026-12-04-191046-3aa2157/run.md). Chờ review tích hợp.

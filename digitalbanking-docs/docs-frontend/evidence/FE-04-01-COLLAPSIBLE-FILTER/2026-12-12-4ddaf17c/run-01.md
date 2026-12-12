# Phiếu FE-04-01-COLLAPSIBLE-FILTER / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | FE-04-01 / COLLAPSIBLE-FILTER |
| FE SHA / working tree | 4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412; dirty có sẵn login nhanh/OTP transfer/docs/release receipts, cache/backend-bin untracked |
| BE / contract | Không sửa BE; OpenAPI v1 1.9.0, listTransactions |
| Nguồn đã đọc | FE README/tracker FE-04-01/GAP-09, roadmap/lifecycle/template; FE-04, CUST-HISTORY, UI/API standards; common07/SRS, security/Modules contract và YAML listTransactions |
| Phạm vi được phép | Chat12/12/2026: “tôi muốn ở lịch sử giao dịch có thể thu nhỏ bộ lọc nếu người dùng không muốn dùng bộ lọc giao dịch” |
| Mức chứng minh | UI/mock; chưa API hosted |

## 2. Kiểm tra sẵn sàng

Thêm disclosure UI, không đổi contract/nghiệp vụ: giữ mặc định mở như hiện tại; thu gọn chỉ ẩn phần nhập và nút Lọc, vẫn hiện header/nút mở rộng. Giữ draft và filter đã áp dụng/URL/query/COMPLETED/phân trang. Trạng thái mở/đóng chỉ trong component, không lưu storage hoặc tạo filter API mới. Không có GAP/module dependency mới.

## 3. Thay đổi và kịch bản

HistoryView v1/preview dùng chung: nút Thu gọn bộ lọc/Mở rộng bộ lọc có chevron, aria-expanded/aria-controls; phần ẩn không vào tab order, nội dung vẫn mount để giữ draft. Header responsive mobile.

## 4. Đối chiếu hoàn thành

Chưa chạy; sẽ ghi checks static/build và browser1440/768/360 cho keyboard toggle, giữ draft/filter, không gọi API chỉ vì toggle, kết quả còn hiển thị, không overflow.

## 5. Tài liệu và review

Đồng bộ CUST-HISTORY/FE-04/tracker/DECISIONS. Chưa người dùng duyệt UI kết quả hoặc API hosted/FE-TEST-03; không commit/push bản chỉnh này.

## 6. Kết quả lần chạy

Đang thực hiện. update_running_summary không có trong danh sách tool hiện tại.

## Kiểm tra thực tế và kết quả cuối

- `pnpm exec prettier --write src/features/history/v2/HistoryView.tsx src/features/history/v2/HistoryView.module.css`: exit0.
- `pnpm lint`, `pnpm typecheck`, `pnpm api:check`, `pnpm format:check`, `pnpm build`: exit0;3566modules/build10.22s, giữ warning Zod annotation/chunk>500kB.
- `pnpm exec vitest run src/mocks/CustomerPreview.test.tsx src/features/history/v1/history-read-api.test.ts --maxWorkers=1`: exit0,2files/15tests pass,28.88s tổng, timeout20s mặc định. Không chạy lại full suite cho thay đổi UI nhỏ này.
- `node .tmp/history-collapse-browser.cjs`: exit0, Chrome headless/Vite mock5199 ở1440/768/360. Keyboard Enter/Space mở/đóng, aria-expanded true/false, Tab bỏ qua input ẩn; danh sách vẫn visible, draft2500 giữ sau thu gọn/mở lại, URL/filter1000.00 không đổi trước apply, apply chuyển2500.00; request luôn COMPLETED kể cả URL gốcFAILED. Đếm request chứng minh toggle không thêm GET; không overflow/pageerror. Script/ảnh expanded/collapsed/browser-result.json lưu trong thư mục này. Không thêm handler/mock nghiệp vụ; dùng UIUXPreview/MSW có sẵn.
- Đã xem ảnh mobile collapsed360: header+nút mở rộng rõ, kết quả ở ngay dưới; trạng thái filter applied vẫn giữ như dự kiến. Chưa API hosted/permission/security/ledger kiểm mới, không suy ra FE-TEST-03.
- Lệnh rg dùng glob *.css ban đầu bị PowerShell path syntax lỗi; đã đọc file cụ thể, không ảnh hưởng code. update_running_summary không khả dụng trong tool list.

Chờ review UI. Working tree vẫn dirty với các thay đổi trước và bản chỉnh này; chưa commit/push/merge, không thay contract/module giao tiếp hoặc đóng task cha/GAP. Đã đồng bộ design/feature/DECISIONS/tracker.

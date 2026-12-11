# Phiếu chạy task FE-STAFF-UI-PREVIEW / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026 Asia/Bangkok / Codex |
| Task cha / con | Xem UI hiện có; liên quan FE-02/04/05/06/07/08; không đổi trạng thái task cha |
| FE SHA / working tree | 8e7429ebcb6baff0809710440c1277e829dce054; dirty sẵn, gồm source/docs và untracked evidence/.tmp/.pnpm-store/backend bin |
| BE SHA / môi trường | Không áp dụng — mock local |
| Contract | OpenAPI v1 1.9.0; preview độc lập v2 dùng fixture hiện có |
| Mức chứng minh | Browser hiển thị UI/mock, không kiểm nghiệp vụ |
| Nguồn đã đọc | README frontend/docs-frontend; tracker; roadmap; lifecycle; task-run-template; local-development; management/23; STAFF-TX; FE-06; standards/04; common design/05; OpenAPI version/routes; main.tsx và preview hosts |
| Phạm vi được phép | Chat người dùng 10/12/2026: “mở các màn hình của nhân viên để tôi xem” |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Preview sẵn có | Không cần quyết định nghiệp vụ mới; không thêm handler | Yêu cầu mở màn hình, chat 10/12/2026 | Có, chỉ xem |
| Advisory staff | advisoryPreview=v1 là màn chuyển tiền customer, không phải staff | Không có quyết định mở rộng mock | Đã đóng tab mở nhầm; không bổ sung handler |

## 3. Thay đổi và kịch bản

Không sửa source/config/fixture. Chạy `node node_modules/vite/bin/vite.js --mode mock --host 127.0.0.1 --port 5191 --strictPort` trong digitalbanking-frontend; Vite 7.3.8 báo ready, Node v22.14.0. Giữ tiến trình phục vụ xem UI.

Đã mở và giữ tám tab trong trình duyệt của chat tại origin http://127.0.0.1:5191:

- `/staff/customers/2001?staffPreview=v2`
- `/staff/transactions?uiuxPreview=v1&uiuxRole=staff`
- `/staff/accounts?uiuxPreview=v1&uiuxRole=staff`
- `/staff/approvals?approvalPreview=v2`
- `/staff/maker-checker?makerCheckerPreview=v1`
- `/staff/roles?rolePreview=v2`
- `/staff/risk?fraudPreview=v2`
- `/staff/audit?auditPreview=v2`

## 4. Đối chiếu hoàn thành

| Đầu ra | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| Mở màn nhân viên | UI hiện có hiển thị để xem | Browser AX hiển thị hồ sơ #2001 và accounts; danh sách giao dịch fixture; form tra Account ID; approval #8001/#8002; maker–checker; form roles; fraud #9001/#9002; audit #8001/#8002 | Pass phạm vi mở UI | CUA trong chat hiện tại |
| Nghiệp vụ/API thật | Ngoài phạm vi | Không submit mutation, không kiểm API thật | Chưa chạy | Không có screenshot hay phê duyệt mới |

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Feature/standards/design/guide | Không thay đổi hành vi, giữ tài liệu hiện có |
| Tracker/GAP | Không đóng task/GAP; chỉ ghi lượt mở preview |
| Review UI | Chờ người dùng xem; chưa duyệt |
| Integration/PR/merge | Không thực hiện |

## 6. Kết quả lần chạy

Đã mở tám màn có preview sẵn, dữ liệu tổng hợp. Các preview v2 độc lập có thể mang chú thích contract lịch sử; không đại diện mức tích hợp v1 hiện tại. Không chạy regression vì không sửa code. Không commit/push/merge hoặc nghiệm thu task cha.

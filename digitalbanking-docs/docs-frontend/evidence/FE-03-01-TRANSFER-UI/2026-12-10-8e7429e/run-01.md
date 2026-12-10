# Phiếu chạy FE-03-01-TRANSFER-UI / bỏ liên kết cuối form

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-03-01 / FE-03-01-TRANSFER-UI |
| FE SHA / working tree | Nền8e7429ebcb6baff0809710440c1277e829dce054; dirty từ các lượt Account/Profile/CCCD/History/Limits UI và local-sync, cache/tmp/backend/bin có sẵn. Giữ toàn bộ thay đổi đầu vào; chưa commit. |
| BE / môi trường | Không sửa BE / synthetic MSW |
| Contract | OpenAPI v1 1.9.0, createTransfer/getTransfer/listTransactions không đổi |
| Mức chứng minh | Đọc source; checks cập nhật cuối lần chạy |
| Nguồn | FE README/tracker FE03-01/02, GAP08/09, roadmap/lifecycle/template, FE03/CUST-TRANSFER, standards UI/testing, SRS FR023/UC008/AC014, common07, OpenAPI |
| Phạm vi | Chỉ bỏ hai link thường trực cuối M5TransferPage |

## 2. Kiểm tra sẵn sàng

Chat người dùng10/12: “bỏ phần đối chiếu tra soát và lịch sử giao dịch trong phần chuyển tiền”. Source có đúng cặp link “Đối chiếu kết quả / tra soát” và “Lịch sử giao dịch” cuối form. Có thể sửa UI này; không xóa chức năng lịch sử/recovery hoặc guard/notice xử lý giao dịch chưa rõ kết quả (GAP08/09).

## 3. Thay đổi và kịch bản

Xóa đoạn p chứa hai link và import Link không còn sử dụng trong M5TransferPage.tsx. Route, menu lịch sử, thông báo recovery có điều kiện, unknown/check/retry/receipt và mọi API giữ nguyên. Preview /customer/transfers/new?uiuxPreview=v1 bằng dev/mock5198.

## 4. Đối chiếu hoàn thành

Ngày10/12/2026, Node22.14.0/pnpm10.34.9, cwd digitalbanking-frontend; source chưa commit.

| Command / kiểm tra | Kết quả |
|---|---|
| pnpm lint | PASS |
| pnpm typecheck | PASS |
| pnpm api:check | PASS v1/v2 không đổi generated contract |
| pnpm format:check | PASS |
| pnpm build | PASS17.81s; warning Zod PURE annotation và chunk>500kB hiện có |
| pnpm test --maxWorkers=1 --testTimeout=60000 src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/transfers/v1/TransferRecoveryView.test.tsx | PASS13/13,2files,86.36s, bắt đầu11:49:11. [Log](tests.log). |
| node .tmp/transfer-links-browser.cjs | PASS Chrome headless MSW1440: form người nhận hiển thị, main không còn hai link, menu lịch sử vẫn có. [Result](browser-result.json), [ảnh đã xem](transfer-1440.png). |
| git diff --check | PASS; warning LF→CRLF trong docs |

Thay đổi điều hướng UI nhỏ, kiểm component dashboard/transfer hiện có và Chrome MSW; không viết thêm test chỉ lặp lại markup. Full regression436pass/2skip đã có ở lượt UI trước, không gán kết quả đó cho revision này và không chạy lại toàn bộ vì thay đổi chỉ xóa2link/import. Không kiểm API thật/BE invariant trong lượt UI này.

## 5. Tài liệu và review

Cập nhật CUST-TRANSFER, FE03, DECISIONS và tracker. Chưa người dùng duyệt kết quả, chưa PR/merge hoặc kiểm API thật.

## 6. Kết quả lần chạy

Chờ review UI/mock. Hai liên kết đã bỏ và checks đạt trong phạm vi trên. Tài liệu/evidence/tracker đồng bộ, giữ các thay đổi có sẵn. Không đóng task cha/push/merge.

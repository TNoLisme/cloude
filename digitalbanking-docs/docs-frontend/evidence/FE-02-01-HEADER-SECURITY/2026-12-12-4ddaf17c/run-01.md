# Phiếu FE-02-01-HEADER-SECURITY / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | FE-02-01 / HEADER-SECURITY |
| FE SHA / working tree | 4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412; dirty có sẵn quick-login/transfer OTP/history filter/docs/release receipts; cache/backend-bin untracked |
| BE / contract | Không sửa BE; OpenAPI v1 1.9.0, security routes/capability hiện hành |
| Nguồn đã đọc | FE README/tracker/roadmap/lifecycle/template; FE-01/02, shared layouts/navigation, UI/architecture standards; common07/security/Modules contract và YAML auth devices/capabilities |
| Phạm vi được phép | Chat12/12/2026 cùng ảnh header: “không cần hiển thị bảo mật trên thanh này vì trên menu đã có rồi tránh việc lặp lại” |
| Mức chứng minh | Đọc source; kiểm UI/browser mock sau sửa |

## 2. Kiểm tra sẵn sàng

Bỏ riêng nút Bảo mật cạnh lời chào/Đăng xuất trong customer header. Giữ link menu có điều kiện securitySettings và route /security/devices; không đổi quyền/capability/BE. Không có GAP/module dependency mới.

## 3. Thay đổi và kịch bản

V1CustomerDashboard topActions chỉ giữ Đăng xuất. Không đổi menu desktop/mobile hoặc security workspace/staff.

## 4. Đối chiếu hoàn thành

Chưa chạy: kiểm static/format/type/build và browser mock1440/768/360, xác nhận header không có Bảo mật nhưng menu vẫn mở được workspace, logout còn tồn tại.

## 5. Tài liệu và review

Đồng bộ FE-02/shared layouts/tracker/DECISIONS. Chưa duyệt UI kết quả hoặc nghiệm thu API thật/task cha; chưa commit/push.

## 6. Kết quả lần chạy

Đang thực hiện. update_running_summary không có trong tool list. Truy vấn source ban đầu nhầm SecurityWorkspaceShell ở features/auth/v1; file thực ở shared/ui, không ảnh hưởng thay đổi.

## Kiểm tra thực tế và kết quả cuối

- Chỉ xóa block button Bảo mật trong topActions V1CustomerDashboard; go vẫn dùng cho điều hướng khác, securitySettings/link menu giữ nguyên. Không cần CSS/guide/module contract mới vì đường vào còn như trước.
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`: exit0; build có warning Zod annotation/chunk>500kB hiện có. Không thêm/chạy unit test mới cho việc bỏ nút UI nhỏ, không đổi schema nên không chạy lại api:check lượt này.
- `node .tmp/header-security-browser.cjs`: exit0; Chrome headless MSW ở1440/768/360: header không có button Bảo mật, Đăng xuất vẫn visible; desktop/mobile menu Bảo mật click mở /security/devices và heading Bảo mật; không overflow/pageerror. Đã xem ảnh header.png; script/ảnh/browser-result.json lưu cùng phiếu.
- Mức chứng minh browser mock, không kiểm API hosted/security invariant hoặc đăng xuất thực trong lượt này. `git diff --check`: exit0, chỉ warning LF/CRLF.

Chờ review UI. Chưa commit/push/merge hoặc đóng FE-02-01/FE-01-02/GAP. Giữ các thay đổi chưa commit từ các lượt trước; không đưa cache/build output vào Git. update_running_summary không có trong danh sách tools phiên này.

# Phiếu FE-REL-NEW-CODE-MAIN / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | Xuất bản code mới lên main; FE-01-01, FE-03-02, FE-04-01 |
| FE SHA / working tree | f9e549f7d5a82c0afb23f8a18129bc32873c7333; dirty với FE/docs/evidence có sẵn, cache .pnpm-store, .tmp và backend/bin không đưa vào commit |
| BE / contract | Không sửa BE/API; OpenAPI v1 1.9.0 |
| Mức chứng minh | Đọc source và evidence cũ; kiểm tra mới ghi bên dưới, không suy ra nghiệm thu API thật |
| Nguồn đã đọc | AGENTS.md; FE README, tracker, roadmap, lifecycle, template; FE-01/03/04, AUTH-LOGIN/CUST-HISTORY/CUST-RESULT/CUST-TRANSFER; API/testing standards; common 07, security, Modules contract và YAML v1; phiếu sửa login/history/receipt |
| Phạm vi được phép | Chat người dùng 12/12/2026: “push code mới lên nhánh main giúp tôi” |

## 2. Kiểm tra sẵn sàng

Yêu cầu hiện tại cho phép commit/push và đưa các sửa FE mới lên main sau checks. Không thay xác nhận chuyên môn BE/BA/Security hoặc nghiệm thu FE-TEST-03. Profile phone vẫn chờ contract và không có implementation để xuất bản. Main remote 16884b60 có tài liệu/stress-test riêng, phải giữ các thay đổi đó khi ghép; không force push.

## 3. Thay đổi và kịch bản

Xuất bản thay đổi login messages, customer history chỉ COMPLETED, transfer review/receipt và tài liệu/evidence liên quan đã có trong workspace. Giữ lịch sử main và loại cache/build output. Không đổi endpoint, payload, permission hoặc module contract. Main kích hoạt CI/CD hiện có; phạm vi EC2 do quản trị viên triển khai theo quyết định ngày 10/12 tiếp tục giữ.

## 4. Đối chiếu hoàn thành

Checks và receipt thực tế sẽ bổ sung sau khi chạy. Evidence trước đó có timeout default; không ghi gate xanh dựa trên rerun tăng timeout.

## 5. Tài liệu và review

Design/feature đã được đồng bộ trong các task nguồn. Lượt xuất bản cập nhật DECISIONS/tracker/phiếu này; không đóng task cha hoặc ghi UI được duyệt từ chỉ đạo push. PR/check/revision sẽ ghi thực tế.

## 6. Kết quả lần chạy

Đang kiểm tra. `git fetch origin` ban đầu bị sandbox chặn ghi FETCH_HEAD; chạy với quyền mở rộng thành công. `gh` không có trong PATH; dùng GitHub connector cho PR/checks.

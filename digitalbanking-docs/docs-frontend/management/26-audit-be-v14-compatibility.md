# Đồng bộ FE Banking Essential với BE audit v1.4.0

| Thuộc tính | Giá trị |
|---|---|
| Task | FE-REL-V1-AUDIT-14, thuộc FE-REL-V1-M7 |
| FE nền | `frontend@a463b717` |
| BE đối chiếu | `audit-E2E@b6f220f2`. Phần ứng dụng và OpenAPI giống `18f7d8fc` dùng để build QA |
| Contract | OpenAPI 1.4.0, HTTP `/api/v1`, cookie `DB_SESSION` |
| Bằng chứng | [Đối chiếu ban đầu](../evidence/FE-REL-V1-M7/2026-12-06-a463b71/run-02.md), [kết quả triển khai](../evidence/FE-REL-V1-M7/2026-12-06-a463b71/run-03.md) |

## Thay đổi trên FE

| Khu vực | Đã triển khai | Hành vi cần kiểm |
|---|---|---|
| Auth v1 và bảo mật | Đăng nhập mật khẩu vẫn đi qua OTP. Thay giao diện passcode ứng dụng bằng thiết bị tin cậy WebAuthn. Nút đăng nhập nhanh phụ thuộc capability BE, hỗ trợ browser và UUID hint của thiết bị. `/security/passcode` chuyển hướng tới `/security/devices`. Lifecycle phiên giữ điều phối liên tab. | OTP, reload, logout, đăng ký WebAuthn, login có assertion và thu hồi. Kết quả cũ bị bỏ khi đổi phiên. |
| Transfer và maker–checker | Step-up chỉ gửi OTP theo BE audit. Giữ cùng payload và idempotency key khi tiếp tục. Bổ sung test biên cửa sổ retry và số lần retry sau OTP. | `428` → verify → submit cùng intent, trạng thái kết quả và đối chiếu khi mất phản hồi. |
| Approval list/detail v1 | Nhận thêm `ACCOUNT_STATUS_CHANGE`, `RETENTION_HOLD` và `DATA_SCOPE`. Yêu cầu loại mới đọc metadata. Form tạo/duyệt hiện có tiếp tục hỗ trợ Limit/Role. Preview v2 giữ parser riêng. | Trang có nhiều loại vẫn hiển thị. Loại mới không được đưa qua controller ghi Limit/Role. |
| Staff directory và Auditor | Chọn target đổi role từ `GET /admin/users` phân trang cursor, bỏ ô nhập ID QA. Mở đọc customer masked theo exact ID cho Auditor. BE vẫn kiểm phạm vi và quyền từng request. | Directory không hiện actor hiện tại hay customer. Khi BE từ chối, phải khóa lựa chọn. Auditor đọc masked và giữ đường dẫn audit. |
| Customer và hạn mức | Hồ sơ self có panel CCCD, UI xóa giá trị nhập khỏi form khi gửi và chỉ hiển thị masked trả từ BE. `AUTH_REAUTH_REQUIRED` hướng dẫn đăng nhập lại bằng mật khẩu + OTP. Màn hạn mức xử lý `404 ACCOUNT_NOT_FOUND` của tài khoản đã chọn và cho quay về hạn mức chung. | Đọc/lưu CCCD tổng hợp, phản hồi masked, chọn lại phạm vi hạn mức. |
| Build và triển khai | Đồng bộ YAML v1 và generated types. Chuẩn bị đọc nonce từ HTML cho Ant Design khi ingress cấp nonce, Zod dùng chế độ không JIT. | API codegen drift, build production, proxy cùng origin, browser. |

## Phạm vi kiểm chứng

Xem kết quả từng gate và từng luồng trong [run-03](../evidence/FE-REL-V1-M7/2026-12-06-a463b71/run-03.md). Browser QA dùng BE build từ source audit, PostgreSQL riêng và mailbox SMS tổng hợp. Fixture MSW ở preview P2 dùng cùng hình dạng staff directory.

Form cho account lifecycle, backfill/activation, legal hold và archive nằm ngoài các luồng tương thích đã chuyển. Approval loại mới hiện hỗ trợ đọc metadata. Review BE/Security, QA cloud và các cổng release ở FE-TEST-03 tiếp tục theo tracker.

## Chạy phát triển

Chạy `pnpm dev:api` với `VITE_API_BASE_URL=/api/v1`, `VITE_ENABLE_MOCKS=false` và `API_PROXY_TARGET` trỏ tới BE QA đã ghim revision. WebAuthn cần capability bật và origin/RP được cấu hình cùng host FE. QA chạy localhost, môi trường công bố dùng HTTPS. [Local guide](../guides/01-local-development.md)

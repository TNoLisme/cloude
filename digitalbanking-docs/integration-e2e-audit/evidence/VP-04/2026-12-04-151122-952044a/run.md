# VP-04 · Giữ xác minh OTP khi gửi lại bị giới hạn

**Sửa FE và kiểm chứng kỹ thuật đạt cho flow đăng nhập.** Trên Chrome, cả 429 gửi lại quá sớm và 429 khi hết quota gửi lại vẫn cho xác minh mã còn hiệu lực. Ca CUSTOMER và ADMIN vào đúng workspace qua BE thật. Chờ review tích hợp.

## Bản chạy và căn cứ

| Hạng mục | Giá trị |
|---|---|
| Yêu cầu | Ngày 04/12/2026 qua chat “Chạy tiếp” sau VP-03. Thực hiện [VP-04](<../../../vu phuong/tasks/VP-04.md>), luồng password → OTP thiết bị mới, thao tác resend và verify. |
| Bản chạy | Baseline `audit-E2E@952044a12c830af105427da24a48340b36e184bf`. Source FE/BE sạch lúc bắt đầu, working tree có runner và tài liệu/evidence VP-03. FE sau sửa chạy từ working tree, BE dùng JAR VP-03 dựng từ HEAD. JAR SHA-256, SHA của diff FE và hash OpenAPI được ghi trong metadata. [BE và correlation](backend-correlation.json) |
| Môi trường | Chrome 152.0.7977.82, Playwright 1.62.1, 1440×900, Node 24.18.0 cho browser runner. FE API mode ở `127.0.0.1:5189`, BE QA **18190**, PostgreSQL **15534**, SMS **18191**, stack riêng `banking-qa-vp03-1018c32e` qua helper VP-03. MSW tắt. [Chạy QA](<../../../vu phuong/qa/vp03/README.md>) |
| Yêu cầu nguồn | BRL-004, UC-003, FR-004/042, AC-003, FET-02. OpenAPI v1.2.0, API-AUTH-04/08, `verifyOtp` và `resendChallenge` là hai thao tác riêng. Retry theo header máy chủ, verify terminal và chính sách TTL/attempts từ BE. [BRD](<../../../../docs-common/02. BRD.md>) · [SRS](<../../../../docs-common/03. SRS.md>) · [API Contracts](<../../../../docs-common/07. API contracts.md>) · [OpenAPI](../../../../openapi/digital-banking-v1.yaml) · [Security](<../../../../docs-common/design/04. security.md>) · [Modules contract](<../../../../docs-common/design/05. Modules contract.md>) · [FE-01](../../../../docs-frontend/features/FE-01-auth-and-session.md) |

## Nguyên nhân và thay đổi

Cả API v1 và preview v2 dùng `V2ChallengeForm`. Trước sửa, `run` gán một deadline `retryAt` dùng chung cho cả hai thao tác. Sau 429 từ resend, ô OTP và nút verify cũng bị khóa. Đã tách deadline theo thao tác. Busy vẫn khóa thao tác trùng. Lỗi terminal và hết TTL vẫn chặn cả hai. Verify nhận 429 hiển thị thời gian chờ của verify. Mọi thao tác sau cooldown cần người dùng bấm lại. VP-04 xử lý login OTP. Transfer step-up có controller và đợt kiểm riêng theo VP-07. [Form và trạng thái](../../../../docs-frontend/design/screens/AUTH-CHALLENGE.md)

## Kiểm chứng

| Ca | Kết quả | Bằng chứng |
|---|---|---|
| Tái hiện trước sửa | **Tái hiện lỗi FE** | CUSTOMER bấm resend ngay, BE trả 429 `RATE_LIMITED`, `Retry-After: 60`. Chrome khóa cả ô OTP và nút xác minh. Client HTTP độc lập gửi mã hiện tại cùng challenge vào BE nhận 200. Lần resend thứ tư đã tái hiện trên Chrome API mode ở nhóm 01, với `Retry-After: 300` và verify trực tiếp 200. So Git xác nhận source Auth UI/controller giống nhau giữa baseline nhóm 01 và HEAD trước VP-04. [Ảnh trước sửa](browser/before-cooldown.png) · [API trước sửa](before.json) · [Nhóm 01](../../group-01/2026-11-29-2227-c1092cc/run.md) |
| Sau sửa, 429 gửi lại sớm | **Pass** | 429 với Retry-After 60 khóa resend. Ô OTP và verify vẫn bật. Hai click liên tiếp phát đúng một POST verify, trả 200 và Chrome vào `/customer`. Gửi lại OTP đã dùng từ client chưa có session trả 409. [Trạng thái sau 429](browser/after-cooldown.png) · [Customer](browser/after-customer.png) · [HTTP](after.json) |
| Sau sửa, hết quota resend | **Pass** | ADMIN đợi cooldown thực và nhận **3 × 202** cho resend. Mã của generation trước trả 401. Lần gửi lại thứ tư trả 429 với `Retry-After: 299`. Chrome vẫn nhập và xác minh được mã mới nhất, nhận 200 rồi vào `/staff/approvals`. [Ảnh hết quota](browser/after-resend-quota.png) · [Staff workspace](browser/after-staff.png) · [HTTP](after.json) |
| Verify bị throttle, expired và locked | **Pass theo mức bằng chứng** | Test component kiểm 429 từ verify khóa ô/nút xác minh, resend vẫn hoạt động theo cooldown riêng. Sau resend 202, verify vẫn giữ deadline cũ. Test component cũng kiểm 410/423 dừng cả hai thao tác. Chrome QA thật xác nhận OTP sai bốn lần trả 401, lần thứ năm trả 423 và cả hai thao tác bị khóa. Bằng chứng sống cho 410 sau TTL nằm ở nhóm 01, chưa lặp đợi TTL ở VP-04. [Vitest](tests.json) · [Chrome khóa OTP](browser/after-locked.png) · [HTTP](after.json) |
| Nối FE → BE thật | **Pass** | Trước sửa 4/4 và sau sửa 24/24 giao dịch HTTP từ Chrome/API probe khớp method, status và correlation trong access log BE. Sau sửa 19/19 kiểm tra trong runner đạt. Evidence chỉ giữ status, mã lỗi, Retry-After, route và correlation. [Access log đã lọc](backend-correlation.json) |

## Lệnh chạy và bàn giao

- QA mới dùng `python3 <qa>/vp03/stack.py up <state> --jar <jar-vp03> --image banking-audit-group00-backend:c1092cc`. Vite CLI từ frontend chạy `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5189 --strictPort` với `VITE_API_MODE=api`, `VITE_ENABLE_MOCKS=false`, `VITE_API_BASE_URL=/api/v1` và proxy `http://127.0.0.1:18190`. Runner tạm `node <scratch>/otp-check.mjs <state> <evidence> before|after`. Cả hai exit 0. Lượt after khoảng 3 phút 20 giây vì đợi cooldown BE ba lần. Tái lập thủ công theo bảng với mailbox QA và actor riêng. [Hướng dẫn stack](<../../../vu phuong/qa/vp03/README.md>)
- Node 22.14.0 theo toolchain repo. `node node_modules/vitest/vitest.mjs run src/features/auth/v2/AuthFlow.test.tsx src/shared/auth/mfa.test.ts --maxWorkers=1` đạt **29/29**. Lượt chẩn đoán Node 24 trước đó có 15 lỗi bootstrap MSW trong jsdom, bao gồm các ca cũ. Suite mục tiêu đạt sau khi dùng Node đã pin và hoàn thiện fixture Problem JSON. [JUnit đã rút gọn](tests.json)
- `tsc -b`, ESLint/Prettier cho hai file thay đổi và Vite build API mode vào thư mục tạm đạt. Build có cảnh báo bundle size và comment trong dependency. Chỉ chạy hai file test auth liên quan. BE và contract giữ theo baseline.
- Đã dừng Vite và gỡ container/network của stack QA VP-04, giữ volume tổng hợp. Cập nhật design/feature/tracker. Chờ review theo FE-TEST-03. [Tracker VP](<../../../vu phuong/README.md>) · [Tracker FE](../../../../docs-frontend/management/03-work-tracker.md)

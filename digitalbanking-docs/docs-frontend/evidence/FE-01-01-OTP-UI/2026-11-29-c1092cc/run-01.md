# Phiếu chạy task FE-01-01-OTP-UI / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 29/11/2026 Asia/Bangkok, Codex |
| Task cha / con | FE-01-01 / FE-01-01-OTP-UI |
| FE SHA / working tree | `codex/fe-be-v1-integration@c1092cc` với các thay đổi M6/M7 đã có trước lượt này |
| BE SHA / môi trường | `banking-qa-m7` từ `c1092cc`, QA v1 `18090`, frontend Vite Preview `5178` với artifact mới `index-DVTayuaF.js` |
| Contract | OpenAPI v1 `1.2.0`, blob `2f85d46edcb6f647b0a75a41bfa05d92f08e4457`, `OtpVerifyRequest`, `expiresAt`, `verifyOtp`, `resendChallenge` |
| Mức chứng minh | Component/MSW và Chrome với API v1 thật trên QA local |
| Nguồn đã đọc | FE README, tracker, mock-first roadmap, lifecycle, FE-01, AUTH-LOGIN/AUTH-CHALLENGE, FE-UI-02/04, Common API §7.2 và §8.1.4/8.1.8, Security §4, OpenAPI v1 |
| Phạm vi được phép | Chat 29/11/2026 yêu cầu thiết kế lại vùng phải màn OTP theo ảnh minh họa, đồng hồ góc trên bên phải và giữ ảnh bên trái |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Quyết định người dùng | Tiếp tục |
|---|---|---|---|
| UI login OTP | Form hiện dùng chung v1 QA và preview v2. Hai contract hỗ trợ 6–8 chữ số | Sáu ô mặc định theo hình. Giữ khả năng nhập 7–8 chữ số đã có | Có |
| Countdown / resend | `expiresAt` đến từ challenge. `Retry-After` là thời gian riêng của resend/verify | Đồng hồ góc trên bên phải | Có |

## 3. Thay đổi và kịch bản

- `V2ChallengeForm`, dùng ở login v1 và preview v2, có thẻ OTP nửa phải, biểu tượng điện thoại, các ô mã, xác minh/gửi lại/đăng nhập lại và timer MM:SS từ `challenge.expiresAt`. `AuthSplitLayout.module.css` đặt timer ở góc trên bên phải của panel khi có challenge. Artwork tiếp tục dùng `login-reference.png` với cùng cách cắt ảnh. Các thao tác gọi lại session controller hiện có.
- Trình duyệt dùng một input thật, label `Mã OTP`, `inputmode=numeric` và `autocomplete=one-time-code`. Sáu ô mặc định mở thành tám khi giá trị dài hơn sáu. Kịch bản dán mã synthetic kiểm số 0 đầu. Thông báo hết hạn dùng vùng status, timer không thông báo liên tục mỗi giây.
- Tái lập tại `http://127.0.0.1:5178/login` bằng user QA phát OTP. Ảnh chụp ngay bước challenge với ô trống, trước khi lấy và gửi mã thật. [Desktop 1440×900](otp-desktop.jpg) · [Mobile 360×800](otp-mobile.jpg).

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| FET-14 · Bố cục | Ảnh trái tiếp tục như login, timer góc trên phải, không tràn ngang | Chrome `158.0.8127.88` xác nhận cùng background của ảnh trái ở desktop. 1440, 768 và 360 px đều không tràn ngang, timer nằm trong góc phải | Đạt | Playwright headless trên build QA và hai ảnh đã kiểm bằng mắt |
| FET-14 · OTP input | Sáu ô mặc định, keyboard/paste hỗ trợ mã dài hơn và số 0 đầu | Tab từ h1 đến input. Dán `01234567` giữ nguyên và hiển thị tám ô. Xóa mã trở lại sáu ô | Đạt | Playwright dùng clipboard với dữ liệu synthetic |
| FET-01/02 · Thời hạn và xác minh | Countdown khớp `expiresAt` và giảm theo thời gian, đăng nhập OTP vẫn chạy | Login 202, MM:SS khớp thời hạn challenge trong sai số 2 giây và giảm sau một nhịp. OTP v1 200, vào dashboard, logout về login. MSW đạt ca OTP sai, resend và hết hạn | Đạt các ca đã chạy | Chrome QA v1 và Vitest |
| Checks FE | Lint, typecheck, build, regression auth | TypeScript, ESLint, Vite build đạt. 20/20 test ở 3 file | Đạt | `eslint src/features/auth/v2/AuthScreens.tsx --max-warnings=0`, `tsc -b`, `vite build`, `vitest run src/features/auth/v2/AuthFlow.test.tsx src/mocks/AuthPreview.test.tsx src/features/auth/AuthPages.test.tsx --no-file-parallelism` |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature/design/guide | [AUTH-CHALLENGE](../../../design/screens/AUTH-CHALLENGE.md), [FE-01](../../../features/FE-01-auth-and-session.md), [QA local](../../../guides/01-local-development.md) |
| Tracker | `FE-01-01-OTP-UI` chờ review giao diện |
| Review và merge | Yêu cầu thiết kế từ chat 29/11/2026. Chờ người phụ trách xem bản mới. Chưa có yêu cầu merge |

## 6. Kết quả lần chạy

Thiết kế OTP theo ảnh đã hiện trên bản QA. Đã kiểm ba viewport, countdown, bàn phím/dán mã và đăng nhập thật trên QA v1. Chờ duyệt giao diện. Đây là lượt kiểm bố cục và luồng login liên quan, không nghiệm thu tất cả FET về session và quyền.

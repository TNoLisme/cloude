# Phiếu chạy FE-03-01-TRANSACTION-PIN / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 14/12/2026, UTC+07, Codex |
| Task cha / con | FE-03-01 / [FE-03-01-TRANSACTION-PIN](../../../management/03-work-tracker.md), GAP-08/09 |
| FE SHA / working tree | main 2e7354a37df961e9e9eb81d66d73868ac0e2efc7. Có sửa đổi docs BE/common và file untracked trước khi chạy. Source FE sạch lúc bắt đầu. |
| BE SHA / môi trường | Không áp dụng, kiểm tra FE và MSW với dữ liệu tổng hợp |
| Contract | OpenAPI v1 1.10.0 tại commit nền, getTransactionPinStatus và verifyTransactionPin |
| Nguồn | README FE, tracker, roadmap/04, guides/03, FE-03, CUST-TRANSFER, shared/01, FE-UI, FE-AUTH-03, FE-TEST-03, FET-05/14, Common 07 §8.1.11, Security §PIN, OpenAPI TransactionPinVerifyRequest |
| Phạm vi | Người dùng yêu cầu trong chat 14/12/2026 “Sửa giúp tôi ô nhập passcode thành 6 ô riêng giống màn hình nhập OTP nhé” sau khi xem màn xác nhận chuyển khoản. |

## 2. Kiểm tra sẵn sàng

PIN chuyển khoản cố định 6 số và phải che. OTP hiện dùng một input thật và các ô hiển thị tách rời. Giữ API, trạng thái khóa, thời gian chờ và nút xác nhận. Không đổi màn thiết lập PIN, đăng nhập hoặc phương thức OTP.

## 3. Thay đổi và kịch bản

`M5TransferPage` dùng `OtpCodeInput` với `variant="pin"` cho PIN xác nhận và xác thực lại. Cùng độ rộng tối đa 560 px với màn OTP. Input mật khẩu chỉ nhận 0–9, tối đa 6 ký tự, giữ số 0 đầu, tắt autocomplete và che từng số bằng dấu chấm. Giữ nguyên nút xác nhận và cơ chế xóa mã. Không đổi API, BE hoặc mock trong sản phẩm.

Kiểm trình duyệt bằng bản sao tạm từ git archive với ba file FE đang sửa, đối chiếu bằng cmp. Cài dependency bằng `pnpm install --offline --frozen-lockfile` và Playwright 1.64.1 trong thư mục tạm. Chỉ trong bản sao dev, dùng UIUXPreview và MSW GET trạng thái PIN theo contract (đã thiết lập, không khóa, còn 5 lượt), tên người nhận tổng hợp. Chạy `VITE_ENABLE_MOCKS=true VITE_API_BASE_URL=/api/v1 node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5196 --strictPort`. Mở `/customer/transfers/new?uiuxPreview=v1`, đi đến xác nhận PIN, thử nhập, xóa, thay cả mã, quay lại và mở lại. Chặn mọi API ngoài mock. Không gửi mã hoặc tạo giao dịch.

## 4. Đối chiếu hoàn thành

| Thời gian UTC+07 và lệnh | Kỳ vọng | Quan sát | Kết quả |
|---|---|---|---|
| 06:05:19 · `pnpm test src/features/transfers/v1/M5TransferPage.pin.test.tsx` trước sửa | Phát hiện thiếu dãy ô PIN | 1 ca mới thất bại vì chưa có dãy ô, 6 ca đạt | Đã tái hiện |
| 06:05:41 · `pnpm test src/features/transfers/v1/M5TransferPage.pin.test.tsx src/features/auth/v2/AuthFlow.test.tsx src/features/auth/v2/OtpCooldown.test.tsx --maxWorkers=2` | Che PIN, giữ 0 đầu và OTP 6–8 số | 43/43 đạt, gồm 7 ca PIN | Đạt |
| 06:06:19 · `node capture.cjs` tạm với Chrome headless 158.0.8127.109 | 6 ô trên một hàng, giữ bàn phím số, xóa đúng và không tự gửi | 4 viewport đạt. Không tràn ngang, không lỗi trang hoặc API lọt sang BE. Số thứ 7 và chữ bị chặn, Backspace và nhập cả chuỗi hoạt động. Quay lại rồi mở lại xóa mã. | Đạt ở mức browser với MSW |
| 06:07:08 · `node small.cjs` tạm | Có thể đến nút xác nhận ở 360×800 | Cần cuộn xuống, nút nhận tương tác qua kiểm tra Playwright trial, không bấm gửi | Đạt |
| 06:06:24–06:08:19 · `VITEST_MAX_THREADS=2 VITEST_MAX_FORKS=2 pnpm check` | Kiểm tra FE đầy đủ | Lint, typecheck, API v1/v2, format, test và build đạt. 480 test đạt, 2 live advisory bỏ qua. Có cảnh báo jsdom ở AuditSearch, annotation Zod và kích thước chunk. | Đạt |
| 06:08:24 · `git diff --check -- digitalbanking-frontend digitalbanking-docs/docs-frontend` | Không lỗi whitespace | Không có chẩn đoán | Đạt |

## 5. Tài liệu và review

Đã đồng bộ FE-03, CUST-TRANSFER, design shared/01, guides/01 và tracker. Ảnh Chrome với dữ liệu giả lập ở [1440×900](pin-slots-desktop.png), [768×1024](pin-slots-768.png), [390×915](pin-slots-mobile.png) và [360×800 sau cuộn](pin-slots-360.png). Chờ review UI, chưa có xác nhận merge.

## 6. Kết quả lần chạy

Đạt mức UI/mock. 06:09:18 UTC+07 chạy lại `pnpm test src/features/transfers/v1/M5TransferPage.pin.test.tsx` trước commit, đạt 7/7. Người dùng yêu cầu trong chat 14/12/2026 “Commit luôn giúp tôi, để tôi tự push nhé”. Phiếu và ảnh nằm cùng commit local trên main với thay đổi PIN 6 ô. Không push hoặc deploy. Chưa nghiệm thu API thật hoặc đóng GAP.

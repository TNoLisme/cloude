# Phiếu FE-03-01-OTP-UI / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-03-01 / OTP-UI, FET-05 |
| FE SHA / working tree | 4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412; dirty có sẵn quick-login UI/docs và receipt release; cache/backend-bin untracked giữ nguyên |
| BE / contract | Không sửa BE; OpenAPI v1 1.9.0, verifyStepUp/resendChallenge/createTransfer |
| Nguồn đã đọc | FE README/tracker/roadmap/lifecycle/template; FE-03, AUTH-CHALLENGE/CUST-TRANSFER; UI/auth standards; common07 §6, security step-up, Modules contract; YAML; M5 controller/API và login OTP |
| Phạm vi được phép | Chat12/12/2026: “tôi muốn dùng kiểu otp ở đăng nhập vào otp của chuyển tiền vượt hạn mức chứ màn hình otp hiện tại của vượt hạn mức không chuyên nghiệp và không đẹp thì có được không” |
| Mức chứng minh | UI/component/mock; chưa native API thật |

## 2. Kiểm tra sẵn sàng

Đồng bộ cách trình bày với OTP login: card, minh họa, đồng hồ, ô số, hành động. Step-up vẫn chỉ xuất hiện khi server trả428 TRANSFER_STEP_UP; không đổi ngưỡng step-up hoặc biến hard LIMIT_EXCEEDED thành trường hợp được phép chuyển. Login và transfer giữ controller/binding/endpoint riêng, không chia sẻ session logic. Không mở GAP hoặc thêm contract/module dependency.

## 3. Thay đổi và kịch bản

Dùng chung CSS OTP và input ô số; đổi M5 challenge theo style login. Giữ username/login quick UI đang dirty. Countdown lấy expiresAt server, masked destination từ challenge; không bịa số điện thoại. Giữ verify/resend/cancel và cùng intent/key/body.

## 4. Đối chiếu hoàn thành

Chưa chạy checks; sẽ ghi auth OTP regression, transfer component/controller, lint/type/API/format/build và Chrome mock1440/768/360 (OTP sai/đúng, resend/cancel, expiry/pending theo coverage thực tế).

## 5. Tài liệu và review

Đồng bộ FE-03/design CUST-TRANSFER và AUTH-CHALLENGE/shared foundation, tracker/DECISIONS. Chưa người dùng duyệt kết quả UI; chưa nghiệm thu FE-TEST-03/API thật, chưa commit/push bản này.

## 6. Kết quả lần chạy

Đang thực hiện. update_running_summary không còn trong danh sách tools của phiên này.

## Kiểm tra thực tế và kết quả cuối

- Tách OtpCodeInput và chuyển CSS sang shared/ui; login giữ props RHF/ref/onBlur/error, transfer giữ value/onChange/controller. Không sửa controller/API/BE/mock app; chỉ handler trong script browser tổng hợp.
- `pnpm exec prettier --write src/features/auth/v2/AuthScreens.tsx src/features/transfers/v1/M5TransferPage.tsx src/shared/ui/OtpCodeInput.tsx src/shared/ui/OtpChallenge.module.css`: exit0.
- Lượt lint đầu fail do import date không còn dùng sau thay countdown; đã bỏ import và chạy lại `pnpm lint`, `pnpm typecheck`: exit0.
- `pnpm api:check`, `pnpm format:check`, `pnpm build`: exit0;3566modules/build11.02s, giữ warning Zod annotation và chunk>500kB.
- `pnpm exec vitest run src/features/auth/v2/AuthFlow.test.tsx src/features/auth/v2/OtpCooldown.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/transfers/v1/transfer-controller.test.ts src/features/transfers/v1/transfer-api.test.ts --maxWorkers=1`: exit0,4files/56tests pass,82.40s tổng, timeout mặc định20s. transfer-api.test.ts không tồn tại nên không được tính thành file đã kiểm; bốn file thực tế là dashboard10, cooldown14, AuthFlow22, controller10. Không ghi full suite đã chạy.
- `node .tmp/transfer-otp-browser.cjs`: Chrome headless với Vite mock5199, exit0;1440/768/360 đều đạt OTP sai→xóa mã→resend→xóa mã→OTP đúng bằng Enter→COMPLETED. Kiểm6/8ô, masked destination, không overflow/pageerror; hai POST transfer có cùng key/body. Desktop thêm challenge ngắn hạn: countdown hết, input/verify disabled, Hủy xác minh báo chưa tạo giao dịch và không gửi thêm POST. Handler chỉ nằm trong script test, không có BE thật/ledger/security invariant evidence mới.
- Lượt browser bổ sung expiry/cancel đầu vướng selector input AntD bị text tài khoản đã chọn che, đã sửa harness dùng focus/ArrowDown; không đổi code ứng dụng. Script cuối và browser-result.json lưu cùng ảnh. Đã xem trực tiếp otp-card.png và mobile360.
- `git diff --check`: exit0, chỉ warning chuẩn hóa LF/CRLF. Working tree vẫn dirty có sẵn quick-login/release docs và bản chỉnh OTP; chưa có SHA/commit mới, chưa push/merge.

Trạng thái Chờ review UI/mock. Đạt kiểm tra source/component/browser trong phạm vi trên; chưa nghiệm thu API thật/FE-TEST-03 hoặc đóng task cha/GAP. Thay đổi không cần module contract mới vì giao tiếp không đổi; không đồng nhất controller login và transfer, không thay ngưỡng/hard limit.

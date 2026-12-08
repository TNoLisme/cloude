# P0-OTP — thực hiện tách cooldown gửi lại và xác minh

Ngày 02/12/2026, task FE-01-01-OTP-COOLDOWN, nền c1092cc với working tree có thay đổi từ các task trước. [Phiếu chạy](run-01.md) ghi chỉ đạo và kết quả gates. Chưa commit/push/merge; chưa nghiệm thu FE-01-01 hoặc FET-02 toàn bộ.

## 1. Lỗi và căn cứ

Audit nhánh audit-E2E@bdee2c9, nhóm 01/08, ghi nhận resend 429 với Retry-After 60 hoặc 300 giây khiến FE khóa cả nhập/verify OTP. Trong cùng tình huống, OTP hiện tại còn hiệu lực và verify trực tiếp trên BE trả 200. Contract 07 §8.1.3/8.1.8 và OpenAPI phân biệt hai operation; không cần thay endpoint, TTL, quota hoặc attempt budget để sửa FE.

V2ChallengeForm được dùng trên cả login API v1 và preview v2. Trước sửa, cả hai dùng chung retryAt, disabled và wrapper run. Mọi lỗi có Retry-After đều đặt cùng deadline và làm vô hiệu cả verify/resend. Chỉ sửa form login dùng chung; không sửa controller/session/BE hoặc flow transfer/passcode lifecycle.

## 2. Thay đổi source

- File `digitalbanking-frontend/src/features/auth/v2/AuthScreens.tsx`: thay deadline chung bằng verifyRetryAt/resendRetryAt; run nhận tên operation để kiểm và cập nhật đúng deadline.
- verifyDisabled dùng deadline verify cho input và nút xác minh. resendDisabled dùng deadline resend cho nút gửi lại; countdown resend chỉ đọc deadline resend.
- Khóa locked.current và busy giữ chung để không chạy hai request cùng lúc. Mã terminal, expiresAt và method gate tiếp tục chặn cả hai.
- Resend thành công/thất bại không xóa cooldown verify. Verify OTP sai cũng không xóa cooldown resend. Guard kiểm Date.now khi thao tác để chống submit trước deadline, ngoài trạng thái hiển thị cập nhật theo clock.
- Không tự giảm/reset attempts, không tự retry, không gia hạn expiresAt; metadata sau resend lấy từ response server. Giữ việc xóa OTP khỏi form sau request và không lưu OTP/challenge vào storage.
- Giữ các thay đổi OTP layout đã có trong working tree; file không được reset về HEAD.

## 3. Kiểm thử regression

File mới `digitalbanking-frontend/src/features/auth/v2/OtpCooldown.test.tsx` dùng jsdom/Testing Library, MSW với unhandled request báo lỗi, controller createV1Session/createV2Session thật. Handler chỉ tồn tại trong test, dữ liệu hoàn toàn tổng hợp. Không thêm handler vào runtime preview.

Mỗi version chạy 7 ca, tổng 14:

| Ca | Kỳ vọng |
|---|---|
| Resend 429, 60 giây | Nút resend bị khóa, OTP input/verify còn hoạt động; xác minh thành công, đúng một request mỗi operation |
| Resend 429, 300 giây | Tương tự khi hết quota resend, không cần chờ hết TTL mới xác minh |
| Verify 429 rồi resend 202 | Verify tiếp tục bị khóa; resend cập nhật remainingAttempts từ response; hết deadline mới verify lại được |
| Resend 429 rồi OTP sai | Verify trả lỗi sai mã và xóa input; resend vẫn chờ deadline riêng; không tự gửi lại |
| Hết expiresAt | Cả hai bị khóa dù cooldown resend đã kết thúc |
| Verify 410 | Challenge terminal, cả hai vẫn khóa sau khi cooldown hết |
| Verify 423 | Challenge locked, cả hai vẫn khóa sau khi cooldown hết |

Clock được điều khiển qua Date.now và chờ tick hiển thị thật; không chờ 60/300 giây ngoài đời. Test thể hiện luồng UI/controller qua HTTP mock, không thay chứng minh browser/API thật.

## 4. Nhật ký kiểm tra và chẩn đoán

- [regression-before.log](regression-before.log): 10 ca bản test ban đầu đều fail trên source trước sửa; các ca chính bắt được input bị disabled sau resend 429.
- [regression-after.log](regression-after.log): 4/10 đạt sau sửa; harness clock chưa cập nhật timer đang chạy và Problem fixture ban đầu thiếu trường bắt buộc.
- [regression-clock-fix.log](regression-clock-fix.log): thử restoreAllMocks làm mất implementation matchMedia của setup-dom, gây lỗi harness; sửa bằng chỉ restore spy Date.now.
- [regression-final.log](regression-final.log): tên log của lượt trung gian, 6/10 đạt; 4 terminal fail do Problem fixture chưa đủ schema. Sau đó bổ sung đầy đủ RFC Problem fields, thêm ca OTP sai/expiry. Kết quả bản test cuối nằm trong tests.log, không dùng các lượt này để ghi Pass cuối.
- [full-check.log](full-check.log): pnpm check không vào được gates vì wrapper pnpm 11.25.0 dùng Node 24.22.3, khác engine/packageManager repo; auto dependency check gọi install rồi dừng ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY. Không chấp nhận purge modules hoặc thay lockfile/dependencies để vượt lỗi. Chuyển sang từng CLI đã cài, chạy bằng Node 22.14.0 từ PATH.
- Các gate tương đương package scripts được lưu riêng: [lint](lint.log), [TypeScript](typecheck.log), [API generation](api-check.log), [format](format-check.log), [Vitest](tests.log), [Vite production build](build.log). Kết quả exit và tổng số tests được ghi trong run-01 sau khi hoàn tất.

## 5. Cách kiểm browser/API thật tiếp theo

Dùng QA synthetic riêng, FE dev:api, MSW tắt và BE đúng contract. Không công khai credential/OTP trong evidence.

1. Password login nhận challenge mới. Gửi lại quá sớm để nhận 429/Retry-After; kiểm nút gửi lại có countdown, vẫn nhập và verify được mã hiện tại qua UI.
2. Challenge khác: đi qua các lượt resend hợp lệ theo server, rồi chạm quota. Verify mã mới nhất còn hiệu lực qua UI trước expiry; không được khóa theo Retry-After resend 300 giây.
3. Kiểm verify rate limit riêng nếu QA có vector sẵn; bảo đảm verify chờ đúng deadline và resend không bỏ chặn. Không thay quota server để làm test đạt.
4. Kiểm OTP sai, hết hạn, khóa do đủ attempts và resend 202 xoay mã. Mã cũ sau resend bị BE từ chối; metadata/attempts theo response.
5. Ghi request status/correlation đã lọc và ảnh phù hợp. Không suy ra logout đa tab, passcode/FIDO hoặc toàn FET-02 đạt từ subset này.

## 6. Tài liệu đã đồng bộ

Feature FE-01 thêm mục cooldown; AUTH-CHALLENGE mô tả đúng disabled/countdown; FE-AUTH-03 nêu quy tắc riêng từng operation; tracker thêm task con và liên kết evidence. Các nguồn Common/OpenAPI/DECISIONS không thay đổi trong task vì không có quyết định nghiệp vụ mới. Review UI/PR và browser/API thật giữ mở theo FE-TEST-03.

## 7. Kết quả cuối lượt

Regression OTP **14/14 Pass** trên v1/v2. Full FE **288/289 Pass**, một timeout 20 giây ở ca dashboard submit M5; chạy lại nguyên file đó một worker **6/6 Pass**, không sửa source/timeout giữa hai lượt. Không coi full suite đã ổn định hoặc xanh hoàn toàn. Lint, TypeScript, generated API v1/v2, format và production build đều exit 0 qua CLI đã cài. `pnpm check` bị chặn ở wrapper/dependency check; không thay toolchain hoặc lockfile. [Bảng lệnh và log](run-01.md#4-thực-thi-và-kiểm-tra).

Trạng thái: **Chờ review — component/mock đạt**. Browser/API thật và gate full-suite ổn định tiếp tục mở; không commit/push/merge hoặc đóng task cha.

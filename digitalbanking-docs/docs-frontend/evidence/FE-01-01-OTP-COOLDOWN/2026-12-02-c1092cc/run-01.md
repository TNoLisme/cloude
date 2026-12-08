# FE-01-01-OTP-COOLDOWN / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 02/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-01-01 / FE-01-01-OTP-COOLDOWN (P0-OTP) |
| FE SHA / working tree | codex/fe-be-v1-integration@c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty từ các task trước, gồm AuthScreens.tsx; giữ các thay đổi đã có |
| BE / mức chứng minh | Không sửa BE; kế hoạch kiểm thử component với HTTP synthetic qua MSW, controller thật; API/browser thật chưa chạy |
| Contract | OpenAPI local v1 1.3.0; v2 draft FE/mock; 07 §8.1.3/8.1.8; không đổi endpoint/schema |
| Nguồn | README FE, tracker FE-01-01/FET-02, feature FE-01, AUTH-CHALLENGE, FE-AUTH-03, FE-TEST-01..04, lifecycle/template/roadmap; security OTP dispatch; audit-E2E bdee2c9 nhóm 01/08 đã đọc trong chat |
| Chỉ đạo | Người dùng trong chat 02/12/2026: “thực hiện P0-OTP giúp tôi, nhớ lưu lại tài liệu chi tiết thực hiện task” |

## 2. Readiness và phạm vi

07/OpenAPI phân biệt verifyOtp và resendChallenge. 429 resend mang Retry-After cho chính thao tác gửi lại; mã hiện tại còn hiệu lực được verify theo server. Audit đã chứng minh verify trực tiếp 200 trong khi FE khóa. Không còn câu hỏi nghiệp vụ cho phần sửa này. Chỉ sửa login challenge dùng chung v1/v2; không mở GAP logout đa tab, không thay quota/TTL/attempts, không sửa transfer/passcode lifecycle hoặc backend.

## 3. Kế hoạch và AC

1. Ghi snapshot working tree/hash file trước sửa; thêm regression tái hiện lỗi trước khi sửa.
2. Tách deadline verify/resend, giữ khóa request chung, expiry/terminal/method gate. Deadline của verify không bị xóa bởi resend thành công/thất bại. Không tự retry hoặc suy quota tại FE.
3. Kiểm v1/v2: resend 429 60s/300s vẫn verify được; verify 429 vẫn chặn verify; resend không bỏ chặn verify; cooldown hết mở đúng action; resend 202 cập nhật metadata; terminal/expiry vẫn chặn.
4. Chạy regression liên quan và gates FE; cập nhật feature/design/standards/tracker và kết quả thật. Browser/API thật, review và task cha giữ trạng thái riêng.

## 4. Thực thi và kiểm tra

Thực hiện trong khoảng 23:40–23:58 ngày 02/12/2026, Asia/Bangkok. Chi tiết root cause, source, diễn biến harness và cách kiểm browser ở [result.md](result.md). Snapshot [working tree trước sửa source](working-tree-before-source.txt) và [SHA-256 file trước sửa](source-before.sha256.txt) ghi trạng thái dirty thực tế, không gán source đã sửa cho commit nền.

Các lệnh sau chạy tại `C:/project/cloude/digitalbanking-frontend`, Node từ PATH là 22.14.0. Log lưu trong cùng thư mục phiếu.

| Gate / command | Expected / actual | Kết quả |
|---|---|---|
| `node node_modules/vitest/vitest.mjs run src/features/auth/v2/OtpCooldown.test.tsx --maxWorkers=1 --reporter=verbose` trước sửa | 10 ca bản test đầu fail; input bị khóa sau resend 429 tái hiện lỗi. Fixture/harness sau đó được hoàn thiện theo result.md | Fail được lưu, không xóa evidence |
| `pnpm check` | Wrapper pnpm 11.25.0 dùng Node 24.22.3, auto install dừng vì không có TTY trước khi vào gates | Blocked môi trường, exit 1; full-check.log |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | Không có lỗi/cảnh báo lint | Pass, exit 0; lint.log |
| `node node_modules/typescript/bin/tsc -b` | Typecheck toàn FE | Pass, exit 0; typecheck.log (stdout rỗng) |
| `node scripts/check-api.mjs` | Generated v1 và v2 khớp YAML | Pass, exit 0; api-check.log |
| `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js` | Toàn bộ file được kiểm đúng format | Pass, exit 0; format-check.log |
| `node node_modules/vitest/vitest.mjs run --maxWorkers=2 --reporter=verbose` | 46 files / 289 tests; 288 Pass, 1 Fail timeout 20s ở V1CustomerDashboard submit M5. Cả 14 ca OTP bản cuối Pass | Fail full suite, exit 1; tests.log; duration 277.85s |
| `node node_modules/vitest/vitest.mjs run src/features/accounts/v1/V1CustomerDashboard.test.tsx --maxWorkers=1 --reporter=verbose` | Chạy lại toàn file có timeout, giữ nguyên source và testTimeout | Pass 6/6, exit 0; dashboard-rerun.log; duration 54.46s |
| `node node_modules/vite/bin/vite.js build` | Production bundle sau tsc | Pass, exit 0; build.log; 23.75s. Giữ cảnh báo chunk lớn và annotation hiện có |
| `git diff --check -- <5 tracked source/docs files của task>` | Không lỗi whitespace ở các file kiểm | Pass, exit 0; chỉ cảnh báo LF/CRLF của Git |

Full suite 2 worker có timeout dù file đó đạt khi chạy riêng; đây là vấn đề độ ổn định gate cần giữ mở, không ghi 289/289 full suite xanh. Không đổi test timeout/cấu hình để che failure. Không sửa package/lockfile, không chạy lại install hoặc purge modules.

Đầu ra đã sửa: deadline theo operation trong AuthScreens; test component v1/v2; feature FE-01, AUTH-CHALLENGE, FE-AUTH-03, tracker và bộ evidence. 14 ca OTP gồm resend 60/300s vẫn login được, verify cooldown giữ qua resend 202, OTP sai không mở resend, expiry/410/423 giữ khóa. Mức chứng minh component/HTTP mock; API thật và Chrome chưa chạy lại trong task này.

## 5. Review và bàn giao

Chưa có review UI/PR/BE/Security hoặc xác nhận merge. Không commit/push/merge trong yêu cầu sửa này.

## 6. Kết quả lần chạy

Đã triển khai P0-OTP và đạt regression component 14/14 cùng các gates static/build. Task con Chờ review — component/mock đạt, giữ mở browser/API thật và ổn định full suite. Task cha FE-01-01/FET-02 chưa đóng. Không xác nhận owner BE/Security, không commit/push/merge. Hướng dẫn kiểm browser/API thật và liên kết log đầy đủ ở result.md.

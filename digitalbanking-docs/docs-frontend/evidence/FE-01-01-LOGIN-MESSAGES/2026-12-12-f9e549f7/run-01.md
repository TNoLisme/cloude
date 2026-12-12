# Phiếu chạy FE-01-01-LOGIN-MESSAGES / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-01-01 / FE-01-01-LOGIN-MESSAGES |
| FE SHA / working tree | f9e549f7d5a82c0afb23f8a18129bc32873c7333; dirty trước khi làm: DECISIONS.md, tracker, evidence FE-REL-AUDIT-PR; untracked .pnpm-store/, .tmp/, backend/bin/, evidence deploy/login và CI/CD. Giữ các thay đổi có sẵn. Bản sửa chưa commit. |
| BE SHA / môi trường | Không thay BE; kiểm component bằng MSW tổng hợp |
| Contract | OpenAPI v1 1.9.0; không đổi contract |
| Mức chứng minh | Đọc source; checks ghi sau khi chạy |
| Nguồn đã đọc | FE README; tracker FE-01-01/GAP-01/05/07; roadmap; lifecycle/template; FE-01; design AUTH-LOGIN; standards UI/API/auth/testing; common SRS/API contracts/security (401 chung chống lộ username), Modules contract; YAML login/getSession |
| Phạm vi được phép | Chỉnh thông báo màn login dùng chung v1/v2; bỏ nút kiểm tra lại phiên và ghi chú đăng ký/recovery |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Nội dung login | Ngoại lệ hiển thị riêng login so với API-ERR-01; không đổi phản hồi BE | Chat hiện tại 12/12/2026: “đối với màn đăng nhập không hiển thị thông báo hay mã lỗi chỉ hiển thị khi đăng nhập sai mật khẩu hay sai tên đăng nhập và bỏ phần kiểm tra lại phiên kèm dòng \" Đăng ký và khôi phục tài khoản đang chờ hoàn thiện hợp đồng.\"” | Có, UI login; lỗi credential chung theo AUTH_INVALID_CREDENTIALS |
| Ghi chú contract | Source hiện đã bỏ dòng đăng ký/recovery từ 30/11 | Giữ dòng này vắng mặt theo yêu cầu | Có |
| Session/OTP/contract | Không đổi lifecycle phiên, bootstrap hay OTP; không đóng GAP hoặc phê duyệt BE/Security | Không có yêu cầu sửa nghiệp vụ | Có trong phạm vi UI |

## 3. Thay đổi và kịch bản

Đã sửa AuthScreens.tsx: login chỉ hiện thông báo chung cho AUTH_INVALID_CREDENTIALS, không render correlation/raw API errors hoặc field errors từ server. AuthFlow.tsx ẩn flow notice ở form anonymous, xóa notice cũ khi đăng nhập thành công và bỏ nút kiểm tra lại phiên. Giữ validation nhập liệu, khóa gửi đôi và Retry-After. Bootstrap là màn khôi phục riêng, OTP giữ phản hồi hiện có. Ghi chú đăng ký/recovery đã vắng mặt, không cần xóa thêm code.

Đã cập nhật AuthFlow.test.tsx/AuthPreview.test.tsx theo hành vi mới; bổ sung các case lỗi 400/401 session/423/429/503/network không hiện alert hoặc mã hỗ trợ. Dữ liệu MSW tổng hợp, onUnhandledRequest=error. Không gọi BE thật. Xem preview bằng mode mock theo local guide, route /login?authPreview=v2; lượt này không khởi chạy hoặc xác nhận URL preview.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Lệnh / thời gian Asia/Bangkok |
|---|---|---|---|---|
| Lệnh test ban đầu | Chạy hai file auth | `pnpm.cmd test -- ...` chuyển `--` thành đối số, thực tế chạy toàn suite; nhiều ca timeout khi chạy mặc định đồng thời. Đã dừng bằng Ctrl+C, không ghi full suite pass | Không hoàn tất | `pnpm.cmd test -- src/features/auth/v2/AuthFlow.test.tsx src/mocks/AuthPreview.test.tsx` |
| Gate lần đầu | Lint đạt | Lint phát hiện import formErrors không dùng sau khi bỏ map server errors login; đã xóa import | Fail đã sửa; kiểm lại bên dưới | `pnpm.cmd check`, log `.tmp/login-messages-check.log` |
| Diff | Không whitespace error | exit 0, chỉ cảnh báo LF/CRLF | Pass | `git diff --check` |
| AuthFlow / subset FET-01/02/13 | Credential lỗi chung, không mã hỗ trợ; các lỗi khác ẩn; OTP/bootstrap giữ nguyên | AuthFlow 22/22 đạt; AuthPreview 2/3 đạt, một test journey dashboard vượt timeout mặc định 20s (26.9s) | 24/25, Fail timeout | `node node_modules/vitest/vitest.mjs run src/features/auth/v2/AuthFlow.test.tsx src/mocks/AuthPreview.test.tsx --maxWorkers=1`, 01:05–01:08 12/12; targeted.log |
| Static/build sau sửa import | Các gate đạt | lint/typecheck/api:check/format:check/build exit 0; API v1/v2 generated khớp; build 3563 modules, có cảnh báo chunk >500kB và annotation dependency zod | Pass | Trong thư mục FE: `pnpm.cmd lint`, `pnpm.cmd typecheck`, `pnpm.cmd api:check`, `pnpm.cmd format:check`, `pnpm.cmd build` (01:06–01:09 12/12) |

Rerun riêng AuthPreview: `node node_modules/vitest/vitest.mjs run src/mocks/AuthPreview.test.tsx --maxWorkers=1 --testTimeout=60000` đạt 3/3 (exit 0); journey đầu 22.5s vượt budget mặc định 20s, tổng 58.89s, bắt đầu 01:08:29 12/12. Không sửa timeout trong source/config; giữ known issue độ ổn định timeout mặc định, không suy ra gate chuẩn đạt từ rerun với 60s. Log: preview-rerun.log. Full suite ban đầu không có log artifact bền và không gán đạt; không ghi `pnpm check` xanh toàn bộ.

## 5. Tài liệu và review

Đồng bộ AUTH-LOGIN, FE-01, ngoại lệ login API-ERR-01, DECISIONS và tracker. Chưa duyệt UI kết quả, chưa kiểm browser/API thật, chưa có xác nhận merge.

## 6. Kết quả lần chạy

Code và tài liệu đã sửa; chờ review UI, checks phần login 22/22 và static/build đạt. Host preview assertion 3/3 đạt khi dùng timeout 60s, giữ vấn đề vượt budget 20s; full gate chưa xanh. Chưa kiểm browser/API thật trong lượt này. Không commit/push/merge hoặc ghi nghiệm thu task cha. Working tree vẫn dirty với thay đổi có sẵn và bản sửa này; không có SHA mới.

# Phiếu chạy FE-REL-V1-M7 / run-03

## 1. Định danh và phạm vi

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 06–07/12/2026, Asia/Bangkok, Codex |
| Task / GAP | FE-01-02 / GAP-04/05, FE-03/05 / GAP-08, FE-06/08 / GAP-03/07, FE-REL-V1-M7 |
| FE nền và bản kiểm | `frontend@a463b7170c1ef83f4a7ffd81816b290708bd2994`. Worktree FE có file untracked từ trước và không có tracked diff lúc bắt đầu. Source đã kiểm được ghi trong commit `f1f027809959581c8147b0aca203fc962a75d968`. |
| BE và contract | `audit-E2E@b6f220f2143a3c71d77ad8ed4799d453b389eadd`, OpenAPI 1.4.0 trên HTTP `/api/v1`. Local QA build từ `18f7d8fc`. Diff đến `b6f220f2` gồm ba file workflow, mã FE/BE và OpenAPI giống nhau. |
| Quyết định trong chat | Người dùng 06/12/2026 “thực hiện fe cho phù hợp với BE mới nhất, sau đó push lên nhánh fe và nhớ ghi lại đầy đủ tài liệu thay đổi những gì và đã làm được những gì và kết quả ra sao”. Hiểu nhánh FE là `frontend`, BE là audit-E2E theo lượt đối chiếu liền trước. |
| Nguồn | [Run-02](run-02.md), FE README, tracker, mock-first roadmap, lifecycle, FE-01/03/05/06/08, API/security/testing standards, thiết kế auth/staff, common API/Security/Modules, OpenAPI và quyết định trên audit. |

## 2. Kiểm tra sẵn sàng

| Phần | Đầu vào | Phạm vi |
|---|---|---|
| Auth, transfer, approval | Audit dùng credential WebAuthn cho đăng nhập thiết bị và OTP cho step-up. API v1 cũ xóa 5 operation passcode. | Đồng bộ runtime FE v1, giữ luồng cache và điều phối phiên, kiểm fallback mật khẩu + OTP. |
| Staff, customer, approval read | Directory staff và đọc exact-ID masked, loại approval mới, lỗi hạn mức. | Nối contract vào màn hiện có, giữ quyết định của BE cho quyền và validation. |
| UI | Thuộc baseline Banking Essential đang được publish. | Nối feature theo các luồng đã có căn cứ. Review UI và quyền vẫn là gate riêng. |

## 3. Thay đổi và kịch bản

- Đồng bộ YAML v1 từ BE audit, sinh lại DTO bằng `pnpm api:generate:v1` và cập nhật test contract. Giữ YAML và types của preview v2.
- Đăng nhập OTP và phiên hiện hành giữ cookie/CSRF/điều phối liên tab. Chuyển passcode UI sang WebAuthn theo capability, đổi route sang `/security/devices` kèm chuyển hướng từ liên kết cũ. Nối CCCD self đã che và xử lý yêu cầu MFA gần đây. Hai panel tải theo route để giảm tải lúc đăng nhập.
- Dùng OTP trong transfer và approval, xóa fallback sang API method không có trên BE đích. Tái sử dụng guard/key hiện hành và hai ca retry từ `e1251f6a`.
- Approval v1 đọc thêm hai loại mới và `DATA_SCOPE`, giữ read-only cho các loại đó. Staff role form chọn target từ directory theo cursor. Bổ sung route `/staff/maker-checker` vào guard của phiên v1 sau khi browser phát hiện chuyển ngược về danh sách.
- Cho Auditor tra cứu hồ sơ masked theo exact ID. Hạn mức account lỗi 404 chuyển về hạn mức chung khi người dùng chọn. Hỗ trợ nonce Ant Design/Zod với cấu hình ingress phù hợp.
- Tài liệu feature, màn hình, standards, tracker, quyết định và local guide đồng bộ theo [bàn giao 26](../../../management/26-audit-be-v14-compatibility.md).

QA thực thi source BE từ Git archive, Docker Compose riêng `banking-fe-audit-1206`, PostgreSQL và mailbox SMS synthetic, cổng API `18126`, mailbox `18127`. Production build FE mở qua preview tại `http://localhost:5186` dùng proxy QA và tắt MSW. Harness [qa-audit-browser.mjs](qa-audit-browser.mjs) chạy Chrome headless với WebAuthn authenticator ảo. `QA_ENV_FILE` và `QA_PLAYWRIGHT_MODULE` trỏ tới seed bí mật dùng một lần và module Playwright ngoài repo.

## 4. Đối chiếu kết quả

| Đầu ra | Kết quả kiểm | Lệnh hoặc bằng chứng |
|---|---|---|
| Build BE QA | Image mới build được, BE và PostgreSQL healthy. Health HTTP 200, capability WebAuthn HTTP 200. | `docker compose -p banking-fe-audit-1206 ... up -d --build --wait --wait-timeout 180`. Dockerfile chạy `bootJar --no-daemon -x test`. |
| Contract | YAML khớp ref BE audit. Generated code v1 và v2 khớp YAML, exit 0. | `git diff --quiet origin/audit-E2E -- digitalbanking-docs/openapi/digital-banking-v1.yaml` và `corepack pnpm@10.34.9 run api:check`. |
| Lint, typecheck, format | Cả ba exit 0 trên bản cuối. | `corepack pnpm@10.34.9 run lint`, `typecheck`, `format:check`. |
| Production build | Exit 0, 3.546 module. Chunk AuthApiApp 576,66 kB với CCCD và TrustedDevicePanel ở chunk riêng. Rollup còn cảnh báo annotation dependency Zod và ngưỡng 500 kB. | `corepack pnpm@10.34.9 run build`. |
| Test tập trung | 19/19 qua trên 4 file cho OTP, WebAuthn session, approval loại mới, transfer/retry. | `pnpm test --maxWorkers=1 --reporter=verbose` với bốn file liên quan. |
| Test toàn FE | 382/383 ca và 55/56 file đạt trong một lượt. Ca dọn object URL tải audit bị timeout khi môi trường gián đoạn khoảng 45 phút. Vitest cũng báo worker timeout `onTaskUpdate`. Lượt mặc định 20 giây trước đó dừng khi đang sửa kỳ vọng Auditor và xác minh timeout trên Windows. | `corepack pnpm@10.34.9 run test --maxWorkers=2 --testTimeout=60000 --reporter=default` exit 1. Cấu hình timeout của repo vẫn là 20 giây. |
| Test chạy lại sau gián đoạn | Ca dọn object URL sau khi tải audit đạt khi chạy riêng trong 12,49 giây. Tổng 383/383 ca có kết quả Pass qua hai lượt trên cùng source, với giới hạn của lượt full ghi ở trên. | `pnpm test --maxWorkers=1 --testTimeout=60000 --reporter=verbose src/features/staff/v1/V1StaffWorkspace.test.tsx -t 'hands a successful export'` exit 0. |
| GitHub Actions sau push | `pnpm install --frozen-lockfile` và `pnpm check` đạt. Đủ 56/56 file và 383/383 test trong một lượt CI. Kiểm OpenAPI v1/v2 và build production đạt. | [Frontend checks #8](https://github.com/TNoLisme/cloude/actions/runs/47698394947) trên `39743288`, kết luận `success`. Build hoàn tất lúc 03:35:41 ngày 07/12/2026 Asia/Bangkok. |
| Browser auth/limits | OTP 202/200, cookie DB_SESSION HttpOnly/Strict/Path=/, xem hạn mức, reload và logout 204 với session sau đó 401. | Chrome 158.0.8127.89, chạy `node qa-audit-browser.mjs` với QA env ngoài repo. |
| Browser transfer | Submit đầu 428, xác minh OTP, gửi lại cùng idempotency key và body, nhận 201. | `PASS transfer step-up and same-intent completion`. |
| Browser CCCD / WebAuthn | CCCD tổng hợp lưu 200 với chuỗi đã che. Thiết bị ảo đăng ký 200, đăng nhập bằng assertion 202/200 và thu hồi 204. | `PASS masked CCCD read and authenticated update` và `PASS virtual WebAuthn registration, signed login and revocation`. |
| Browser staff | Admin mở URL maker–checker, chọn target từ directory và xem review. Auditor vào exact-ID với GET 200, tải CSV, logout. | `PASS staff directory selection and role proposal review` và `PASS auditor exact-ID route, audit CSV and logout`. |

Các lượt browser sớm ghi nhận selector dashboard cũ và selector click Ant Design sai, sau đó chạy lại bằng heading hiện hành và bàn phím. Harness chờ POST logout trả 204 trước khi kiểm session để tránh GET kiểm chứng xoay CSRF trong lúc logout. Lượt kiểm staff phát hiện và sửa guard deep link của FE v1.

Lượt browser cuối exit 0. Đã tắt preview và dọn container, network, volume của Compose project QA này. Tệp seed bí mật cục bộ đã được xóa.

## 5. Tài liệu và review

Đã đồng bộ tài liệu nguồn contract, design/feature FE, guide, tracker và quyết định chat. Kết quả Browser/API giới hạn ở local QA với dữ liệu tổng hợp. Review owner, Cloud HTTPS/CSP và nghiệm thu các luồng mở rộng vẫn theo FE-TEST-03/04. Nhánh công bố theo chat là `frontend`.

## 6. Kết quả lần chạy

Bản tương thích đã qua sáu nhóm kiểm tra browser QA và hồi quy cục bộ qua hai lượt như bảng trên. Công bố source và kết quả trên nhánh `frontend` theo chỉ đạo chat. Approval account status và legal hold hỗ trợ đọc metadata. Thao tác ghi account status, legal hold, backfill và archive giữ ngoài bản giao FE này.

Push fast-forward `a463b717..39743288` tới `origin/frontend`. Sau push, `git ls-remote --heads origin frontend` trả `397432887f9a0b2b5534d511c40e553d78fe3238`, khớp commit đã gửi. Bản ghi bổ sung này chỉ cập nhật kết quả sau push. Source FE và OpenAPI giữ nguyên ở bản đã kiểm CI. [Frontend checks #8](https://github.com/TNoLisme/cloude/actions/runs/47698394947)

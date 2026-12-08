# Phiếu chạy P2 API thật / run-03

## 1. Định danh và đầu vào

03/12/2026 Asia/Bangkok / Codex. FE-05-01/02, FE-08-01, M6; nền c1092cc9a42cec2896980ddcb3c55aacc10a8280, working tree dirty190 dòng trước lượt chạy, chứa các thay đổi FE/BE/common có sẵn và UI/mock P2. Contract v1.3.0 working tree, common07 §5.6/8.5/8.8 và Modules contract §12.1, Security §5; FE-05/08, standards01–05, design STAFF-LIMIT/APPROVAL/ADMIN-ROLES, roadmap/lifecycle/template và readiness management/22 theo context đã đọc.

## 2. Kiểm tra sẵn sàng và quyết định

Người điều hành chốt trong chat 03/12/2026: “tích hợp API thật còn UI tôi sẽ chốt tổng thể dự án sau”. Cho phép tích hợp P2 ngay, thay gate chờ duyệt UI riêng cho lát này; không ghi UI đã được duyệt hoặc suy ra merge/owner sign-off. Giữ năm quyết định FE đã chốt ở run-02; BE quyết định permission/policy, QA exact ID từ nguồn thật, không dùng actor fixture mock làm tài khoản thật.

Readiness: BE-INT-09 có evidence orchestrator/provider thật. Docker thường và elevated ban đầu đều thiếu pipe; `docker desktop start` thành công, rồi `docker compose -p banking-qa-m7 -f compose.yaml -f compose.qa.yaml -f compose.passcode-qa.yaml up -d sms backend` với BACKEND_PORT18090/POSTGRES_PORT15439/QA_SMS_PORT18091 khôi phục QA, giữ volume. BE image `digitalbanking-backend:passcode-qa-c1092cc`, image ID `sha256:ff7e4183615c09014a5064cf498be3711af21fbfbffdc1076196c02ced9490c0`; không gán toàn bộ dirty BE source cho image này. Migration mới nhất28 đọc qua `banking.flyway_schema_history`; câu query đầu thiếu schema bị lỗi, sau đó sửa và đọc thành công.

## 3. Thay đổi và kịch bản

Đã nối workspace P2 vào V1StaffWorkspace tại `/staff/maker-checker`, menu “Tạo và duyệt thay đổi” cho Operations/Admin; Auditor direct URL bị chặn trước GET. Client/cookie/CSRF lấy từ auth v1, không nhập fixture hoặc OTP mẫu. Remount theo user/roles/privileges/CSRF và unmount khi ending logout, nên dispose intent/credential và giữ marker đối chiếu nếu cần. Các route đọc approval cũ giữ nguyên. Backend public payload optional null được bỏ ở adapter review; POST vẫn strict. Auth/session cache cleanup hiện hữu được tái dùng.

Thêm `digitalbanking-backend/scripts/qa-maker-checker-smoke.mjs` chỉ loopback banking-qa-m7, secret từ môi trường/.env ignored, không log secret. TargetUserId/customerId resolve qua login user QA thực; không dùng4002 mock. Script dùng các API contract đã có, không đọc bảng module private.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Actual / mức chứng minh |
|---|---|
| QA role HTTP thật | `node scripts/qa-maker-checker-smoke.mjs`: exit0, login/OTP/CSRF hai actor riêng; ASSIGN_ROLE/REVOKE_ROLE/GRANT_PRIVILEGE/REVOKE_PRIVILEGE:428→verify→PENDING→self-deny403/409→checker APPLIED→replay cùng key/body đạt. Approval1–4; role AUDITOR và privilege CHECKER của qa-maker được thêm rồi thu hồi bằng cặp operation ngược. Approval5 limit REJECTED/replay đạt |
| QA limit HTTP thật | `node scripts/qa-maker-checker-smoke.mjs --limit-only`: exit0. Approval6 APPLIED/replay, customer GET limits200 có5000000.00/20000000.00; approval7 REJECTED với appliedAt null/replay. Đây là cấu hình QA tổng hợp đã áp thực, không phải policy production; giữ audit/approval records để đối chiếu |
| Focused FE | `node node_modules/vitest/vitest.mjs run src/features/approvals/v1 src/features/staff/v1/V1StaffWorkspace.test.tsx src/shared/api/client.test.ts --maxWorkers=1` exit0:75/75 tests,5/5 file;17:08:51 ngày03/12 Asia/Bangkok,140.22s. Log tests-run-03.log |
| Typecheck | `node node_modules/typescript/bin/tsc -b` exit0 |
| Lint/contract/format | `node node_modules/eslint/bin/eslint.js . --max-warnings=0`, `node scripts/check-api.mjs`, `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js` đều exit0 |
| Build | `node node_modules/vite/bin/vite.js build` exit0,17.88s; warning zod annotation và chunk>500kB. Production chứa workspace thật, không chứa selector/mock entry |
| Diff whitespace | `git diff --check` phạm vi thay đổi đạt |
| Full regression |376/376 ở run-02 là baseline trước nối thật; không ghi là full suite mới. Chạy focused75 ca theo thay đổi route/model và các gate trên |
| Browser | Vite development API5178 (mocks=false, proxy18090) chạy, IAB hiển thị login v1 thật. Browser critical maker→checker chưa chạy vì browser chưa có phiên QA; HTTP client smoke không chia cookie với browser. Cần đăng nhập QA trong tab để tiếp tục, không gán mock browser run-02 cho API thật |

Không kiểm lại toàn bộ BE invariant/race/audit trong lượt này; tham chiếu BE-INT-09 chỉ là evidence nguồn. Không coi HTTP smoke là xác minh cookie/browser/ownership toàn bộ.

## 5. Tài liệu và review

DECISIONS, readiness, roadmap, FE-05/08, STAFF-LIMIT/ADMIN-ROLES/STAFF-APPROVAL-DETAIL, guide và tracker đã đồng bộ. Working tree dirty192 dòng sau thay đổi, chưa commit/push/merge; giữ thay đổi có sẵn. UI chờ chốt tổng thể, integration review và merge riêng; không thay invariant BE bằng MSW.

## 6. Kết quả lần chạy

Đang kiểm chứng tích hợp: code nối thật + HTTP QA và checks đạt. Còn browser critical flow đăng nhập maker/checker và review kỹ thuật; UI duyệt tổng thể sau theo người điều hành. API thật không còn bị gate UI riêng chặn. Task cha M6/FET-09/12/13 và merge chưa đóng. Trang thật để tiếp tục: http://127.0.0.1:5178/login, sau đăng nhập mở menu Tạo và duyệt thay đổi.

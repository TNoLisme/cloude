# Phiếu chạy task P2 — Maker–checker / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 03/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-05-01/02, FE-08-01, M6 / P2 UI-MOCK v1 |
| FE SHA / working tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty 179 dòng porcelain trước lượt chạy, gồm FE/BE/common và run-01; 190 dòng sau bổ sung P2/evidence, chưa commit; không gán kết quả mới cho HEAD |
| BE / môi trường | Không áp dụng — mock; API thật giữ gate duyệt UI |
| Contract | OpenAPI v1.3.0 working tree; SHA256 40530CBF8933A46EAF112FE3A0B0B7EF1650AF9BE56F998A818501A90A5D010D; common 07 §5.6/6.5/8.5/8.8; Modules contract §12.1 |
| Mức chứng minh | Đang triển khai; cập nhật kết quả checks thật sau |
| Nguồn | README/tracker, readiness management/22, roadmap/lifecycle/template; FE-05/08, standards 01–05, design STAFF-LIMIT/APPROVAL/ADMIN-ROLES; common SRS FR-033/050/051, AC-028, security §5, Modules contract §12.1, YAML proposal/decision/challenge schemas |
| Phạm vi được phép | Người điều hành trong chat 03/12/2026: “tôi đồng ý với đề xuất của bạn hãy thực hiện” — đồng ý toàn bộ 5 đề xuất trả lời ngay trước đó; UI/mock trước, API thật sau duyệt UI |

## 2. Kiểm tra sẵn sàng / quyết định thực tế

| Câu hỏi | Chốt FE qua chat 03/12/2026 | Phạm vi tiếp tục |
|---|---|---|
| Q1 | Exact targetUserId từ danh sách QA được cấp, review rõ ID/thay đổi; production lookup còn mở | Role/privilege form UI/mock |
| Q2 | Limit maker Operations/Admin; role maker Admin; checker theo loại + CHECKER, khác maker và target role; BE kiểm mỗi request; 403 khóa/xóa dữ liệu | Policy/action UI/mock; không sửa permission DTO |
| Q3 | Retry thủ công tối đa 3 lần/15 phút, immutable key/body memory; 428 continuation không tính retry; Retry-After; unknown không tự đổi key; reload đối chiếu và xác nhận, guard đa tab chỉ lưu cờ | Controller/guard/UI/MSW |
| Q4 | Đích 409 ROLE_CONFLICT theo common/OpenAPI, generic 403 deny | FE mapping; BE/Security đồng bộ mâu thuẫn còn mở, không ghi owner đã duyệt |
| Q5 | Money/schema, >0 và perTransaction <= daily; trần do BE, QA policy chỉ demo | Limit form UI/mock; policy production BA/BE còn mở |

Không diễn giải chốt FE thành nghiệm thu UI, xác nhận Security/BA/BE hoặc cho phép merge.

## 3. Thay đổi và kịch bản

Đã triển khai preview v1 riêng chỉ bật dev/mock qua `/?makerCheckerPreview=v1`: model/schema/policy, controller, guard và workspace tại `features/approvals/v1`; MSW/actor/scenario tại `mocks/maker-checker-handlers.ts`, entry `MakerCheckerPreview.tsx`. Shared API client nhận option UUID `stepUpChallengeId`, gửi X-Step-Up-Challenge; không tác động consumer không dùng option. Approval read schema tái dùng cho response writes. Không đổi YAML/generated hoặc mở mutation ở host API thật.

Form limit có customer/account/effectiveFrom/reason và Money/quan hệ đã chốt. Role có 4 operation và exact target QA. Review trước gửi, khóa key/body, generic deny, 409 refetch, server status phân biệt PENDING/APPLIED/REJECTED. Review payload chỉ chọn declared fields và kiểm target mapping, không render arbitrary JSON/version. Web Locks giữ intent, localStorage chỉ có constant `pending`; lỗi/unknown/dispose giữ marker, terminal response hợp lệ mới tự clear; read + checkbox xác nhận để reset thủ công. Credential chỉ memory, xóa khỏi input khi verify. UI list lọc type/status/page, response scope actor; MSW là mô phỏng UI, không giả invariant/ledger/audit/security BE.

## 4. Đối chiếu hoàn thành

Commands từ frontend, Node `v22.14.0`; working tree chưa commit. Thời gian chạy 03/12/2026 Asia/Bangkok, gồm phiên tool bị thay giữa lượt; không gán log dở cho kết quả đạt.

| Kiểm tra | Kết quả thực tế |
|---|---|
| Controller/guard ban đầu | 17/17 đạt: `node node_modules/vitest/vitest.mjs run src/features/approvals/v1/controller.test.ts src/features/approvals/v1/guard.test.ts --maxWorkers=1`; sau đó bổ sung hardening/verify Retry-After |
| Focused component/shared lần đầu | 51 pass/1 fail do assertion dùng getByLabelText cho ô OTP đã biến mất. Đổi sang queryByLabelText, không nới hành vi; lượt sau component 5/5 đạt |
| Lint toàn FE | `node node_modules/eslint/bin/eslint.js . --max-warnings=0` exit 0 |
| Typecheck | `node node_modules/typescript/bin/tsc -b` exit 0 |
| Generated API | `node scripts/check-api.mjs` exit 0, v1/v2 match YAML |
| Format toàn FE | `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js` exit 0 |
| Build production | `node node_modules/vite/bin/vite.js build` exit 0, 35.45s; warning annotation zod và chunk >500kB. Không có preview mock chunk trong output production |
| pnpm wrapper | `pnpm.cmd check` không chạy được gate: fallback dùng pnpm11/Node24 khác package pin, muốn install/purge modules và abort NO_TTY. Không chấp thuận purge/cài lại. Chi tiết `check-run-02.log`; gates chạy trực tiếp Node22 như trên |
| Full regression | `node node_modules/vitest/vitest.mjs run --maxWorkers=1` **exit 0: 53/53 file, 376/376 tests đạt**, bắt đầu 16:49:30 Asia/Bangkok ngày03/12, duration508.97s. P2 workspace5/controller16/guard2 đều đạt; log `tests-run-02-final.log`. Có stderr JSDOM getComputedStyle pseudo-element từ test khác, không coi console sạch. Lượt `tests-run-02.log` chưa có summary, phiên process không còn truy cập được; không lấy làm pass |
| Browser mock | IAB tại 127.0.0.1:5186: Admin A4001 tạo LIMIT_CHANGE2001, review→428→OTP→PENDING8100, không tự duyệt; đổi Admin B4003 đọc payload→review APPROVE→428→OTP→APPLIED, đúng maker/checker/time. DOM và screenshot thực đã quan sát; không lưu file screenshot |
| Responsive mock | Viewport 360/768/1440; client/scroll width lần lượt 345/345, 753/753, 1425/1425 (scrollbar 15px), không cuộn ngang. Đã reset viewport |
| Browser mock role bổ sung | Sau khởi động lại preview: Admin A nhập target4002, ASSIGN_ROLE OPERATIONS, review→428→OTP→PENDING. Label credential hiện rõ Mã xác thực; bản xem được giữ để review. Bốn operation và approve/reject đã kiểm qua controller/MSW, không gán cả bốn cho browser |
| Console | Có warning Ant Design5/React19 compatibility (ghi level error); không coi console sạch hoặc FET-14 hoàn thành |
| API/browser thật, invariant/2 phiên BE | Chưa chạy: chờ người dùng duyệt UI/mock, không thay bằng actor selector/mock |

## 5. Tài liệu và review

Đã đồng bộ DECISIONS, readiness management/22, FE-05/08, standards03/04, STAFF-LIMIT/ADMIN-ROLES/STAFF-APPROVAL-LIST/DETAIL, local guide và tracker. UI/mock chưa duyệt; API/browser/invariant thật và merge còn mở. Các thay đổi FE/BE/common có trước được giữ, không commit/push/merge.

## 6. Kết quả lần chạy

Chờ review UI/mock: đã triển khai toàn bộ 5 quyết định; lint/typecheck/API generated/format/build và full regression376/376 đạt; browser mock limit A→B→APPLIED, role proposal→PENDING, responsive360/768/1440 đã quan sát. `git diff --check` đạt. Preview5186 đã khởi động lại và HTTP200, browser được giữ cho người dùng xem. Production lookup, numeric policy BA/BE và Security đồng bộ mã lỗi không tự đóng. FET-09/12/13 tổng và task cha M6 giữ mở; bước tiếp được phép là review/chỉnh UI, sau duyệt mới tích hợp API thật. Không commit/push/merge.

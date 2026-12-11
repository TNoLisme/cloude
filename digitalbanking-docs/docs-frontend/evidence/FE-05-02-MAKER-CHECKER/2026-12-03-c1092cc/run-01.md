# Phiếu chạy task FE-05-02-MAKER-CHECKER / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 03/12/2026, Asia/Bangkok / Codex |
| Task cha / con | P2 — Maker–checker; FE-05-01/02, FE-08-01, FE-REL-V1-M6 |
| FE SHA / working tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty trước lượt chạy (174 dòng porcelain, nhiều thay đổi FE/BE/common có sẵn); kết quả mới thuộc working tree chưa commit |
| BE SHA / môi trường | Cùng repo nền c1092cc, BE dirty; chưa chạy API thật |
| Contract | OpenAPI v1.3.0 working tree; SHA256 40530CBF8933A46EAF112FE3A0B0B7EF1650AF9BE56F998A818501A90A5D010D; ApprovalSummary/ApprovalDetail, listApprovals/getApproval |
| Mức chứng minh | Đọc source; kết quả kiểm tra cập nhật bên dưới |
| Nguồn đã đọc | AGENTS.md; README FE; tracker/GAP-03/07/08; roadmap/lifecycle/template; FE-05/08; standards 01–05; STAFF-LIMIT, STAFF-APPROVAL-DETAIL, ADMIN-ROLES; common SRS FR-033/050/051, AC-028; common 07 §5.6/7.2.14/8.5/8.8; security §5; Modules contract §12.1; YAML ApprovalSummary/Detail; báo cáo đọc audit-E2E ngày 02/12 |
| Phạm vi được phép | Chat 03/12/2026: “thực hiện **P2 — Maker–checker**”. Không suy ra quyết định đóng GAP hoặc duyệt UI/API/merge |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Metadata detail | YAML có checker, decidedAt, appliedAt, decisionNote; UI v1 còn thiếu | Yêu cầu P2 trong chat 03/12 | Có, phần đọc độc lập |
| GAP-03 — nguồn targetUserId | FE-08 §3/12, tracker: chưa có search user. Cần chọn nguồn được duyệt, không tự dùng fixture hoặc cho nhập ID như quyết định nghiệp vụ | Chờ người phụ trách FE | Chưa mở role proposal |
| GAP-07 — policy action | M4 chỉ chốt read-only; UserSummary không có permission. Cần chốt role/privilege hiển thị và phản ứng khi quyền đổi cho write | Chờ người phụ trách FE | Chưa mở nút quyết định |
| GAP-08 — retry admin | Common 07 §5.6 đã có server idempotency/binding; standards API-RETRY-01/M5 và tracker vẫn giữ FE admin riêng. Cần chốt ngân sách/cách retry, unknown/reload và lifecycle intent; không dùng mặc định M5 | Chờ người phụ trách FE | Chưa mở mutation/controller/mock POST |
| Mâu thuẫn self-approve | Security §5.3/SEC-CHK-05 ghi 403 MAKER_CHECKER_VIOLATION; 07 §8.8/OpenAPI dùng 409 ROLE_CONFLICT. Cần owner đồng bộ nguồn và chọn mapping đích | Chưa có xác nhận owner | Ghi câu hỏi, không tự sửa security/contract |
| OI-API-05 | Trần policy hạn mức còn cần BA/BE; không lấy default customer hoặc fixture làm trần maker | Chưa có quyết định mới | Không tự thêm giới hạn numeric |

Đã hỏi người điều hành trong chat; không gửi thông điệp tới BE/BA/Security. Các xác nhận chuyên môn còn mở.

## 3. Thay đổi và kịch bản

Đã bổ sung maker/checker kèm ID, thời điểm quyết định/áp dụng, ghi chú; null/missing hiển thị “—”. Thêm GET refresh exact approvalId, không hiển thị metadata cũ sau refetch lỗi/403. Giữ payload/result object tự do không render và mutation khóa. Không tạo handler nghiệp vụ mới. Tests dùng fetcher tổng hợp tiêm vào client, không gọi BE.

## 4. Đối chiếu hoàn thành

Lệnh từ `digitalbanking-frontend`, Node v22.14.0, ngày 03/12/2026 khoảng 13:45–13:49 Asia/Bangkok, working tree dirty:

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Command |
|---|---|---|---|---|
| Metadata, null/missing, trạng thái | Không suy ra APPLIED; không lộ payload/result; không ghi | 5 status và refresh mất quyền được kiểm; 22 workspace + 2 adapter tests đạt | Pass mức component/adapter | `node node_modules/vitest/vitest.mjs run src/features/staff/v1/V1StaffWorkspace.test.tsx src/features/approvals/v2/approval-api.test.ts --maxWorkers=1` — 24/24, 97.29s |
| Typecheck | Types hợp lệ | Exit 0 | Pass | `node node_modules/typescript/bin/tsc -b` |
| Lint file thay đổi | Không warning | Exit 0 | Pass | `node node_modules/eslint/bin/eslint.js src/features/staff/v1/V1StaffWorkspace.tsx src/features/staff/v1/V1StaffWorkspace.test.tsx --max-warnings=0` |
| Generated contract | v1/v2 match YAML | Exit 0 | Pass | `node scripts/check-api.mjs` |
| Format file thay đổi | Prettier đạt | Exit 0 | Pass | `node node_modules/prettier/bin/prettier.cjs --check src/features/staff/v1/V1StaffWorkspace.tsx src/features/staff/v1/V1StaffWorkspace.test.tsx` |
| Build sau typecheck | Bundle sinh được | Exit 0, 18.37s; cảnh báo annotation zod và chunk >500kB | Pass có warning | `node node_modules/vite/bin/vite.js build` |
| Whitespace | Không lỗi diff | Exit 0, chỉ cảnh báo LF/CRLF | Pass | `git diff --check` từ root |
| Full suite / toàn repo lint/format | Regression đầy đủ | Chưa chạy; phần thay đổi độc lập nhỏ, mutation chờ quyết định; không coi focused checks thay full release gate | Chưa chạy | — |
| FET-09/12/13 đầy đủ, API/browser | Maker tạo, checker khác maker, step-up/replay/race/apply thật | Chưa mở mutation; chưa chạy API/browser | Blocked/Chưa chạy | Câu hỏi mục 2 và management/22 |

## 5. Tài liệu và review

Feature/design/tracker/DECISIONS được đồng bộ trong lượt này. Chưa duyệt UI, chưa có API/browser evidence mới, chưa review PR hoặc xác nhận merge.

## 6. Kết quả lần chạy

Phần metadata read-only đã triển khai và focused checks đạt; phần mutation bị chặn bởi các quyết định ở mục 2, đã hỏi người điều hành nhưng chưa có phản hồi lúc ghi kết quả. Readiness kèm phương án cụ thể tại `management/22-p2-maker-checker-readiness.md`, chưa phương án nào được ghi là đã duyệt. Chưa mở server preview/browser demo mới, chưa commit/push/merge. FET-09/12/13 đầy đủ và task cha tiếp tục mở. Bước tiếp: người phụ trách FE chốt P2-Q1..Q5; không tự mặc định budget M5, nguồn user hoặc owner approval.

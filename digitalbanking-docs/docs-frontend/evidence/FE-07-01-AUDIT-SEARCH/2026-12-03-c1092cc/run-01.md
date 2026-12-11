# Phiếu chạy task FE-07-01-AUDIT-SEARCH / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 03/12/2026 Asia/Bangkok — Codex |
| Task cha / con | FE-07-01 / FE-07-01-AUDIT-SEARCH |
| FE SHA / working tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty từ trước, nhiều thay đổi FE/BE/docs và file chưa track của các task khác; chưa commit |
| BE / môi trường | Không chạy BE; MSW tổng hợp |
| Contract | v1 1.3.0; SHA256 40530CBF8933A46EAF112FE3A0B0B7EF1650AF9BE56F998A818501A90A5D010D |
| Mức chứng minh | Đọc source / đang triển khai Mock |
| Nguồn đã đọc | AGENTS; README FE; tracker FE-07/GAP-07/12; roadmap; lifecycle/template; FE-07; STAFF-AUDIT; standards 03/04/05, UI timezone; common 07 §8.6; security AUDIT_READ/EXPORT; Modules contract phần Audit; YAML searchAudit/getAuditRecord/exportAudit; phiếu audit-E2E 02/12 |
| Phạm vi được phép | Chat 03/12/2026: “**P1 — Audit search** thực hiện task này”. Bổ sung tìm kiếm/metadata v1 theo contract; giữ review/integration mở |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ và ảnh hưởng | Quyết định | Tiếp tục |
|---|---|---|---|
| Bộ lọc/quyền đọc | common 07 §8.6/YAML và policy M4 đã có | Không có quyết định nghiệp vụ mới | Có, UI/MSW |
| GAP-07/12, BE audit bền/retention | Runtime/invariant và mở rộng export còn mở | Không tự đóng từ mock | Giữ mở |

## 3. Thay đổi và kịch bản

Tách AuditRead sang src/features/audit/v1/AuditSearch.tsx; v1 adapter riêng audit-search-api.ts giữ v2 preview. Đủ filter YAML, UTC rõ inclusive/exclusive, validation ID/Reference/length/range; draft/applied tách nhau, reset page khi filter/size đổi; asOf và metadata actor/entity/correlation. Detail thêm recordedAt/requestId/hash-chain fields; không render raw state/clientInfo. Export chụp filter đã áp dụng, dùng chung validation, bỏ phân trang. Dữ liệu tổng hợp; MSW onUnhandledRequest=error, không fallback BE. Filter chỉ memory, không persist URL/storage. Không commit/push/merge.

Màn v1: /staff/audit sau đăng nhập staff (không khởi chạy/kiểm browser trong lượt này). Test: AuditSearch.test.tsx; fixture ID 7001, actor 9007199254740993, reference TXN20261203ABCDEFGH. Không có URL preview đã xác minh.

## 4. Đối chiếu hoàn thành

Các lệnh từ C:/project/cloude/digitalbanking-frontend, Node thực tế C:/Program Files/nodejs/node.exe v22.14.0. Source local dirty, chưa thuộc HEAD.

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| FET-11 subset search/detail/export | Filter combined, ID lớn, UTC, page/size/reset, applied snapshot, empty, 403/404/503, raw-state allowlist | 17/17 search tests đạt, duration 53.39s, bắt đầu 02:02:30 Asia/Bangkok | Pass FE/MSW | search-final.log; node node_modules/vitest/vitest.mjs run src/features/audit/v1/AuditSearch.test.tsx --maxWorkers=1 |
| Workspace/export regression | Không hỏng export/quyền staff và fraud | Workspace 16/16 + export adapter 6/6 ở targeted.log | Pass subset | node node_modules/vitest/vitest.mjs run src/features/audit/v1/AuditSearch.test.tsx src/features/audit/v1/audit-export.test.ts src/features/staff/v1/V1StaffWorkspace.test.tsx --maxWorkers=1 |
| API/browser/invariant | FET-11/13/14 runtime, keyboard/viewport/cache/isolation, audit bền/tamper | Chưa chạy | Chưa chạy | Cần review UI và gate integration riêng |

Lượt targeted đầu 34/37: 3 test lỗi fixture thiếu X-Correlation-ID header, đã sửa. Lượt search-tests.log 11/15: thêm hai test sai vị trí lồng trong test chính; đã chuyển về top-level. search-final.log xác minh bản test sửa đạt 17/17. Không che các lượt lỗi. Lệnh pnpm đầu tiên thất bại do PATH dùng pnpm11/Node24, abort trước install do không TTY; chuyển sang CLI package bằng Node22 có sẵn, không sửa dependency/lockfile. JSDOM có warning getComputedStyle pseudo-element khi mở modal, không là browser evidence.

## 5. Tài liệu và review

Đã đồng bộ FE-07, STAFF-AUDIT, local guide, tracker và DECISIONS theo nguyên yêu cầu chat. Chưa review UI/PR, API/browser hoặc xác nhận merge. GAP-07/12, retention/legal hold và BE audit bền vẫn mở.

## 6. Kết quả lần chạy

Đã triển khai FE và MSW; chờ review UI/mock. Audit search 17/17 đạt, static gates đạt; full regression 346/347 với một timeout M5 ngoài phạm vi. Chưa đủ FE-TEST-03 cho task cha; chưa API/browser hoặc review PR/UI, chưa merge. Bước tiếp được phép: review UI và kiểm tra regression timing; chỉ mở integration sau duyệt theo gate riêng.

### Gate và regression bổ sung

- gates.jsonl ghi exit code 0 cho typecheck, lint, api-check v1/v2, format và build, Node22, 02:04–02:05 Asia/Bangkok. Build có warning chunk >500kB và annotation Zod.
- Full đầu: node node_modules/vitest/vitest.mjs run --maxWorkers=2, 343/345 đạt, 49/50 files, 375.39s, bắt đầu 02:01:20. Lượt này bắt đầu trước khi hoàn tất sửa test setup; hai lỗi thuộc AuditSearch (nested test và chờ fixture mặc định 1s). Không gán kết quả đó cho bản test cuối. Sau đó chuyển test mới về top-level, và dùng timeout 5s cho bước đợi trang MSW thay vì 1s; không thêm sleep hoặc đổi nghiệp vụ. Bộ search cuối có 17 test; full sau sửa sẽ có 347 test.

- Full bản test cuối: node node_modules/vitest/vitest.mjs run --maxWorkers=2: **346/347 đạt**, **49/50 files**, duration 296.89s, bắt đầu 02:06:22 Asia/Bangkok. AuditSearch **17/17 đạt trong full suite**. Một lỗi duy nhất: V1CustomerDashboard.test.tsx > reviews and submits the integrated M5 form once and shows an authoritative receipt: timeout 20000ms. Không đổi logic hoặc timeout của test M5. regression-final.log giữ nguyên kết quả Fail, chưa coi gate full sạch.
- git diff --check cho source Audit/Workspace và feature/design: exit0, chỉ warning chuyển LF/CRLF ở tài liệu. working-tree.txt lưu trạng thái cuối theo phạm vi; không reset/ghi đè thay đổi task khác.

### Kiểm lại M5 và bàn giao

node node_modules/vitest/vitest.mjs run src/features/accounts/v1/V1CustomerDashboard.test.tsx --maxWorkers=1: **6/6 đạt**, duration 60.24s, bắt đầu 02:11:17 Asia/Bangkok. Ca integrated M5 đạt 17495ms trong lượt riêng; không tăng timeout hoặc sửa code/test M5. Lỗi full không tái lập ở subset; vẫn giữ full 346/347, theo dõi timing khi gate tiếp theo. Không chạy thêm full vì chưa có thay đổi production hoặc lỗi mới cần giải quyết trong Audit.

Trạng thái cuối: FE/UI + MSW triển khai đạt, **chờ review UI/mock**, API/browser/PR/merge còn mở. Static gates và subset đạt; full suite còn một timeout đã ghi, không tuyên bố toàn bộ gate Pass. Không commit/push/merge.

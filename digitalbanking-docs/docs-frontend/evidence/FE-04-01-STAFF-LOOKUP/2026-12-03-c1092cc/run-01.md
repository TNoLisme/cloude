# Phiếu chạy task FE-04-01-STAFF-LOOKUP / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 03/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-04-01, liên quan FE-06-01 / P1 — Staff tra cứu |
| FE SHA / working tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty, nhiều FE/BE/docs tracked và untracked có trước; thay đổi lần này chưa commit |
| BE SHA / môi trường | Không chạy BE; dùng API client thật với MSW test dữ liệu tổng hợp |
| Contract | OpenAPI v1 local 1.3.0; SHA256 40530CBF8933A46EAF112FE3A0B0B7EF1650AF9BE56F998A818501A90A5D010D |
| Mức chứng minh | Đọc source; FE component/contract/MSW; chưa API/browser thật |
| Nguồn đã đọc | AGENTS; FE README; tracker FE-04-01/FE-06-01/GAP-03/07 và audit 02/12; roadmap/lifecycle/template; FE-04/06; standards 01–05; STAFF-TX/OPS-CUSTOMER/shared navigation; BRD BR-018/019/030, SRS UC-004/009/FR-027–030/039–040; common 07 §3.4–3.6/8.2.3/8.4; security ACCOUNT_READ/TRANSACTION_READ; Modules contract §1–3, public HTTP boundary; YAML listTransactions/getTransaction/getAccount |
| Phạm vi được phép | User chat 03/12/2026: “thực hiện **P1 — Staff tra cứu**”; thực hiện lookup chỉ đọc theo contract đã có, thiếu staff transaction lookup/account-detail entry theo audit |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Staff scope/read | 07 §3.4–3.6/8.4: Operations/Admin/Auditor TRANSACTION_READ, scope toàn ngân hàng; account ACCOUNT_READ | User yêu cầu P1 trong chat 03/12; không thêm role/permission/field mới | Có, read filter/reference/account detail |
| GAP-03 phone search | Không có search operation, đã chốt exact ID trước | Không có quyết định contract mới trong chat | Không làm phần search; exact ID độc lập tiếp tục |
| Auditor customer profile | Seed/matrix không cấp CUSTOMER_READ; GAP-07 còn phần owner review | Giữ lát đọc đã chốt trước; không tự ghi Security/BA phê duyệt | Account/transaction có căn cứ; không gọi customer profile cho Auditor |
| UI/API/merge gate | Yêu cầu task không tự duyệt UI hoặc merge | Chưa có duyệt UI mới/merge cụ thể | Làm UI + MSW; API/browser/review còn mở |

## 3. Thay đổi và kịch bản

- `StaffLookup.tsx`, `StaffLookup.module.css`, `staff-lookup-api.ts`: list/detail transaction, form reference, filter customer/account/status/direction/from/to/min/max/page, account detail và link history. Query chỉ allowlist, page0/size20/default sort; direction bắt buộc accountId; ISO giữ offset; Money BigInt. URL giữ filter/page khi back. List rỗng và lỗi có thông báo an toàn; lỗi 403/404 không retry, không render data cũ khi query lỗi. Account owner theo v1 không cần fullName.
- `V1StaffWorkspace.tsx`: menu + direct route theo policy; account list có link detail. `feature-policy.ts`: public canReadStaffTransactions. `AuthFlow.tsx`: allowlist list/detail mới chỉ trong host v1. Dùng client staff của host, prefix cache staff-v1/user/roles; cancellation và callbacks hiện có. Không thêm client/session riêng.
- `history-read-api.ts`/`customer-read-api.ts`: export projection schema v1 cho consumer staff; customer behavior giữ nguyên.
- `StaffLookup.test.tsx`: 13 test với MSW strict `onUnhandledRequest: error`; synthetic IDs/ref/time và Money lớn; ba role, filter/page/detail/back, masked account + projection owner, empty, 403/404, invalid direct URL, mixed CUSTOMER role, precision/UTC/allowlist. Không dùng dữ liệu thật; không thêm MSW runtime handler hoặc fallback BE.
- Cách mở: host v1 `dev:api`, staff có quyền → menu Tra soát giao dịch hoặc Tra cứu tài khoản; danh sách account customer có link detail. URL đang chạy và browser chưa kiểm trong lượt này; hướng dẫn không là evidence runtime.

## 4. Đối chiếu hoàn thành

Các lệnh dưới chạy tại `C:/project/cloude/digitalbanking-frontend`, Node 22.14.0, ngày 03/12/2026 khoảng 01:07–01:15 Asia/Bangkok. Kết quả cuối và logs bổ sung phía dưới.

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence / command |
|---|---|---|---|---|
| FET-08/03/10/13 subset | List/filter/page/detail/readonly; account owner/masking; direct URL policy | 13 test mới đạt trong full suite; không chứng minh quyền BE thật | Pass FE/MSW | `node node_modules/vitest/vitest.mjs run`; StaffLookup.test.tsx |
| Lượt targeted ban đầu | Staff + adapters regression | 34/35; một assertion đòi 1 text trong khi 2 balances cùng giá trị; sửa findAllByText/length2 | Fail ban đầu, đã sửa test | `node node_modules/vitest/vitest.mjs run src/features/staff/v1/StaffLookup.test.tsx src/features/staff/v1/V1StaffWorkspace.test.tsx src/features/history/v1/history-read-api.test.ts src/features/accounts/v1/customer-read-api.test.ts` |
| Full suite lần đầu | FE regression | 322 pass/4 fail, 49 files; CustomerPreview 1 timeout, V1CustomerDashboard 2 timeout, AuthPreview không tìm thấy heading; không sửa nghiệp vụ theo các lỗi này | Fail, đang kiểm lại bounded workers | `node node_modules/vitest/vitest.mjs run` |
| Lint | Không lỗi/warning ESLint | Exit 0, log rỗng | Pass | `node node_modules/eslint/bin/eslint.js . --max-warnings=0` |
| Typecheck | TS strict | Exit 0, log rỗng | Pass | `node node_modules/typescript/bin/tsc -b` |
| DTO | Generated v1/v2 đúng YAML | Cả hai match | Pass | `node scripts/check-api.mjs` |
| Format | Source/scripts/config Prettier | All matched files use Prettier code style | Pass | `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js` |
| Build | TSC + Vite | TSC pass; Vite exit0, 3523 modules; chunk >500kB và annotation Zod warnings | Pass có warning | `node node_modules/vite/bin/vite.js build` sau TSC ở trên |
| API/browser FET-08/10/13/14 | Scope server, reload/deep link, cache/403, viewport/keyboard | Chưa chạy; cần môi trường API và review UI trước integration | Chưa chạy | Không có ảnh hoặc phê duyệt giả |

Lần sửa đầu shell dùng sai đường dẫn lặp `digitalbanking-frontend` trong cwd frontend, không ghi được file; đã chạy lại với `src/...` thành công. Không gán kết quả lint/build cho commit HEAD chưa chứa thay đổi.

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature/design/guide | FE-04, FE-06, STAFF-TX, OPS-CUSTOMER, shared navigation và local guide đã đồng bộ |
| Tracker / GAP | Thêm dòng FE-04-01-STAFF-LOOKUP, liên kết phiếu; GAP-03/07 và task cha giữ mở |
| Quyết định | DECISIONS.md ghi nguyên yêu cầu người dùng và ranh giới read đã có; không chốt contract mới |
| Review UI người dùng | Chưa duyệt |
| API/PR/merge | Chưa có; không commit/push/merge |

## 6. Kết quả lần chạy

UI/read code đã triển khai, test MSW mới đạt. Kiểm lại full suite theo tải giới hạn trước khi chốt gate FE. API/browser thật và review UI còn mở; không đánh dấu task cha Hoàn thành hoặc nghiệm thu BE security/ownership/ledger từ mock. Bước tiếp theo được phép: hoàn tất checks/docs và trình UI để review; integration theo gate riêng sau duyệt.

### Kết quả bổ sung sau regression

- `node node_modules/vitest/vitest.mjs run --maxWorkers=2`: **329/330 đạt, 48/49 files đạt**, 298.82s, bắt đầu 01:13:04 Asia/Bangkok. Test lỗi duy nhất: `V1StaffWorkspace.test.tsx > reconciles review HTTP 409 using exact reference without replay`, không tìm thấy nút `#91` trong thời gian chờ. 17 test StaffLookup đạt trong chính lượt full này. Các lỗi customer/preview ở lượt mặc định không tái lập trong lượt bounded. Không sửa Fraud Review hoặc tăng timeout để che lỗi; full regression gate chưa sạch.
- `node node_modules/vitest/vitest.mjs run src/features/staff/v1/StaffLookup.test.tsx --maxWorkers=1`: **17/17 đạt**, 23.20s, bắt đầu 01:14:37; có thêm 4 test deep link list/detail transactions/accounts sau bootstrap qua createV1Session và auth host thực.
- Sau bổ sung test deep link: lint file test exit0, `tsc -b` exit0, format file test exit0. Không đổi production code sau lượt build. `git diff --check` phạm vi source mới/sửa không có whitespace error.
- Logs `.log` trong thư mục evidence giữ output thật gồm cả lượt lỗi, không gán full gate Pass từ các kết quả subset. Một lần full có 326 test trước khi thêm 4 test deep link; lần bounded có 330 test.

### Bàn giao lần chạy / 03/12/2026 khoảng 01:20 Asia/Bangkok

`node node_modules/vitest/vitest.mjs run src/features/staff/v1/V1StaffWorkspace.test.tsx --maxWorkers=1` đạt **16/16**, 93.18s, bắt đầu 01:17:29; ca Fraud Review 409 đạt khi chạy riêng workspace. Không thay source/test Fraud Review trong lượt P1. Kết quả cho thấy lỗi ở lượt full không tái lập trong kiểm lại subset; không thay kết quả lịch sử full 329/330 thành Pass.

Trạng thái: **Đã triển khai phần FE, 17/17 Staff lookup và 16/16 workspace regression đạt; full regression từng lỗi timing, API/browser và review UI còn mở**. Static gates/typecheck/DTO/format/build đạt. Cần giữ mục regression timing trong lần gate tiếp theo; chưa đủ FE-TEST-03 cho task cha. Chưa commit/push/merge; working tree vẫn dirty với thay đổi có trước và lần này. Không tạo ảnh screenshot hoặc ghi approval. Các `.tmp.log` riêng lượt này ở frontend được dọn sau khi sao chép vào evidence; giữ nguyên log có trước của task khác.

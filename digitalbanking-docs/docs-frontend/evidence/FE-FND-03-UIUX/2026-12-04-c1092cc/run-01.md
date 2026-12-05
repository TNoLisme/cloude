# Phiếu chạy FE-FND-03-UIUX / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 04/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-FND-03, FE-REL-02 / FE-FND-03-UIUX |
| FE SHA / working tree | `c1092cc9a42cec2896980ddcb3c55aacc10a8280`, `codex/fe-be-v1-integration`; dirty trước task, 193 entries; kiểm chứng working tree, không gán thay đổi vào SHA nền |
| BE / môi trường | Không thay BE; kiểm UI bằng dữ liệu tổng hợp/test/mock |
| Contract | OpenAPI v1.3.0; SHA256 `40530CBF8933A46EAF112FE3A0B0B7EF1650AF9BE56F998A818501A90A5D010D`; không đổi endpoint/payload/permission/TTL/key/retry |
| Mức chứng minh | Source, component/controller/MSW tests, production artifact và browser mock subset; chưa API thật hoặc full browser critical flow |
| Nguồn | FE README/tracker/roadmap/lifecycle/template; standards 01–05; FE-01/02/03; design shared foundation/layout và AUTH-LOGIN/CHALLENGE, CUST-HOME/TRANSFER/RESULT, staff; common SRS NFR-028/029, API 07/passcode, Security 04, Modules 05, OpenAPI; ADR-001; UI/UX Pro Max SKILL.md + quick-reference; review UXR-01..08 |
| Phạm vi | User chat 04/12/2026: “thực hiện các đề xuất trên, hãy ghi lại tài liệu rõ ràng”. Cho triển khai UXR-01..08 của [review](../../FE-FND-03-UIUX-REVIEW/2026-12-04-c1092cc/review.md), đo trước tối ưu hiệu năng, không ghi duyệt UI cuối/merge |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ | Quyết định / nguồn | Có tiếp tục? |
|---|---|---|---|
| UI library / tokens | ADR-001 giữ AntD/RHF/Zod; giữ palette hiện có, điều chỉnh focus/nav theo UXR | User yêu cầu triển khai trên trong chat 04/12 | Có, không đổi thư viện hoặc baseline nghiệp vụ |
| Security / contract | Secret xóa theo FE-SEC-03; cooldown, double-submit, capability, binding không thay | Không có quyết định BE/Security mới | Có, chỉ lớp trình bày |
| Skill catalog | Python alias đã lỗi trong review trước; dùng checklist tĩnh | Không cài Python/dependency | Có |
| Gate UI/integration/merge | Không tự coi yêu cầu code là duyệt kết quả | Chờ review UI sau triển khai | Có triển khai/checks; không merge/push |

## 3. Thay đổi và kịch bản

Đã triển khai tám nhóm UXR-01..08. Bảng file/hành vi/điều kiện giữ nguyên nằm trong [kế hoạch và truy vết](../../../management/23-uiux-improvements.md). Các nhóm gồm feedback và readiness cho form; navigation/skip link; focus theo route/bước; token dùng chung CSS/AntD; dashboard với hai hướng giao dịch có nhãn; pending/empty/refetch/cooldown; responsive/focus/contrast; đo bundle và lazy load theo role. Không đổi thư viện, lockfile, backend hoặc OpenAPI.

Dev mock preview chạy bằng `node node_modules/vite/bin/vite.js --mode mock --host 127.0.0.1 --port 5191 --strictPort` trong `digitalbanking-frontend`. Mở `http://127.0.0.1:5191/customer?uiuxPreview=v1`; các URL login/staff/passcode/transfer và trạng thái empty/slow ở tài liệu truy vết. Host chỉ hoạt động khi DEV + VITE_ENABLE_MOCKS=true, dữ liệu tổng hợp, API thiếu handler báo lỗi. Không có handler gửi tiền trong host này; browser chỉ tới review rồi quay lại sửa, không confirm transfer. Router bỏ query khi điều hướng nên reload cần thêm lại query preview.

Đã thêm test CooldownNotice và FeatureBoundary, bổ sung invalid-submit/focus/aria cho passcode và customer/staff navigation. Trong các test cũ, đổi role menu button sang link theo markup mới và giảm polling expensive role queries bằng cách chờ text trong h1 rồi vẫn kiểm role ở chỗ cần thiết. Tách test transfer dài thành hai ca validation/review và submit/receipt, giữ coverage các boundary và double-submit. Không tăng testTimeout, không xóa assertion nghiệp vụ hoặc dùng mock chốt GAP.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| UXR-01..07, FET-01/02/04/14 liên quan | Form/nav/focus/tokens/home/state/mobile rõ hơn, giữ contract/secret và quyền | Đã triển khai; component tests và browser subset có kết quả; UI cuối chưa duyệt | Đạt phần triển khai, chờ acceptance | [Truy vết](../../../management/23-uiux-improvements.md), [browser](browser.md), các log test bên dưới |
| UXR-08 | Đo trước/sau, tách tải có recovery | Entry trước tách tải khoảng 1.193,39 kB / gzip 373,90 kB; sau: entry+auth+static imports đệ quy 891.439 bytes / gzip 286.026 bytes, giảm khoảng 25,3% / 23,5%; customer/staff lazy, có Suspense/error recovery | Pass artifact; chưa CWV/network measurement | [Trước](build-before-direct.log), [sau](build-delivery.log), [đo closure](bundle-delivery.log) |
| lint/typecheck/format bản cuối | Lệnh tương đương package checks với dependency có sẵn | Cả ba exit0 sau lần sửa source/test cuối; metadata có command và UTC timestamp | Pass | [delivery-results.json](delivery-results.json), [lint](lint-delivery.log), [typecheck](typecheck-final.log), [format](format-delivery.log) |
| API/build/bundle bản cuối | Generated types khớp, production build và số đo thật | Cả ba exit0 lúc 16:20 Asia/Bangkok; bundle closure giữ nguyên 891.439 bytes / gzip 286.026 bytes | Pass | [post-check-results.json](post-check-results.json), [API](api-delivery.log), [build](build-delivery.log), [bundle](bundle-delivery.log) |
| Production mock guard | Không cho production bật mock | Build với VITE_ENABLE_MOCKS=true trả nonzero và thông báo Production build cannot enable mocks | Pass expected rejection | [production-mock-guard.log](production-mock-guard.log) |
| Full regression cuối | Toàn bộ suite cùng lượt đạt | **55/55 files, 382/382 tests pass**, 482,03s, maxWorkers=1; bắt đầu16:11:45 Asia/Bangkok | **Pass — UIUX-TEST-01 đóng** | [tests-delivery.log](tests-delivery.log), [delivery-results.json](delivery-results.json) |
| Browser mock | Kiểm responsive, local validation, keyboard/focus | 360/768/1440; staff nav; passcode lỗi trống và zoom200%; transfer readiness→review→Tab→sửa/focus amount | Pass subset, chưa full flow | [browser.md](browser.md); ảnh thật do CUA hiển thị trong chat, không có screenshot file trong repo |
| Token / CSS | Nguồn chung và cặp màu dễ đọc | 14CSS:hex183→61, CSSvar5→253; nav7,94:1, active/focus5,66:1; marker preview không có trong production JS | Pass source/artifact subset | [static-review.json](static-review.json) |
| Source / tài liệu / whitespace | Đối chiếu đúng source đã kiểm, link mới tồn tại, diff không lỗi whitespace | 198 file source/scripts/config không đổi so với manifest; 28 docs có file targets hợp lệ; diff-check exit0 | Pass trong phạm vi công cụ | [source-verification.json](source-verification.json), [docs-check.json](docs-check.json), [diff-check.log](diff-check.log) |

### Lệnh và môi trường

Node `v22.14.0`, dependency đã có trong workspace. `pnpm build` qua shim kích hoạt install và dừng với `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`; không cài lại hoặc thay lockfile để né lỗi. Dùng trực tiếp local binaries, lần lượt từ `digitalbanking-frontend`:

```text
node node_modules/eslint/bin/eslint.js . --max-warnings=0
node node_modules/typescript/bin/tsc -b
node scripts/check-api.mjs
node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
node node_modules/vitest/vitest.mjs run --maxWorkers=1 --minWorkers=1
node node_modules/vite/bin/vite.js build
node scripts/audit-ui-bundle.mjs
```

`api-delivery.log` xác nhận generated v1/v2 khớp contract. Production vẫn có cảnh báo auth chunk lớn hơn 500 kB; không gọi đây là lỗi build, không tuyên bố đã đạt ngân sách mạng/CWV. Baseline bundle là log trước tách tải trong working tree của lần này, không phải build pristine của commit nền. So sánh dùng toàn bộ closure entry+auth+static imports, không chỉ entry 304 kB. [gate-results.json](gate-results.json) giữ lượt gate trước; [delivery-results.json](delivery-results.json) và [post-check-results.json](post-check-results.json) là kết quả bản cuối.

### Lịch sử test và defect còn mở

Giữ các log thất bại để truy vết, không thay bằng tổng số test đạt ở nhiều lượt:

| Log | Kết quả thực tế | Xử lý |
|---|---|---|
| [targeted-first.log](targeted-first.log) | 37/41 pass | Sửa query menu sang link và chờ staff data; ghi nhận timeout transfer |
| [tests-full.log](tests-full.log) | 378/380 pass | Hai ca staff chờ row chưa ổn định; thêm chờ text trước thao tác role |
| [tests-final-changes.log](tests-final-changes.log) | 14/14 pass | Passcode/customer/shared feedback/boundary |
| [tests-full-final.log](tests-full-final.log) | 379/381 pass | Timeout transfer và AuthPreview heading; đổi polling, tách ca transfer |
| [tests-wait-fix.log](tests-wait-fix.log) | 9/9 pass | Customer v1/AuthPreview, một worker |
| [tests-regression-final.log](tests-regression-final.log) | 377/382 pass | Hai worker:5 lỗi timing tại AuthPreview/staff export/maker-checker/CustomerPreview; không kết luận mọi lỗi là do tài nguyên khi chưa profile |
| [tests-serial-verified.log](tests-serial-verified.log) | 381/382 pass; một worker,15:58:09–khoảng16:09:43 Asia/Bangkok | Chỉ còn timeout CustomerPreview history/detail; staff, AuthPreview và transfer split đạt trong lượt này |
| [tests-customer-preview-verified.log](tests-customer-preview-verified.log) | 9/9 pass; 16:09:47 Asia/Bangkok, 30,68s tổng | History/detail chạy 9,175s sau đổi polling h1; focused pass không thay kết quả full suite trước đó |
| [tests-delivery.log](tests-delivery.log) | **382/382 pass, 55/55 files; 482,03s**, bắt đầu16:11:45 Asia/Bangkok, một worker | Full suite sau lần sửa source/test cuối; history/detail chạy8,031s; không tăng timeout |

**UIUX-TEST-01 — FE/QA, đã đóng trong lần chạy:** `src/mocks/CustomerPreview.test.tsx`, ca “opens customer history and a masked transaction detail without transfer actions” vượt timeout 20000ms trong full serial suite trước. Đổi ba lần chờ heading sang `findByText(..., {selector: "h1"})` để tránh lặp tính accessible tree nặng; giữ các assertions history/detail và timeout. Kiểm riêng đạt9/9, sau đó full regression đạt382/382 cùng source cuối; ca này chạy8,031s trong full run. Đóng theo full run, không cộng các lượt focused để tạo kết quả green. Các log timing thất bại vẫn được giữ; chưa profile để kết luận toàn bộ nguyên nhân môi trường. Kết quả JSDOM/MSW không là kiểm chứng API/invariant BE.

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Feature/standards/design/guide | Cập nhật standards02, shared foundations/layouts, FE-01/02/03,15screen designs liên quan và local guide; [tài liệu23](../../../management/23-uiux-improvements.md) là index truy vết triển khai |
| Quyết định | DECISIONS.md lưu nguyên ý chỉ đạo chat04/12; không ghi BE/BA/Security đã sign-off |
| Tracker | FE-FND-03 Đang làm; FE-FND-03-UIUX đã triển khai/checks đạt, chờ review UI và phần browser/integration còn mở; UIUX-TEST-01 đóng bằng full run; FE-REL-02/FE-TEST-03/GAP không đóng từ mock |
| Link tài liệu | Kiểm file targets phần mới trong docs; không coi là kiểm mọi anchor hoặc toàn bộ tài liệu legacy |
| Người dùng review UI | Chưa duyệt kết quả UI cuối |
| PR/tích hợp/readiness/merge | Chưa có phê duyệt mới cho các mốc này; không commit/push/merge |

## 6. Kết quả lần chạy

Đã triển khai UXR-01..08 và tài liệu liên quan; **full regression 382/382 đạt**, lint/typecheck/format/API/build đạt, lỗi test UIUX-TEST-01 đã đóng. Trạng thái **Đã triển khai, kiểm tra kỹ thuật đạt; chờ review UI và nghiệm thu phần còn mở**. Browser có subset thực tế nhưng chưa đầy đủ các critical flow. UI cuối, API thật, cookie/security/ledger/invariants, screen reader, hit area/computed contrast và lazy chunk network-failure vẫn chưa được chứng minh trong lần này. Không có quyết định nghiệp vụ còn mơ hồ nào bị tự chốt để hoàn thành UI.

Working tree dirty trước và sau task; [status-before.txt](status-before.txt)/[status-after.txt](status-after.txt) là snapshot inventory, không là danh sách toàn bộ thay đổi do lần này tạo. [source-manifest.json](source-manifest.json) ghi SHA256 của 198 file source/scripts/config FE sau lần sửa source cuối; không chứa env hoặc node_modules. Chưa có SHA commit thay đổi mới; mọi kết quả ở trên thuộc working tree với phạm vi/log tương ứng.

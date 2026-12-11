# FE-01-01-MULTITAB-LOGOUT / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 03/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-01-01 / FE-01-01-MULTITAB-LOGOUT (P0) |
| Nền / working tree | codex/fe-be-v1-integration@c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty 148 dòng porcelain trước sửa, gồm passcode và OTP từ task trước |
| Yêu cầu | Người dùng trong chat 03/12/2026: “thực hiện p0-Logout nhiều tab” |
| Contract / mức chứng minh | OpenAPI local v1 1.3.0, GET session rotate CSRF; POST logout có CSRF/204. Đang đọc source, chưa chạy QA/browser mới |
| Nguồn | README/tracker/feature FE-01; FE-AUTH-01/02 và FE-TEST-03; APP-BOOTSTRAP/AUTH-WORKSPACE; lifecycle/template/roadmap; 07 §3.3/8.1.6/8.1.7, Security §4.3, Modules §5.1; audit-E2E nhóm 00/01; session/session-sync/AuthFlow và BE SessionViewService |

## 2. Readiness và phạm vi

Audit tái hiện tab B GET session xoay token, tab A logout với CSRF cũ nhận 403 trong khi phiên BE còn 200. Giữ nguyên chính sách BE/OpenAPI; không bỏ CSRF, truyền token qua BroadcastChannel/storage, hoặc tự retry POST 403. Sửa FE runtime v1 lấy metadata/CSRF mới ngay trước logout và phối hợp các thao tác lifecycle qua Web Locks cùng origin; guard generation/actor và invalidation giữ dữ liệu phiên an toàn. V2 là draft/mock riêng, không đổi policy runtime của v2 trong task này.

Không có yêu cầu đổi policy đang mở cần tự chốt. Nếu kiểm tra phát hiện phải sửa contract/security server, ghi phần phụ thuộc và trình người phụ trách FE trước. Không ghi BE/Security đã phê duyệt hoặc đóng GAP-05.

## 3. Kế hoạch và AC

1. Snapshot working tree trước sửa; regression hai controller chung server-cookie mô phỏng CSRF rotation và một lock manager dùng chung.
2. Bootstrap/issuance auth và logout v1 phối hợp cùng lock. Logout clear dữ liệu local, không công bố metadata refresh lên UI; refresh chỉ cho đúng actor đang logout, rồi POST với CSRF mới trong cùng lock. Invalidation đa tab chỉ mang tín hiệu.
3. Kiểm logout từ tab cũ sau bootstrap tab khác, concurrent bootstrap/logout, không resurrect cache/phiên từ response cũ, 401/403/network/malformed/actor khác, disposal và khóa chống gửi lặp. V2 và OTP regression giữ tương thích.
4. Chạy các gates FE phù hợp, lưu lệnh/kết quả thật và cập nhật feature/design/standards/tracker/result. API/browser QA và trạng thái review ghi riêng.

## 4. Kiểm tra và kết quả

Thực hiện ngày 03/12/2026, Asia/Bangkok, bắt đầu đọc source khoảng 00:08 và kiểm/giao tài liệu đến khoảng 00:32. [Báo cáo chi tiết](result.md) ghi root cause, thứ tự lifecycle, source, matrix tests, API và giới hạn browser. Snapshot working-tree-before.txt và source-before.sha256.txt giữ trạng thái dirty trước sửa; source-final.sha256.txt ghi bản bàn giao, không phải commit mới.

Các lệnh FE dưới đây chạy tại C:/project/cloude/digitalbanking-frontend bằng Node 22.14.0, CLI đã có trong node_modules. Không dùng pnpm check do wrapper/toolchain mismatch đã ghi ở task OTP trước; không thay dependency/lockfile.

| Command / phạm vi | Actual | Kết quả / log |
|---|---|---|
| `node node_modules/vitest/vitest.mjs run src/shared/auth/multitab-logout.test.ts --maxWorkers=1 --reporter=verbose` trước sửa | 7 Fail / 3 Pass, một rejection race trong lượt tái hiện | regression-before.log; Fail được giữ |
| Ba file session/multitab/v1 boundary sau sửa lần đầu | 31 Pass / 1 Fail do boundary kỳ vọng chưa có GET preflight | regression-after.log; đã cập nhật assertion thứ tự request |
| Sáu file auth liên quan, maxWorkers=1 | 70/70 Pass, gồm OTP trước đó, passcode, AuthFlow, session | regression-final.log; exit 0, 84.39s |
| Ba file session/multitab/v1 boundary source cuối, maxWorkers=1 | 37/37 Pass, gồm 15 ca mới | regression-guard-final.log; exit 0, 9.17s |
| `node node_modules/vitest/vitest.mjs run --maxWorkers=1 --reporter=verbose` | 47 files, **304/304 Pass**, không đổi timeout | tests.log; exit 0, 492.06s |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0` | Không lỗi/cảnh báo; chạy lại sau guard cuối | lint-final.log; exit 0 |
| `node node_modules/typescript/bin/tsc -b` | Typecheck FE đạt sau guard cuối | typecheck-final.log; exit 0, stdout rỗng |
| `node scripts/check-api.mjs` | Generated types v1 và v2 khớp YAML | api-check.log; exit 0 |
| `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js` | Toàn bộ file được kiểm đúng format sau source cuối | format-final.log; exit 0 |
| `node node_modules/vite/bin/vite.js build` sau tsc | Production build đạt, giữ cảnh báo chunk lớn | build-final.log; exit 0, 14.83s |
| Từ repo root: `node digitalbanking-docs/docs-frontend/evidence/FE-01-01-MULTITAB-LOGOUT/2026-12-03-c1092cc/qa-api.mjs` | 3 nhóm kiểm tra API/controller đạt, 14 requests; stale 403→session200, fixed204→401, concurrent/duplicate một POST204→401 | qa-api.json; exit 0; lượt trước guard giữ tại qa-api-before-guard.json |

Môi trường: docker ps đầu tiên bị sandbox từ chối pipe/config, đã chạy lại theo approval và đọc container QA có sẵn. docker inspect chỉ đọc image IDs, không đọc/in credential. Lint lượt đầu chưa chạy vì relative output bị sandbox ánh xạ sai thư mục; lượt được phép và lượt cuối dùng đường log tuyệt đối đều đạt. Lỗi harness/module resolution trước QA và các lượt regression chưa đạt được giải thích trong result.md, không che failure hoặc suy Pass từ exit của wrapper.

Backend QA là banking-qa-m7-backend-1, image sha256:ff7e4183615c09014a5064cf498be3711af21fbfbffdc1076196c02ced9490c0; source SHA trong image chưa xác minh. Controller dùng source FE working tree; HTTP server thật, cookie jar/lock/signal của hai controller do script Node mô phỏng. Không có Chrome/Web Locks/BroadcastChannel thực hoặc HTTPS evidence mới. Không sửa/dừng/recreate stack QA. Chỉ cấp/thu hồi session fixture riêng, không ghi tiền hoặc đổi quyền.

Tài liệu đã đồng bộ: feature FE-01, FE-AUTH-01, APP-BOOTSTRAP, AUTH-WORKSPACE, tracker và bộ evidence. Không thay Common/OpenAPI/BE/DECISIONS vì không phát sinh quyết định nghiệp vụ mới.

## 5. Review

Chưa có review UI/PR hoặc xác nhận BE/Security. Task cha, FET-13, cookie HTTPS và gate merge giữ mở theo phạm vi.

## 6. Kết luận

**Chờ review — regression và API/controller đạt, browser hai tab còn mở.** P0 logout v1 đã sửa và kiểm bằng tests/API nêu trên. Không đóng toàn bộ FE-01-01/FET-13/GAP-05 hoặc nghiệm thu UI/HTTPS. Không commit/push/merge. Cách kiểm Chrome và các giới hạn được ghi trong result.md.

# Phiếu chạy task FE-STAFF-UI-REFINE / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-FND-03 / FE-STAFF-UI-REFINE; liên quan FE-04/05/06/07/08 |
| FE SHA / working tree | 8e7429ebcb6baff0809710440c1277e829dce054; dirty từ trước, gồm thay đổi customer/transfer/Money/docs; xem baseline-status.log. Bản UI mới chưa commit |
| BE SHA / môi trường | Không áp dụng — chỉ UI, browser mock local |
| Contract | OpenAPI v1 info.version 1.9.0; preview v2 độc lập giữ contract/fixtures cũ |
| Mức chứng minh | Đọc source, component/MSW, browser mock/layout; chưa API thật |
| Nguồn đã đọc | README; tracker FE-FND-03/FE-04-01-STAFF-LOOKUP/FE-06/GAP; roadmap; lifecycle; template; standards UI/security/testing; features FE-05/06/07/08; design shared01/02/03 và OPS-CUSTOMER/OPS-FRAUD/STAFF-TX/STAFF-LIMIT/STAFF-APPROVAL/ADMIN-ROLES/STAFF-AUDIT; SRS FR/AC staff, common07, security04 và OpenAPI v1 metadata; phiếu FE-STAFF-UI-PREVIEW10/12 |
| Phạm vi được phép | Chat10/12: chỉnh staff box đơn điệu, các trường chồng/sát; phong cách banking tiết chế, thêm icon; vận hành dữ liệu có màu/button sinh động, đăng xuất có icon, tham khảo button GitHub |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Visual staff | Yêu cầu rõ, có UI/fixtures hiện hành | Chat10/12/2026 như trên | Có, chỉ trình bày |
| UI library | ADR-001/roadmap đã chốt Ant Design; shadcn là tham khảo pattern button | Yêu cầu tham khảo button GitHub không chỉ đạo thay stack | Có, CSS + AntD/icons hiện có |
| GAP nghiệp vụ/integration | Không mở endpoint, payload, permission hoặc hành vi mới | Chưa có quyết định chuyên môn mới | Giữ mở theo task nguồn |

## 3. Thay đổi và kịch bản

- Scoped staff-appearance.css: card header xanh nhạt, viền/shadow, nền/input nhẹ; gap, wrap, descriptions và lists rõ ràng; responsive360/768/1440, reduced-motion.
- Panel thêm prop icon tùy chọn; chỉ call sites staff dùng icon. Nav staff và nút đăng xuất v1 staff/customer có icon. Maker–checker grid min440/gap24, forms gap20; filter label co giãn. Vận hành dữ liệu có modal style riêng qua portal, tab/icon/button primary và label trên input.
- Preview staff độc lập cũ thêm scope tương ứng, không sửa handlers hoặc fixtures sản phẩm.
- Browser: origin127.0.0.1:5191 có sẵn, routes và8 màn theo browser-results.json; ảnh từng viewport trong thư mục này. Script tái lập đã sao chép vào evidence khi hoàn tất.
- Tham khảo https://github.com/shadcn-ui/ui và https://ui.shadcn.com/docs/components/button (truy cập10/12); variants, gap icon, focus-visible, disabled và transition tiết chế, không cài skill/package mới hoặc chép nguyên library.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence / command |
|---|---|---|---|---|
| Layout FET-14 subset | 8 màn ở360/768/1440 không tràn ngang | 24/24 pageOverflow=false, pageerror rỗng trong lượt đầu; ảnh đã xem và chỉnh thêm fieldset/checkbox | Pass lượt đầu; lượt cuối ghi bổ sung | browser-results.json, *.png |
| Lint | 0 warning/error | Lượt đầu exit0; final ghi bổ sung | Pass lượt đầu | node node_modules/eslint/bin/eslint.js . --max-warnings=0 |
| Typecheck | exit0 | Lượt đầu exit0; final ghi bổ sung | Pass lượt đầu | node node_modules/typescript/bin/tsc -b |
| Full tests | pass | Lượt default timeout AuthPages, dừng bằng Ctrl-C; chạy lại giới hạn workers đang kiểm | Chưa đạt gate | node node_modules/vitest/vitest.mjs run; run --maxWorkers=2 --no-file-parallelism, tests.log |
| Browser vận hành dữ liệu | Chỉ xem modal với ADMIN synthetic | Lượt đầu chưa tìm được nút, đang kiểm harness; không submit mutation | Đang kiểm | staff-maintenance-check.cjs |
| API/format/build | gate phù hợp repo | Ghi bổ sung kết quả thực tế sau chạy | Đang kiểm | log tương ứng |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Design/features | Shared01/02/03,8 screen docs, feature FE-05/06/07/08 đồng bộ |
| Quyết định / tracker | DEC-STAFF-UI-REFINE-20261210; task con trong03-work-tracker |
| Review UI của người dùng | Chưa duyệt kết quả |
| Review tích hợp / PR | Không thực hiện API/PR |
| Readiness / merge | Không commit/push/merge, chưa có xác nhận mốc merge |

## 6. Kết quả lần chạy

Đã triển khai UI; browser/layout mock đạt, chờ người dùng review. Full regression có thất bại timing, kết quả chi tiết cuối phiếu. UI triển khai trên working tree dirty; không quy kết thay đổi có sẵn là của task. Mock/browser không chứng minh cookie, quyền thực, ledger, audit/invariant hoặc nghiệm thu FE-TEST-03. Giữ task cha và integration mở.


## Bổ sung kết quả kiểm chứng cuối

- Typecheck cuối: 'node node_modules/typescript/bin/tsc -b' exit0, typecheck-final.log.
- Lint/format cuối: 'node node_modules/eslint/bin/eslint.js . --max-warnings=0' và 'node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js' đều exit0, lint-final.log/format-final.log.
- Contract: 'node scripts/check-api.mjs' exit0 (api-check.log); không sửa YAML/generated DTO/handlers.
- Production build cuối: 'node node_modules/vite/bin/vite.js build' exit0 (build-final.log), sau typecheck đạt. Bundle chunk warning nếu có giữ nguyên trong log.
- Browser cuối: 'node .tmp/staff-visual-check.cjs' exit0,8 màn ×360/768/1440,24/24 không tràn ngang document và không pageerror. Ảnh cuối đã xem các màn maker–checker, transaction mobile, customer, approvals, role mobile. Đã sửa checkbox xuống dòng và bỏ viền fieldset browser sau lượt ảnh đầu.
- Vận hành dữ liệu: 'node .tmp/staff-maintenance-check.cjs' exit0; xem hai tab, ảnh desktop/mobile và pageOverflow=false. Harness dùng AuthResponse ADMIN tổng hợp, GET holds rỗng; mọi API khác được chặn trả503, không gọi BE. Chỉ4 GET, không có request ghi. Ảnh limits desktop đợi animation kết thúc; mobile thể hiện modal có thể cuộn. Các lượt harness đầu thất bại vì pattern route bắt cả module /src/shared/api/client.ts; đã sửa predicate pathname bắt đầu /api/, không phải lỗi sản phẩm.
- Hai ca thất bại trong regression tổng được chạy riêng bằng 'node node_modules/vitest/vitest.mjs run src/features/audit/v1/AuditSearch.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx --testNamePattern "restores applied audit filters|reads masked v1 accounts" --maxWorkers=1 --no-file-parallelism':2/2 đạt,25 skipped, exit0 (recheck-failures.log). Không sửa test hoặc tăng timeout.
- 'git diff --check' exit0; Git cảnh báo LF/CRLF theo cấu hình workspace, không có lỗi whitespace.
- Script browser lưu trong evidence; chạy từ repo root, phụ thuộc Playwright sẵn có tại .tmp/ai-v4-tools/node_modules/playwright. Dev5191 có sẵn tiếp tục phục vụ xem UI; dev5192 tạm cho harness đã dừng. Không gửi mutation, không commit/push/merge.

## Kết luận kiểm thử và phạm vi bàn giao

- Regression tổng giới hạn worker kết thúc exit1: 449 passed, 3 failed, 2 skipped; 62 file passed, 3 failed, 2 skipped, tổng67 file. Ba ca lỗi là V1CustomerDashboard đọc tài khoản (timeout20s), AuditSearch khôi phục URL (không tìm link trong thời gian chờ), AuthPreview mount/remount/logout (timeout20s). Log đầy đủ: tests.log. Không ghi bộ regression này là pass.
- Cả ba ca trên đã đạt khi chạy riêng: hai ca đầu trong recheck-failures.log (exit0,2 passed), ca AuthPreview trong isolated-final.log (1 passed; file log này còn chứa maker timeout). Không sửa tests hoặc tăng timeout.
- Sau khi thêm prefix icon vào5 ô nhập maker–checker, ca review/OTP bị timeout cả khi chạy riêng. Đã bỏ các prefix trong form này, giữ icon tiêu đề/nút và prefix tra cứu customer ở workspace v1. Chạy lại toàn bộ MakerCheckerWorkspace.test.tsx với --maxWorkers=1: exit0,5/5 passed (maker-final-simplified.log). Đây là bản source cuối; ảnh maker được chụp lại ở3 viewport trong browser-maker-checker-final.json.
- Các nhóm staff V1StaffWorkspace/StaffLookup/Advisory, StaffCustomerPreview/ApprovalPreview/RolePreview/FraudPreview/AuditPreview và các guard approval/fraud đều đạt trong regression tổng. Các log timing lỗi được giữ để không che giới hạn môi trường; chưa có một lượt full green sau bản UI cuối.
- Trạng thái task con: Đã triển khai và browser/mock layout đạt, chờ review UI; regression tổng chưa xanh. Không đóng FE-FND-03, task nghiệp vụ, GAP, review tích hợp hoặc mốc merge. API thật không được kiểm trong task này.

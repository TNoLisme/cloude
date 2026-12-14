# Phiếu chạy FE-08-01-ROLE-LAYOUT / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-08-01 / FE-08-01-ROLE-LAYOUT |
| FE SHA / working tree | 317980356c22004fb369ea2d8fad19ae276eeab7; dirty từ trước, nhiều thay đổi FE/docs và file chưa tracked; không ghi đè phần có sẵn |
| BE / môi trường | Không sửa BE; kiểm UI với dữ liệu tổng hợp |
| Contract | digitalbanking-docs/openapi/digital-banking-v1.yaml info.version1.10.0; không sửa contract |
| Mức chứng minh | Đọc source; checks/browser ghi kết quả thực tế bên dưới |
| Nguồn đã đọc | FE README; tracker FE-08-01, FE-STAFF-UI-REFINE; roadmap; lifecycle; template; FE-08; ADMIN-ROLES; standards UI/auth/testing; SRS FR-050/051, UC-013, AC-028; API contracts §8.8; security maker/checker; Modules contract §5/12; YAML RoleChangeRequest, /admin/users, /admin/roles |
| Phạm vi được phép | Thiết kế lại bố cục form quản trị vai trò, khoảng cách/phân nhóm/điểm nhấn, giữ hành vi và contract |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ | Quyết định người dùng, ngày và nguồn | Tiếp tục |
|---|---|---|---|
| Thiết kế form | Ảnh đính kèm trong chat hiện tại | 12/12/2026: “thiết kế lại màn quản trị vai trò cho các trường không gần nhau quá và không đơn giản quá” | Có, phần trình bày |
| Nghiệp vụ / integration | Không yêu cầu thay đổi endpoint, payload, permission hoặc state | Không có quyết định nghiệp vụ mới | Giữ theo nguồn, không đóng GAP/task cha |

## 3. Thay đổi và kịch bản

Form có ba nhóm nhân viên / nội dung thay đổi / lý do, summary và footer riêng; CSS module scoped; native select và approval controller giữ nguyên. Không sửa mocks/handlers/API. Desktop hai cột nội dung + summary300px; ≤1100px summary xuống dưới, ≤600px field một cột/footer full width.

Browser harness: `node .tmp/role-layout-check.cjs` từ repo root (bản lưu `role-layout-check.cjs` cùng thư mục này có thể chạy từ root). Vite development `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5192 --strictPort`; mọi `/api/` được Playwright chặn, session ADMIN/directory tổng hợp, API ngoài fixture trả503, không gọi BE. Không bật MSW vì kiểm route v1 hiện hành bằng stub transport, không có handler nghiệp vụ mới. Local server không tự đăng nhập người dùng thật, ảnh được tạo trong browser context tổng hợp.

## 4. Đối chiếu hoàn thành

Các lệnh FE chạy tại digitalbanking-frontend, ngày12/12/2026 Asia/Bangkok:

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence / command |
|---|---|---|---|---|
| Target directory, FET-12 subset | Chỉ chọn target hợp lệ; reset khi phân trang; khóa khi lỗi/refetch thất bại | 4/4 test đạt | Pass | `node node_modules/vitest/vitest.mjs run src/features/approvals/v1/RoleDirectory.test.tsx --maxWorkers=1 --no-file-parallelism`, tests.log |
| FET-14 subset | Layout1440/768/360 không tràn ngang, summary khớp state, review mở đúng | 3 viewport overflow=false; không pageerror; chọn GRANT_PRIVILEGE ẩn Vai trò; dialog mở | Pass | `node .tmp/role-layout-check.cjs`, browser.json, roles-*.png, review-360.png |
| API isolation | Không gửi mutation/không gọi BE | 3GET được intercept; 0write | Pass | browser.json; capabilities trả503 fixture-safe |
| Lint | Không lỗi/warning | log không lỗi | Pass | `node node_modules/eslint/bin/eslint.js . --max-warnings=0`, lint.log |
| Typecheck | exit0 | exit0 | Pass | `node node_modules/typescript/bin/tsc -b`, typecheck.log |
| Contract | DTO v1/v2 khớp YAML | Cả hai match | Pass | `node scripts/check-api.mjs`, api.log |
| Format | Tất cả file đạt | All matched files use Prettier code style | Pass | `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js`, format.log |
| Production build | exit0 | exit0,48.48s; warning chunk>500kB | Pass có warning | `node node_modules/vite/bin/vite.js build` sau typecheck, build.log |
| Full regression | Toàn bộ tests đạt | Đang chạy | Chưa kết luận | `node node_modules/vitest/vitest.mjs run --maxWorkers=2 --no-file-parallelism`, regression.log |
| Whitespace | Không lỗi | exit0; warning LF/CRLF theo workspace | Pass | `git diff --check` |

Đã xem ảnh desktop1440 và mobile360 trực tiếp. Không kiểm cookie/security/audit invariant hoặc API thật. Hai thử nghiệm script sửa file ban đầu thất bại do Python alias không chạy và JS syntax; không tạo thay đổi source. Đã dùng apply_patch, format/typecheck và checks thực tế như trên.

## 5. Tài liệu và review

Design ADMIN-ROLES, feature FE-08, tracker, DECISIONS cập nhật trong cùng lần chạy. Chưa duyệt UI; không PR/commit/push/merge hoặc nghiệm thu API thật.

## 6. Kết quả lần chạy

Đã triển khai trên working tree dirty, chờ review UI; bằng chứng không đại diện cho commit nền chưa có thay đổi này. Targeted/browser/layout đạt; full regression ghi kết quả bổ sung. Chưa có phê duyệt UI hoặc nghiệm thu task cha/integration/merge. Không commit/push/merge/deploy.

## Kết quả cuối

- Full regression không đạt: sau file V1CustomerDashboard.test.tsx (10 ca, 7pass/3timeout20s), đã dừng bằng Ctrl-C, exit1, chưa chạy hết suite. Ba ca timeout là history status FAILED, history status PENDING và accounts/profile. Không sửa tests hoặc tăng timeout, không kết luận nguyên nhân từ lượt này; không quy lỗi cho thay đổi role form. Lưu regression.log nguyên trạng. Các kiểm tra targeted RoleDirectory4/4, browser3viewport và lint/typecheck/API/format/build đã đạt như bảng trên.
- Trạng thái cuối: Đã triển khai, browser UI tổng hợp đạt, chờ review UI; full regression chưa xanh. Không nghiệm thu API thật/task cha hoặc phê duyệt merge. Working tree còn dirty, gồm thay đổi có sẵn từ đầu và patch này. Dev5192 tạm được dừng sau kiểm tra; không cung cấp URL preview chưa có session thật.
- Xem ảnh: [Desktop1440](roles-1440.png), [Tablet768](roles-768.png), [Mobile360](roles-360.png), [Review CHECKER](review-360.png). Tài liệu đã đồng bộ ADMIN-ROLES/FE-08/tracker/DECISIONS, không cần sửa shared standard/local guide do CSS chỉ scoped form và không đổi cách chạy app.

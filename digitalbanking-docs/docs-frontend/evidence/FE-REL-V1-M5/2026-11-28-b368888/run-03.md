# Phiếu chạy FE-REL-V1-M5 / GAP-09 / run-03

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 28/11/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-REL-V1-M5 / GAP-09 FE recovery theo BE hiện có |
| FE SHA / working tree | Nền b3688886c3bf77d1b5da81d07cbaec5a122edd9d; dirty từ M4 và GAP-02 chưa commit, không gán kết quả cho HEAD |
| BE / contract | dev2@740ab5f đã ghép và GAP-02 trên nhánh; OpenAPI 1.2.0 /api/v1; không đổi BE/API trong GAP-09 |
| Mức chứng minh | Unit/component bằng dữ liệu tổng hợp và fetch double; full FE suite 232/232 và focused cuối 20/20 đạt; lint/typecheck/schema/format/build exit 0. Chưa có API/browser E2E recovery M5 mới |
| Nguồn đã đọc | AGENTS.md, FE README/tracker/roadmap/lifecycle/template, FE-03/design CUST-TRANSFER/RESULT, API-IDEM/RETRY/CACHE, FE-SEC-03, FET-06/07/13, handoff 05/14; common 07 §5.3/5.4 và GET reference/history, Security storage/PII; BE-INT-10 verification; OpenAPI TransferResponse/Detail, code FE auth/session/history/recipient |
| Phạm vi được phép | User 28/11/2026: “vẫn ưu tiên phía be hãy thực hiện fe phù hợp với be và nếu như be chưa chốt cho fe thì bạn có thể giúp tôi chốt cho fe để hoàn thành gap 9” — ủy quyền quyết định FE trong khả năng BE hiện hữu |

## 2. Sẵn sàng và quyết định

- FE chọn GET reference/history + đối chiếu thủ công khi mất reference; không bổ sung lookup-by-key và không lưu key/payload/token/OTP/CSRF/tên/số tiền/số tài khoản/reference/user vào storage.
- Chỉ một cờ origin-wide localStorage giá trị 1, không TTL tự xóa; cờ báo có yêu cầu cần xác minh, không chứng minh session hoặc kết quả. Logout/đổi user chỉ xóa context memory, giữ cờ bảo thủ, không lộ dữ liệu user trước.
- Gate ghi/đọc cờ trước callback gửi ở bước GAP-08 sau này; storage/lock không dùng được thì fail closed. Web Locks serialize admission/ack giữa tab, không thay idempotency server.
- GET một lần theo thao tác người dùng; PENDING/403/404/timeout không coi FAILED và không mở gửi mới. Có reference tin cậy trong cùng lifetime attempt thì terminal GET mới tự xóa cờ; reload làm mất binding nên không tự suy ra một dòng lịch sử là attempt cũ.
- Sau reload mất reference, user tra lịch sử/đối chiếu và chỉ tự xác nhận kết thúc đối chiếu sau khi đã xác định được kết quả cũ. Không có API xác nhận tra soát Ops được phát minh; checkbox là khai báo của người dùng, không phải xác nhận của BE. Không tìm thấy lịch sử chưa chứng minh không có giao dịch.
- Quyết định FE được ủy quyền, không ghi BE/BA/Security trực tiếp ký. GAP-08 và mốc mở POST transfer vẫn chờ.

## 3. Thay đổi và kịch bản

Đã triển khai transfer-recovery.ts, transfer-status-api.ts và TransferRecoveryView.tsx; nối notice/route vào V1CustomerDashboard/AuthFlow và detach memory khi phiên bị xóa trong AuthApiApp. GET giữ theo BE, không thêm handler nghiệp vụ/POST. Nút gửi tiền tiếp tục disabled. Web Locks serialize logical callback và acknowledge; observeReference bỏ callback cũ sau đổi phiên, không đổi reference giữa một attempt. Clear storage thất bại giữ cảnh báo; UI phân biệt GET thành công với lỗi cập nhật cờ. Retry-After khóa GET, không tự retry. Không có key/payload/reference/PII persist.

## 4. Kiểm chứng

| Lệnh / kiểm tra | Actual | Trạng thái |
|---|---|---|
| tsc -b sau triển khai ban đầu | Exit 0 | Pass |
| prettier --write scope source mới | Format file mới, không thay YAML/types | Pass |
| vitest guard + recovery view + recipient panel + V1CustomerDashboard --no-file-parallelism (lượt đầu) | 4 file, 18/18 pass: marker trước callback, reload, fail closed storage/lock, khóa giữa tab mô phỏng, terminal binding, detach phiên, pending/404, manual acknowledge, stale response, regression recipient/dashboard | Pass unit/component |
| vitest recovery view + guard + V1CustomerDashboard sau thêm Retry-After | 3 file, 15/15 pass, thêm test 429 không retry và sửa reference không reset cooldown | Pass |
| Full FE gates: eslint . --max-warnings=0 → tsc -b → node scripts/check-api.mjs → prettier --check → vitest run --no-file-parallelism → vite build | Exit 0; lint/typecheck/schema v1-v2/format pass; 41 file, 232/232 test pass, 704.99 giây. Build 3496 modules, 27.35 giây, cảnh báo annotation Zod/bundle >500 kB. Có các điều chỉnh Retry-After và lỗi clear storage/terminal binding trong run | Pass full suite/build |
| Final source: eslint scope thay đổi → tsc -b → prettier --check scope → vitest guard/recovery/recipient/V1CustomerDashboard --no-file-parallelism | Exit 0, 4 file/20 test pass, 119.84 giây; xác minh lại source cuối sau các chỉnh sửa trong lúc full suite chạy | Pass |
| git diff --check | Exit 0, chỉ cảnh báo LF→CRLF ở Markdown của checkout, không whitespace error | Pass |
| API/browser/BE invariant mới | Không chạy mới. GET trong component dùng fetch double; test guard simulate mutex/storage không chứng minh Web Locks hoặc browser thật. Không gửi transfer hoặc phát OTP | Chưa chạy, không suy pass |

Lượt focused cuối xác minh source cuối và delta được thêm trong khi full suite chạy. Không chạy test BE mới vì không đổi code/schema/HTTP contract BE; BE-INT-10 verification là căn cứ thiết kế lịch sử, không phải kết quả chạy lại. Không có screenshot/browser evidence mới hoặc server invariant mới.

## 5. Review và tài liệu

DEC-INT-023, handoff management/17, feature/design CUST-RESULT/CUST-TRANSFER, FE-SEC-03/API-IDEM-01, tracker/log/issues/guide và note common Security cập nhật cùng source. Handoff riêng BE: docs-backend/modules/transfer/GAP-09-frontend-recovery-handoff.md; Security: docs-common/design/GAP-09-frontend-recovery-review.md. Không sửa BE code/schema/OpenAPI, hash YAML vẫn F747E45873C3C48DD4DEC933E92E2CC3F2981B50DA25E4D4E86E66BA8EE686D9. Chưa commit/push/merge; M4 vẫn chờ manual. FE-TEST-03 giữ gate kiểm thật sau khi nối mutation GAP-08.

## 6. Kết quả lần chạy

Phương án FE của GAP-09 đã được chốt theo ủy quyền, guard/GET UI đã triển khai độc lập. Chưa đánh dấu hoàn tất FET-07/M5: GAP-08 phải nối runSubmission trước callback mạng và bind reference đúng response, rồi kiểm API/browser timeout→reload/recovery + invariant BE. Không còn yêu cầu BE thêm lookup-by-key ở phương án đã chọn. Manual acknowledgement là khai báo user, không phải bằng chứng server; mất storage/profile khác không được bảo đảm bởi guard này.

Gates FE đã đạt như bảng, không còn tiến trình kiểm thử phải chờ trong run này. Code vẫn chưa commit trên nhánh codex/fe-be-v1-integration cùng thay đổi M4/GAP-02; chưa push/merge hoặc ghi owner nghiệm thu. Không khởi động QA stack/Vite/API demo mới trong run này.

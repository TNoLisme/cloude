# Phiếu chạy FE-REL-V1-M4 / 2026-11-27-b368888

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 27/11/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-REL-V1-M4: FE-06-01-READ-API, FE-05-02-READ-API, FE-06-02-READ-API, FE-07-01-READ-API; tracker `03-work-tracker.md` |
| FE SHA / working tree | Nền `b368888`, clean trước task; bản sửa chưa commit |
| BE / QA | BE source dev2@`740ab5f` trên nhánh tích hợp, cộng sửa projection role trong working tree; QA HTTP M4 ở `2026-11-27-bef460a/run-03.md`; browser M4 đang chạy lại |
| Contract | Common 07 + OpenAPI v1.1.0 SHA-256 `CDB2C2A9DD3DB42F2ADB40D63B58C245483BBA15B40A5AE1D858E5E5A2A01946`; handoff M4 BE/Security ngày 27/11/2026 |
| Mức chứng minh | Đang kiểm chứng; chưa hoàn tất FET-10/11/13 hoặc mốc merge |
| Nguồn đã đọc | AGENTS.md, FE README, tracker GAP-07/M4, roadmap 04, lifecycle/template, plan 09, FE-05/06/07, design OPS-CUSTOMER/OPS-FRAUD/STAFF-APPROVAL/STAFF-AUDIT, standards API/auth/test, common 07, Security, OpenAPI v1 và FE source hiện tại |
| Phạm vi được phép | Chat 27/11/2026: “hãy giúp tôi nối be và fe của theo task m4 để hoàn thành task m4”; UI mock M4 đã được người phụ trách FE cho phép dùng làm lát tích hợp, thiết kế cuối chỉnh sau |

## 2. Kiểm tra sẵn sàng

| Phần | Căn cứ | Quyết định / trạng thái |
|---|---|---|
| GET staff customer/account | API-ADM-01/02, common 07 §3.4–3.6 | Exact ID; Operations/Admin profile+accounts, Auditor account read, không phone search |
| Approval | API-APR-01/02 | Operations/Admin read metadata, server-side visibility; không render payload/result, không mutation |
| Fraud | API-FRD-01 | Operations/Admin/Auditor read list; detail lấy item list; không POST review |
| Audit | API-AUD-01/02 | Operations/Admin/Auditor read list/detail; không export |
| Session/cache | Handoff M4 GAP-07 | Role chỉ điều hướng; 403 server có thẩm quyền; clear dữ liệu staff khi đổi phiên/mất quyền |

Phần phone search của GAP-03, mutation approval/fraud của GAP-08/11 và audit export của GAP-12 không thuộc lát đọc M4. Quyết định người phụ trách FE trong chat 27/11/2026 cho phép nối lát đọc M4 theo handoff BE/Security đã ghi ở `12-m4-be-handoff.md` và `13-m4-security-handoff.md`; BA đồng bộ SRS còn mở. Có thể tiếp tục phần GET đã rõ, không được suy ra quyền mutation.

## 3. Thay đổi và kịch bản

- Nối session v1 của staff vào workspace chỉ đọc theo role trong `AuthApiApp` và `AuthFlow`; giữ customer dashboard M2/M3. Route trực tiếp `/staff/customers/{customerId}`, `/staff/approvals/{approvalId}`, `/staff/risk`, `/staff/audit/{auditId}` có guard FE. Không thêm thao tác ghi, phone search hoặc export.
- Dùng client `/api/v1` cho GET staff; 403 xóa query cache staff, logout/expiry xóa cache phiên. FE render metadata có schema, không render `payload/result` tự do của approval.
- Các parser GET hiện tái sử dụng module đọc v2. Đối chiếu schema YAML v1/v2: ApprovalSummary/Detail/Page và AuditSummary/Detail/Page trùng cấu trúc; FraudFlag v2 thêm `notes` tùy chọn mà FE v1 không render, các field v1 còn lại tương thích. QA HTTP có dữ liệu đã kiểm field mà UI dùng. Đây là tái sử dụng parser, endpoint và quyền vẫn theo v1; nếu contract v2 thay đổi độc lập cần tách parser v1 trước khi nâng cấp.
- QA browser ban đầu cho OPERATIONS hiển thị được màn approval, nhưng ADMIN không vào workspace: BE `/auth/session` trả `roles: ["ADMIN","MANAGE"]`. `MANAGE` là permission, không phải role. Sửa `LoginSessionService` và `SessionViewService` dùng `SessionRoleProjection` chỉ chiếu bốn role đã định nghĩa; thêm unit test. Sửa Dockerfile chuẩn hóa CRLF của `gradlew` để image QA build được trên checkout Windows.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected từ nguồn | Actual | Trạng thái | Evidence |
|---|---|---|---|---|
| M4 exact-ID customer/account | Role theo common 07; masked/scope, không phone search | FE đã nối GET, QA HTTP role 200/403 và dữ liệu profile/account có mask đạt; browser OPERATIONS đã qua một lần trước sửa BE | Đang kiểm chứng | `qa-m4-http.py`, `qa-m4-data-http.py`, browser screenshot OPERATIONS |
| M4 approval/fraud/audit GET | List/detail theo YAML v1.1.0, metadata có schema, không mutation/export | FE đã nối; BE HTTP role/404 đạt. QA hiện approval 0, fraud 2, audit 20; fraud item metadata và audit detail/correlation đạt qua HTTP, approval detail có dữ liệu chưa kiểm | Đang kiểm chứng | `qa-m4-http.py`, `qa-m4-data-http.py`, BE targeted tests |
| FET-10 lát đọc | Role/scope/masking, fraud filter/page, direct URL | BE targeted tests và HTTP role đạt; browser toàn luồng và dữ liệu fraud còn thiếu | Chưa đạt đủ | Browser QA pending |
| FET-11 lát đọc | Audit filter/detail, masking/correlation, 403 | HTTP list/403/404 và BE query test đạt; browser detail có dữ liệu chưa đạt; export ngoài M4 | Chưa đạt đủ | Browser QA pending |
| FET-13 lát đọc | Direct URL, CSRF/session, cache đổi user và logout | FE policy/cache có unit; browser đa role/reload/logout chưa hoàn tất | Chưa đạt đủ | Browser QA pending |

### Lệnh và kết quả thực tế

| Lệnh / phép kiểm | Kết quả thực tế |
|---|---|
| `./gradlew.bat test --tests "com.simulatedbank.banking.identity.application.SessionRoleProjectionTest"` | Pass, `BUILD SUCCESSFUL` trước khi dựng lại image QA. |
| `pnpm exec tsc -b`, `pnpm exec eslint . --max-warnings=0`, `pnpm exec vite build`, `node scripts/check-api.mjs` | Pass trước đợt sửa cuối; Vite chỉ cảnh báo bundle size. Lệnh `pnpm exec` chạy lại trong sandbox hiện bị `EPERM` ở pnpm store; dùng binary `node_modules/.bin` để kiểm lại. |
| `node_modules/.bin/tsc.CMD -b` | Pass sau bản sửa cuối. |
| `node_modules/.bin/vitest.CMD run --no-file-parallelism` | Pass: 37 file, 213/213 test; khoảng 533 giây. |
| `node_modules/.bin/eslint.CMD . --max-warnings=0` | Pass sau bản sửa cuối. |
| `node_modules/.bin/prettier.CMD --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js` | Đầu tiên báo 2 file test mới chưa format; đã format đúng 2 file và chạy lại pass. |
| `node scripts/check-api.mjs` | Pass: generated types v1 và v2 khớp YAML. |
| `node_modules/.bin/vite.CMD build` | Pass, 3491 modules; cảnh báo bundle `index` >500 kB và comment annotation Zod, không fail build. |
| QA Docker image từ source BE sửa, `docker compose ... ps` | Backend healthy, PostgreSQL healthy, SMS running trên cổng host 18086/15436/18087. |
| QA browser đầu tiên | OPERATIONS qua login/OTP và chụp `screenshots/m4-operations.png`; ADMIN phát hiện role `MANAGE` sai. Chưa tính pass toàn bộ. |
| QA API smoke BE tổng hợp sau dựng lại | Login/OTP qua; dừng ở assertion history sau tạo giao dịch, ngoài lát GET staff M4. Cần theo dõi riêng, không ghi pass. |
| `qa-m4-http.py` trên QA image mới | Pass: OPERATIONS/ADMIN customer profile, Auditor tài khoản, approval role deny, fraud/audit role allow, customer deny, approval/audit 404. |
| `qa-m4-session-http.py` trên QA image mới | Pass: `/auth/session` trả đúng role công khai cho OPERATIONS, ADMIN, AUDITOR; không lẫn permission `MANAGE`. |
| `qa-m4-data-http.py` trên QA image mới | Pass: staff profile/account có mask, 2 fraud item có schema metadata, 20 audit item và audit detail/correlation; approval list 0, chưa có approval detail thật. Không ghi ID/PII/OTP ra output. |
| BE targeted `gradlew.bat test` cho `ApprovalReadAuthorizationTest`, `FraudFlagIT`, `AuditQueryServiceTest`, `CustomerAdminDetailControllerPostgreSqlIntegrationTest`, `AdminCustomerAccountsControllerPostgreSqlIntegrationTest` | Pass, `BUILD SUCCESSFUL in 2m 29s`; kiểm dữ liệu/authorization ở BE, không thay thế browser FE. |
| `gradlew.bat --no-daemon --max-workers=1 test --tests "com.simulatedbank.banking.admin.adapter.in.AdminHttpAuditPostgreSqlIntegrationTest"` | Lần đầu Gradle daemon không khởi động được trong môi trường; chạy lại một worker pass, `BUILD SUCCESSFUL in 2m`. BE test bao gồm approval thật và GET detail; QA HTTP FE vẫn chưa có approval item. |
| QA browser staff sau sửa BE | Playwright Chrome do CLI treo ở `page.goto` đến Vite cục bộ (thử cả 127.0.0.1 và `--no-proxy-server`); IAB mở được login `/login`. Chưa có browser end-to-end pass. |
| `git diff --check` | Exit 0; chỉ cảnh báo checkout LF→CRLF cho ba tài liệu, không có whitespace error. |
| Dọn QA | Dừng Vite 5174; `docker compose ... down --volumes` exit 0, `docker ps` không còn container M4; xóa `.env` QA tạm và `scripts/__pycache__` đã kiểm path trong workspace. |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / design / guide | Cập nhật FE-01/05/06/07, OPS-CUSTOMER/OPS-FRAUD/STAFF-APPROVAL-LIST/DETAIL/STAFF-AUDIT và `guides/01-local-development.md` trong working tree. |
| Tracker / GAP / log | Cập nhật `03-work-tracker.md`, `10-fe-be-integration-log.md`, `11-fe-be-integration-issues.md`; GAP-07 tổng vẫn mở, ghi INT-11 role projection. |
| Review UI của người dùng | Người phụ trách FE đã cho dùng UI mock làm lát tích hợp M4; thiết kế cuối sẽ chốt sau. Không ghi nghiệm thu UI cuối. |
| Review tích hợp / PR | Chưa có review/PR cho thay đổi hiện tại. |
| Readiness / xác nhận merge | Chưa đạt browser/data gate, chưa xin xác nhận merge mốc này; chưa merge `main`. |
| Commit / push | Chưa thực hiện khi M4 còn thiếu browser gate; working tree dirty trên nền `b368888`, nhánh `codex/fe-be-v1-integration`. Giữ quy tắc một task một commit sau khi hoàn tất. |

## 6. Kết quả lần chạy

1. Browser thật qua ba role OPERATIONS, ADMIN, AUDITOR: đăng nhập/OTP, list/detail, exact-ID, direct URL, 403/404, reload/logout và cache đổi phiên.
2. Approval detail có dữ liệu còn thiếu vì QA list hiện rỗng; fraud item/audit detail và customer masking qua HTTP đã có evidence. Cần kiểm cross-scope sâu hơn nếu task cha yêu cầu.
3. Review code/tài liệu M4, browser critical flow sau bản sửa cuối, rồi ghi SHA/working tree và xin xác nhận mốc merge cụ thể. Không tuyên bố task hoàn thành hoặc merge từ build hoặc mock.

Kết quả lần chạy hiện tại: code và các gate tự động đã đạt; browser critical flow sau sửa BE, approval detail qua FE và review/merge còn mở. Người phụ trách FE được hỏi riêng việc dùng credential QA tổng hợp tại localhost trong trình duyệt để tiếp tục browser QA; chưa có câu trả lời cụ thể tại thời điểm cập nhật. Không commit, push hay merge M4 trong lần chạy này. QA stack tạm đã dọn; khi được phép phải dựng lại với secret tổng hợp mới rồi ghi evidence tiếp.

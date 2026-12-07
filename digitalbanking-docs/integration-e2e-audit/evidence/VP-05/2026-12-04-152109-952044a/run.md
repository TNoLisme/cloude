# VP-05 · Logout đa tab với CSRF rotation

**Đã sửa FE và kiểm chứng thu hồi phiên trên Chrome.** Sau khi tab B xoay CSRF, tab A bấm Đăng xuất và nhận chuỗi `403 → GET session 200 → POST logout 204`. Cả hai tab và cookie cũ đều bị BE từ chối với 401. Lỗi audit bền khi logout được ghi riêng cho VP-18.

## Bản chạy và phạm vi

| Hạng mục | Giá trị |
|---|---|
| Yêu cầu | Ngày 04/12/2026 qua chat “chạy tiếp!” sau VP-04. Phạm vi [VP-05](<../../../vu phuong/tasks/VP-05.md>) gồm logout hai tab, CSRF rotation, lỗi mạng, cache/cô lập actor và mutation hợp lệ sau khi lấy CSRF mới. |
| Revision | `audit-E2E@952044a12c830af105427da24a48340b36e184bf`. Working tree ban đầu có tooling/evidence VP-03 và patch FE VP-04. Các file session/transport nguyên trạng trước lượt VP-05. Sau sửa, FE từ working tree và BE từ JAR HEAD đã ghim ở VP-03. [Image, JAR và diff SHA-256](backend-correlation.json) |
| Runtime | Chrome 152.0.7977.82, Playwright 1.62.1, 1440×900. Hai tab trong cùng browser context, MSW tắt. Stack riêng `banking-qa-vp03-b95d9db9` dùng fixture tổng hợp, BE 18190, PostgreSQL 15534, SMS 18191 và FE 5189, tất cả loopback. [Dựng stack](<../../../vu phuong/qa/vp03/README.md>) |
| Chuẩn | FR-006, AC-004/024/030, FET-13 và E2E-AUTH-02B/C. API-AUTH-06/07 và DEC-ID-004 cho phép dùng GET session để cấp lại CSRF. Cookie flags, rotation, timeout và semantics API giữ theo nguồn hiện hành. Các phương án thay rotation hoặc tự retry mutation tài chính vẫn thuộc phạm vi chốt riêng. [BRD](<../../../../docs-common/02. BRD.md>) · [SRS](<../../../../docs-common/03. SRS.md>) · [Contract §3.3/8.1.6/8.1.7](<../../../../docs-common/07. API contracts.md>) · [OpenAPI](../../../../openapi/digital-banking-v1.yaml) · [DEC-ID-004](../../../../../DECISIONS.md) · [Security](<../../../../docs-common/design/04. security.md>) · [Modules contract](<../../../../docs-common/design/05. Modules contract.md>) |

## Thay đổi

Logout v1 vẫn xóa phiên local và phát tín hiệu đa tab hiện có. Nếu POST logout nhận đúng `403 AUTH_FORBIDDEN` khi đã có CSRF, controller đọc lại GET session một lần. Nó so actor và mốc hết hạn tuyệt đối với phiên đang đăng xuất, có tính sai khác **1 µs** khi lưu timestamp vào PostgreSQL. Token mới chỉ dùng trong lần POST logout kế tiếp. Context thay đổi trong lúc đọc thì hủy. Chỉ 204 từ server được xác nhận là logout thành công. 403 lần nữa, lỗi mạng hoặc dữ liệu phiên không khớp trả kết quả chưa xác nhận. [Chuẩn FE](../../../../docs-frontend/standards/04-auth-and-security.md)

## Kết quả

| Ca | Trạng thái | Quan sát |
|---|---|---|
| Tái hiện trước sửa | **Tái hiện lỗi FE** | Tab B bootstrap trả 200, CSRF khác giá trị tab A giữ trong memory. Logout tại A trả 403 và UI báo chưa thu hồi. Tab B kiểm phiên vẫn 200. [API trước sửa](before.json) · [Ảnh](browser/before-unconfirmed.png) |
| Logout sau rotation | **Pass** | Logout bên A dùng CSRF cũ nhận 403, GET session lấy CSRF mới, gửi đúng một POST nữa nhận 204. A và B về login, GET phiên ở cả hai là 401, thử cookie cũ qua QA HTTP cũng là 401. DB có một session sender `LOGGED_OUT`. [Tab A](browser/after-logout-a.png) · [Tab B](browser/after-logout-b.png) · [HTTP](after.json) · [Phiên trong DB](logout-db.json) |
| Bảo vệ CSRF và kết quả chưa xác nhận | **Pass** | POST thiếu hoặc sai CSRF đều 403 từ BE. Khi Chrome ngắt duy nhất request logout, UI báo chưa xác nhận và BE vẫn trả phiên 200. Test controller kiểm thêm 403 lần hai không lặp. [Lỗi mạng](browser/after-offline-unconfirmed.png) · [HTTP](after.json) · [Tests](tests.json) |
| Đổi actor/cache, context thay giữa request | **Pass theo các ca đã chạy** | Sau logout, Auditor đăng nhập và mở lại URL lịch sử Customer từ tab cũ. Chrome điều hướng về `/staff/audit` và không mở lịch sử Customer. Test FE đổi actor, tạo session mới cho cùng actor hoặc login khi request refresh đang bay đều ngăn retry trên context thay thế. [Ảnh đổi actor](browser/after-switch-actor.png) · [Tests](tests.json) |
| Transfer sau rotation | **Pass** | Sau khi tab B xoay CSRF, tab A reload có chủ đích, nhận token mới và gửi một transfer **2.000,01 VND**. HTTP 201 COMPLETED, DB có đúng một lệnh, một cặp debit/credit, reservation và usage đã settle. Transfer không có retry tự động theo cơ chế logout. [Ảnh transfer](browser/after-transfer.png) · [DB](transfer-db.json) |
| Idle/absolute | **Pass · BE Testcontainers** | Hai ca tạo phiên hết idle hoặc absolute theo fixture thật, xác nhận được từ chối và không hồi sinh hoặc gia hạn sai. [JUnit rút gọn](tests.json) |
| Audit logout theo API-AUTH-06 | **Fail · BE, chuyển tiếp VP-18** | Phiên thu hồi thực với status 204. Query audit theo cùng correlation có **0** bản ghi bền `AUTH_SESSION_LOGOUT`. VP-05 xử lý hành vi phiên/CSRF ở FE, audit bền thuộc VP-18. [DB](logout-db.json) · [VP-18](<../../../vu phuong/tasks/VP-18.md>) |

## Kiểm tra và bàn giao

- Chrome/HTTP runner exit 0 cho lượt tái hiện và lượt sau sửa. **11/11** request trước sửa cùng **44/44** sau sửa khớp method, status và correlation trong access log BE. Trước/sau token chỉ so trong runtime, report lưu kết quả boolean. Ca ngắt mạng cố ý không gửi request đến BE. [Evidence](backend-correlation.json)
- Node 22.14.0, `vitest run src/shared/auth/v1-session.test.ts src/shared/auth/session.test.ts src/shared/api/client.test.ts --maxWorkers=1` đạt **55/55**. Typecheck, lint/format cho file thay đổi và Vite build đạt. Mở Vite API qua `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5189 --strictPort` với `VITE_ENABLE_MOCKS=false` và proxy 18190.
- BE `./gradlew --offline --no-daemon --max-workers=1 test -x jacocoTestReport` lọc bốn phương thức `IdentitySecurityIntegrationTest.id04_csrf01/02/05/10*` và hai `IdentityAuthPostgreSqlIntegrationTest.id03_t05/t06*`. **6/6** ca Identity đạt, **22** ca kiến trúc Gradle tự kèm cũng đạt. Không chạy full suite. [Kết quả JUnit chọn lọc](tests.json)
- Đã dừng Vite và gỡ ba container/network VP-05, giữ volume fixture. Chờ review theo FE-TEST-03. GAP-05, kiểm HTTPS và các thay đổi semantics rotation tiếp tục theo owner. [Tracker FE](../../../../docs-frontend/management/03-work-tracker.md) · [Tracker VP](<../../../vu phuong/README.md>)

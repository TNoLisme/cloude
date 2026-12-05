# P0 — Logout nhiều tab: báo cáo thực hiện 03/12/2026

Đã triển khai sửa FE v1 và đạt unit/regression cùng kiểm tra API/controller trên backend QA thật. Full FE **47 files / 304 tests Pass**. Không sửa BE/contract, không commit/push/merge. Chưa ghi browser Chrome hai tab hoặc HTTPS đã đạt; task cha FE-01-01/FET-13 và review vẫn mở. [Phiếu chạy và bảng lệnh](run-01.md).

## 1. Yêu cầu và phạm vi

Người dùng yêu cầu trong chat 03/12/2026: “thực hiện p0-Logout nhiều tab”. Nền c1092cc, working tree có source chưa commit của nhiều task, gồm passcode và P0-OTP. Giữ nguyên các thay đổi đó. Bằng chứng lần này thuộc working tree, không gán vào commit c1092cc chưa chứa source sửa.

Nguồn gốc lỗi là audit-E2E@bdee2c9 nhóm 00/01. Tab A có CSRF cũ; tab B mở phiên bằng GET /auth/session và server xoay token. POST logout từ A nhận 403, trong khi session BE vẫn 200. OpenAPI v1 mô tả rõ GET session rotating CSRF; 07 §3.3/8.1.6/8.1.7 yêu cầu POST logout có CSRF và 204 xác nhận thu hồi. Giữ các quy tắc đó, không nới BE để nhận token cũ và không chia sẻ secret giữa các tab.

## 2. Nguyên nhân và cách sửa

Trước sửa, logout lấy token trong memory hiện tại, clear local và phát invalidate ngay, rồi POST. Token có thể đã bị bootstrap tab khác thay thế. Signal sớm còn có thể abort GET đang xoay CSRF ở peer, khiến thứ tự thao tác khó xác định.

Sau sửa, runtime v1 thực hiện:

1. Chụp actor đang logout, clear dữ liệu local/cache/intent theo callback hiện có. Không mở lại dashboard trong bước refresh.
2. Chờ Web Lock exclusive `digitalbanking-session-v1` cùng origin, dùng chung với bootstrap và các đường cấp session password/OTP/passcode.
3. Kiểm generation trước khi gửi request đang xếp hàng. GET session lấy metadata và CSRF mới, kiểm schema/status và userId/userType so với actor ban đầu.
4. Không accept response refresh vào authenticated state. Chỉ giữ token mới trong memory của thao tác và POST logout ngay trong cùng lock.
5. Chỉ 204 trả serverConfirmed=true. 401/403/503, network, metadata sai hoặc actor khác trả chưa xác nhận, không tự retry POST. Context đã đổi/dispose trả AbortError, không sửa phiên mới.
6. Phát tín hiệu invalidate khi lượt logout trong đúng context kết thúc để peer xóa dữ liệu. Signal không chứa user, CSRF, cookie hoặc payload.
7. Click lặp trong cùng generation dùng chung promise. Promise cũ không được dùng cho context local mới, và finally của promise cũ không xóa promise mới.

V2 draft/mock giữ đường logout cũ. `session-sync.ts` không cần đổi format/channel. Business POST như transfer/approval không được thêm auto-refresh/replay trong task này.

## 3. File thay đổi

| File | Vai trò |
|---|---|
| src/shared/auth/session.ts | Phối hợp lifecycle v1, preflight logout, actor/generation guards, promise chống click lặp |
| src/shared/auth/session-coordination.ts | Adapter Web Locks cùng origin, chỉ name/mode và callback local |
| src/shared/auth/multitab-logout.test.ts | 15 regression với hai controller, cookie/session server mô phỏng và lock dùng chung |
| src/shared/auth/v1-session.test.ts | Cập nhật thứ tự request có GET session mới ngay trước POST logout |
| Feature FE-01, FE-AUTH-01, APP-BOOTSTRAP, AUTH-WORKSPACE, tracker | Hành vi, giới hạn tương thích và liên kết evidence |

Không thay endpoint, schema, database, permission, cookie policy, CSRF rotation server, dependencies hoặc lockfile.

## 4. Regression và các tình huống biên

15 ca mới bao phủ stale-tab logout, peer bootstrap đang giữ lock, bootstrap đang xếp hàng không phục hồi phiên sau logout, click logout lặp chỉ một POST, dispose trong hàng đợi, response preflight cũ sau đổi context, actor khác, 401/503/network/metadata sai, POST 403/503 không tự retry, lock được giải phóng sau lỗi và promise theo generation khi không có Web Locks.

Các lượt đã lưu:

- regression-before.log: source cũ 7 Fail / 3 Pass, có một rejection từ race chưa được xử lý trong lượt tái hiện; đây không phải evidence Pass.
- regression-after.log: 31 Pass / 1 Fail, lỗi còn lại là boundary test đang kỳ vọng thiếu GET preflight. Đã cập nhật chính xác contract sequence; không nới status hoặc bỏ assertion bảo mật.
- regression-final.log: 6 files / 70 Pass, gồm lifecycle v1/v2, OTP cooldown, AuthFlow và passcode.
- regression-guard-final.log: source cuối 3 files / 37 Pass, gồm 15 ca multi-tab và các regression session/boundary, sau bổ sung guard promise của generation mới.
- tests.log: full FE 47 files / 304 Pass, maxWorkers=1, không đổi timeout. Full run bao gồm ca guard mới. Các gate static và build đã chạy lại sau thay đổi source cuối.

Các mock chỉ là fetch double trong test, không bổ sung handler nghiệp vụ vào MSW runtime. Cache/UI wiring hiện có tiếp tục dùng onSessionCleared; callback và stale-context behavior được kiểm qua session regressions. Đây không thay chứng minh thao tác Chrome thật.

## 5. API QA thật

Script lưu tại qa-api.mjs, kết quả source cuối qa-api.json; lượt trước guard được giữ tại qa-api-before-guard.json. Script bundle controller FE hiện tại bằng esbuild đã có trong dependency của Vite, không cài thêm package. Lần đầu resolve esbuild ở root package không tìm thấy; đã sửa đường resolve từ dependency Vite trước khi gửi API. Credentials fixture đọc trong memory từ cấu hình local, không in/log OTP, password, Cookie hoặc CSRF. Một lần login dùng OTP mailbox tổng hợp; chỉ cấp/thu hồi session QA, không tạo transfer hay sửa quyền/tài khoản.

| Thuộc tính | Giá trị quan sát |
|---|---|
| API / mailbox | http://127.0.0.1:18090/api/v1 / http://127.0.0.1:18091 |
| Container BE | banking-qa-m7-backend-1 |
| Image BE | sha256:ff7e4183615c09014a5064cf498be3711af21fbfbffdc1076196c02ced9490c0 |
| Image PostgreSQL | sha256:721873c34ceb9f8d8fc265984940dc982404c105f19ad51be9fdc5970a6080ea |
| Image SMS | sha256:c5ba3deef00c7758561a0f03c26f44f10589263d40e732b8748e0d1f38f6dd89 |
| BE source SHA | Chưa xác minh từ image; không gán image có sẵn thành working tree BE hiện tại |
| Actor | qa-sender, synthetic, cookie jar riêng script |
| Cơ chế test | Hai controller FE thật dùng chung cookie jar; lock/signal được mô phỏng trong Node; HTTP và CSRF rotation do BE QA thật xử lý |

Kết quả source cuối: **14 request auth**, 3 nhóm kiểm tra đạt:

1. OTP login → B bootstrap xoay CSRF → cố POST bằng token cũ nhận **403**, GET session còn **200**: tái hiện baseline audit.
2. Logout qua controller đã sửa: GET mới → POST **204**, hai controller clear auth, GET server **401**.
3. Login QA mới → giữ response GET bootstrap của B → A logout hai lần: logout chờ peer, chung một promise và một POST **204**; cả hai clear, GET server **401**.

Session do script cấp đã được thu hồi. Không dừng/recreate stack QA có sẵn. Mỗi request chỉ lưu method/path/status/correlation. Script API không chứng minh Browser Cookie Jar, BroadcastChannel thực, Web Locks thực, UI redirect/cache trên Chrome hoặc cookie Secure/HTTPS.

## 6. Tương thích và điều kiện còn mở

- Web Locks chỉ phối hợp các tab cùng origin dùng cùng FE v1. Với browser không hỗ trợ, vẫn lấy CSRF mới và giữ fail-closed/actor guard; không cam kết tuần tự giữa các tab đồng thời. Không thêm localStorage chứa token hoặc fallback làm giảm bảo vệ server.
- Mất mạng/timeout hoặc context đổi có thể để kết quả server chưa được xác nhận. UI giữ thông báo phù hợp và đường kiểm tra lại phiên; không coi clear local là logout server.
- User/role có thể đổi trên server. Preflight không được chấp nhận actor khác rồi thu hồi phiên của actor đó.
- Chờ Chrome hai tab với MSW tắt: A login, B bootstrap/reload, A logout, cả hai về login và API 401; kiểm lặp đảo tab, click đôi, đổi actor/cache và lỗi mạng. Bằng chứng HTTPS/cookie, UI review và PR vẫn theo FE-TEST-03/FET-13.

## 7. Bàn giao

Đã đồng bộ feature/standards/design/tracker và phiếu. Trạng thái task con **Chờ review — regression và API/controller đạt; browser hai tab còn mở**. Không đóng GAP-05, task cha hoặc mốc merge. Không có phê duyệt BE/Security mới được suy ra từ yêu cầu sửa FE.

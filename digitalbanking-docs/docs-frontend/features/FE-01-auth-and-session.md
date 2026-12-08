# FE-01 — Xác thực và phiên

> M4 v1 ngày 27/11/2026: phiên staff Operations/Admin/Auditor được điều hướng vào khu vực staff chỉ đọc; role ở FE chỉ quyết định menu/route, GET vẫn do BE gate. 403 từ BE loại cache staff, 401 quay lại đăng nhập; logout/đổi phiên xóa cache và hủy request. Browser M4 đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-01 |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

## 1. Mục tiêu và phạm vi

Cung cấp password login, challenge thiết bị mới, trusted-device passcode/FIDO, khôi phục phiên và logout cho mọi user class. Challenge primitive dùng lại cho FE-03/05/08 theo purpose. Register/password recovery và PIN legacy chưa có phạm vi/contract common được duyệt; đối chiếu passcode common và câu hỏi GAP-01 tại [[digitalbanking-docs/docs-frontend/management/08-common-dev2-gap-final-review.md]].

## 2. Nguồn và phụ thuộc

API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

BE v1.1.0 `dev2` mô tả password login hợp lệ đi qua MFA 202; mock v1 cũ trả session 200 ngay đã được bỏ handler để fail closed. Preview session fixture vẫn là dữ liệu chỉ xem, không chứng minh login. Ngày 23/11 người phụ trách FE chốt `/api/v1`, `DB_SESSION; Path=/`, `LOGIN_NEW_DEVICE` và yêu cầu nối auth. FE đã có entry auth v1; API/browser QA và review BE/Security còn mở ở GAP-05. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01-V1-API/2026-11-23-c5469eb/run-01.md]].

FR-001–007, FR-026, FR-040, FR-042–043, UC-001–003/015, AC-001–004/019/024/033 trong [[digitalbanking-docs/docs-common/03. SRS.md]]. Contract 07 §3/6/8.1 và [[digitalbanking-docs/docs-backend/modules/identity/README.md]].

Quy tắc dùng chung tại [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-01 — Session lifecycle]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-03 — Challenge và step-up dùng chung]], [[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-ERR-01 — Lỗi và thông báo]].

## 3. Màn hình và điều hướng

AUTH-LOGIN và AUTH-CHALLENGE theo [[digitalbanking-docs/docs-frontend/standards/01-architecture.md#FE-ARCH-03 — Route và điều hướng]]. Session hiện có đi tới vùng được phép. Multi-role có menu/workspace chỉ chứa capability đã chốt. Challenge route cần memory context, thiếu context quay lại login với thông báo xác minh lại.

### Design UI của màn hình

- [[digitalbanking-docs/docs-frontend/design/screens/AUTH-LOGIN.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/AUTH-REGISTER.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/AUTH-RECOVERY.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/AUTH-WORKSPACE.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/AUTH-CHALLENGE.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/APP-BOOTSTRAP.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/ERROR-FORBIDDEN.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/ERROR-NOT-FOUND.md]].

Trạng thái đã có code và các vùng chờ cập nhật được ghi trong từng file. Quy tắc cập nhật tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 4. Luồng người dùng

1. Bootstrap gọi getSession. Thành công phục hồi metadata/CSRF, anonymous mở login, network error cho thử lại.
2. Nhập username/password và metadata thiết bị được phép, gọi login.
3. 200 nhận user/session và chuyển vùng được phép. 202 nhận challenge, hiển thị maskedDestination/expiresAt.
4. Gọi verifyOtp. Thành công nhận session, OTP sai cập nhật lỗi/attempts, expired/locked theo FE-AUTH-03.
5. Thiết bị tin cậy có thể gọi loginPasscode hoặc loginFido theo contract.
6. loginFido begin gửi username/deviceRef để nhận 202/options, browser thực hiện WebAuthn rồi finish theo cùng operationId.
7. Logout gọi server, xử lý local và đa tab theo FE-AUTH-01.

## 5. Trạng thái giao diện

| Trạng thái | UI |
|---|---|
| Boot/loading | Logo và trạng thái khôi phục, chờ session |
| Anonymous | Form login |
| Authenticating | Khóa submit, giữ nội dung hợp lệ |
| Challenge | Method được phép, nơi nhận masked, countdown, resend |
| Invalid/locked/expired | Lỗi trong flow và action restart theo contract |
| Session expired | Thông báo và login lại |
| Network error | ErrorPanel, retry có kiểm soát |

## 6. Thành phần và dữ liệu

LoginForm, ChallengeDialog/Page, DeviceMethodPicker, SessionProvider. Password/OTP chỉ ở form memory. Session metadata và CSRF theo FE-AUTH-01, device identifier chỉ lưu theo policy được duyệt tại GAP-04. Challenge context riêng theo purpose.

## 7. Tương tác API

| operationId | Method / path | Sử dụng |
|---|---|---|
| login | POST /auth/login | 200 session hoặc 202 challenge |
| loginPasscode | POST /auth/passcode | Thiết bị trusted |
| loginFido | POST /auth/fido/verify | Begin 202/options, finish 200 |
| verifyOtp | POST /auth/otp/verify | Challenge login |
| verifyStepUp | POST /auth/step-up/verify | Shared primitive cho request nhạy cảm |
| resendChallenge | POST /auth/challenges/{challengeId}/resend | Metadata challenge mới theo server |
| getSession | GET /auth/session | Bootstrap |
| logout | POST /auth/logout | Thu hồi phiên |

Path tương đối với /api/v1. DTO và response theo OpenAPI.

## 8. Validation và thông báo

Username normalize theo 07, password giữ nguyên. OTP/passcode là string theo schema. 401 AUTH_OTP_INVALID ở challenge, 401 session expired ở session. 423/410/429 hiển thị theo API-ERR-01, attempts/TTL từ server.

VP-04 tách thời hạn chờ theo `Retry-After` của verify và resend trong flow đăng nhập. Resend bị giới hạn vẫn cho phép xác minh mã còn hiệu lực. Verify bị giới hạn khóa nhập và xác minh tới mốc máy chủ trả về. Challenge terminal hoặc quá TTL dừng cả hai thao tác, còn đường đăng nhập lại.

## 9. Trường hợp đặc biệt

Double submit bị khóa. Challenge context hết khi đổi user/purpose. Resend vô hiệu OTP nhập cũ. Tab sleep tính lại countdown. WebAuthn cancel/unsupported cho fallback được phép. Thay đổi phiên trong lúc request đang chạy loại response cũ. Logout offline báo kết quả server chưa xác nhận.

VP-05 cho phép logout v1 lấy lại CSRF và gửi lại đúng một lần sau 403, nếu session vẫn khớp actor và thời điểm hết hạn tuyệt đối của phiên đang logout. Tín hiệu đa tab chỉ dùng để dọn phiên và cache local. Browser kiểm 204, 401 ở cả hai tab và lỗi mạng chưa xác nhận theo [phiếu VP-05](../../integration-e2e-audit/evidence/VP-05/2026-12-04-152109-952044a/run.md).

## 10. Tiêu chí nghiệm thu

- FET-01 chứng minh login 200/202, bootstrap reload, logout và session expiry theo AC-001/003/004.
- FET-02 chứng minh OTP sai/resend/expired/locked và passcode/FIDO fallback theo AC-002/033.
- FET-13 chứng minh CSRF, role redirect, cache isolation/đa tab theo AC-024/030.
- Password/OTP/session secret được kiểm tra theo FE-SEC-03.

## 11. Liên kết triển khai

FE-01-01 và FE-01-02 tại [[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]]. Các điều chỉnh client/session được triển khai qua FE-FND-02 và FE-01-01. Evidence mới gắn task và FET ID theo [[digitalbanking-docs/docs-frontend/evidence/README.md]].

## 12. Vấn đề cần chốt

GAP-04 về enrollment/provider, GAP-05 về session/cookie và tên login challenge purpose, GAP-07 về capability. GAP-01 cho register/recovery/PIN. Tracker sở hữu quyết định và trạng thái các GAP.

## 13. Quyết định baseline FE/mock ngày 14/11/2026

Người phụ trách FE chọn SESSION_TOKEN/Path=/api/LOGIN_MFA theo Security. Đã chốt giữ v1 và tạo v2 riêng; triển khai mới theo v2 Draft FE/mock, session client/UI tiếp tục ở task riêng theo [[digitalbanking-docs/docs-frontend/decisions/ADR-002-session-security-contract-alignment.md]]. Không tự coi login/session tích hợp đã được nghiệm thu hoặc đóng GAP-05 từ lựa chọn này.

## 14. Shared client/session ngày 17/11/2026

Task con FE-FND-02-CLIENT-SESSION đã triển khai module nền tảng độc lập cho login 200/202, getSession và logout 204 theo v2 FE/mock; runtime metadata guards, CSRF, expiry/network distinction, stale-response cancellation, cleanup callback và signal đa tab. Chưa nối vào các màn/route APP-BOOTSTRAP/AUTH-LOGIN; verifyOtp/passcode/FIDO và capability mapping không thuộc thay đổi này. UI hiện tại vẫn là preview legacy đã duyệt, nên design/layout không đổi. FE-01-01 còn cần wiring và review UI; FET-01/13 mới có subset unit/MSW, chưa phải API/browser pass. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CLIENT-SESSION/2026-11-17-6bceb5d/result.md]].

## 15. FE-01-01 — nối preview v2 ngày 17/11/2026

Phần mới sau giai đoạn mục14: preview `authPreview=v2` trong dev/mock đã nối form AntD/RHF/Zod username/password, login200/202, verifyOtp/resend, bootstrap và logout vào memory controller. Base tường minh `/api/v2`; v1/legacy viewer giữ riêng. Device metadata tùy chọn chưa tự tạo/persist. OTP 6–8 chữ số theo YAML; 401 sai OTP giữ flow, 404/409/410/423 dừng challenge; resend lấy lại metadata và xóa input, không tự đặt max-resend/cooldown. Mọi API ngoài handler vẫn fail closed theo MSW hiện hành.

Người phụ trách FE chốt trong chat 17/11: “Chốt màn phiên chung cho mọi role; chưa nối nghiệp vụ (đề xuất)” và “Cho phép cờ fixture dev/test, xóa khi logout (đề xuất)”. Màn sau login dùng metadata + logout cho mọi role, chưa mapping quyền/route nghiệp vụ (GAP-07 vẫn mở). Cờ `digitalbanking.fixture.v2.signedIn=1` chỉ tái dựng fixture tổng hợp, không chứa user/password/OTP/CSRF/token. Hai channel fixture/session chỉ truyền tín hiệu; không chứng minh runtime đa tab/cookie của BE. Logout lỗi vẫn clear UI/flag, giữ thông báo chưa xác nhận thu hồi máy chủ; cùng trang có thể kiểm tra lại session fixture.

Host nối callback để hủy/xóa QueryClient, transfer/operator intent và metadata legacy khi context thay đổi; không dựng DTO/token legacy từ user v2. Thử nghiệm component host dùng thật controller/MSW kiểm tra login/MFA, khôi phục fixture khi remount và logout. Evidence giữ riêng nền tảng119 tests trước đó; thay đổi hiện tại chưa commit. FET-01/02/13 mới đạt subset unit/component/MSW; chưa browser, API thật, CSRF/cookie security, permission hoặc passcode/FIDO. FE-01-01/FE-01-01-MOCK Đang làm, chờ browser và review UI. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-17-6bceb5d/result.md]].

Cập nhật18/11/2026: browser17/11 đã hiển thị login và màn phiên chung sau reload; lỗi first-load đã thêm gate chờ ServiceWorker.controller trước mount. Bản sửa chưa retest browser do IAB18/11 không attach được. Các giới hạn browser nêu trên tiếp tục mở; kết quả cuối ở [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-17-6bceb5d/result.md]].

## 16. Phản hồi bố cục login ngày18/11

User gửi ảnh và yêu cầu hai nửa hình/form, logo/tên dự án hiện tại, không CAPTCHA/hotline. Đã đổi preview v2 sang AuthSplitLayout, Brand DB/Digital Banking; mobile ưu tiên form, artwork tái dùng ảnh được cung cấp. Không thêm/xóa operation, payload, state/session policy; OTP LOGIN_MFA giữ nguyên. Browser subset mới: required validation, login200, reload giữ fixture, logout và reload anonymous; chưa đủ FET-01/02/13 toàn bộ hoặc nghiệm thu API thật. Bố cục có mốc review riêng FE-01-01-LOGIN-UI, parent/mock lifecycle còn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/layout-result.md]].


### Cập nhật ngày 18/11/2026 — CUSTOMER sau đăng nhập

Người phụ trách FE chốt trong chat: “tôi muốn sau khi đăng nhập thành công thì vào phần dashboard của customer, và trên màn hình chính của customer thì bỏ phần hiển thị trạng thái hoạt động của tài khoản ( đang hoạt động )”. Quyết định này thay thế phần giữ màn phiên chung sau login **đối với CUSTOMER**: trong preview auth v2, người dùng có userType và role CUSTOMER đến tổng quan `/customer?authPreview=v2`, dùng cùng controller phiên; không seed phiên customer riêng. Màn tổng quan không hiển thị status tài khoản; chi tiết vẫn đọc status theo contract. Vai trò khác giữ màn phiên chung; chưa chốt mapping GAP-07. Preview riêng vẫn tồn tại. Bản mock đang chờ review, không chứng minh runtime v2 hay quyền/ownership BE. Chi tiết: [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-03.md]].

## VP-24 · Kiểm chứng trên demo HTTPS (05/12/2026)

SPA đóng gói đã kiểm Chrome với API thật qua Nginx TLS: username/password → OTP → cookie `DB_SESSION` đủ flags/Max-Age → session reload/account deep link → logout và 401 sau thu hồi. CSRF sai/vắng bị chặn, không phát sinh transfer. Auth flow dùng CSP nonce cho CSS Ant Design và Zod `jitless`; không đổi contract auth v1. Gate review Security và phạm vi còn mở được tách trong [phiếu VP-24](../../integration-e2e-audit/evidence/VP-24/2026-12-05-000818-6304243/run.md).


## FINAL-2026-12-05 — Trusted credential (thiết kế đã chốt, kiểm chứng riêng)

DEC-FINAL-002 mở enrollment/list/revoke và login native PIN/sinh trắc bằng WebAuthn UV. User vừa hoàn tất MFA (≤5 phút) chọn đăng ký, xác nhận bằng authenticator, nhận trust 30 ngày. Danh sách chỉ credential của actor; revoke thu hồi session gắn credential. Password+OTP giữ fallback. Legacy raw-PIN request không thể bypass proof. Hợp đồng API/OpenAPI v1 và FET-02/13 được mở rộng cùng implementation; không coi phần mô tả này là evidence PASS. Phiếu: `evidence/FE-FINAL-CREDENTIALS/2026-12-05-af35c5d/run-01.md`.


## Cập nhật FINAL — 05/12/2026

FINAL v1: nút native login và TrustedDevicePanel dùng WebAuthn browser thật, owner list/enroll/revoke, hủy ceremony khi đổi phiên, fallback password+OTP. Không truyền raw PIN. Public UUID hint được phép theo DEC-FINAL-002; xem source shared/auth/webauthn.ts và evidence FE-FINAL-CREDENTIALS.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].

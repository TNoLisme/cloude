# FE-01 — Xác thực và phiên

> Trong bản FE-REL-V1-AUDIT-14, mật khẩu → OTP, đăng nhập thiết bị tin cậy bằng WebAuthn theo capability, quản lý tại /security/devices. Step-up chuyển tiền/phê duyệt dùng OTP. Xem [bàn giao](../management/26-audit-be-v14-compatibility.md).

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

### FE-01-01-MULTITAB-LOGOUT — P0 ngày 03/12/2026

Runtime v1 logout xóa dữ liệu local, lấy CSRF mới qua GET session rồi POST logout trong một lượt Web Lock cùng origin dùng chung với bootstrap/cấp phiên. Refresh phục vụ logout không mở lại dashboard/metadata UI. Signal tới peer chỉ chứa invalidate và phát sau khi lượt logout kết thúc; không abort bootstrap peer trước bước lấy CSRF mới. UI chỉ báo “Đã đăng xuất” khi server trả 204; lỗi/actor khác/context cũ không được ghi nhận thành công. Không tự retry 403 hoặc sửa policy BE. [Nguồn yêu cầu, chi tiết và kiểm chứng](../evidence/FE-01-01-MULTITAB-LOGOUT/2026-12-03-c1092cc/run-01.md). Browser/API và mức nghiệm thu được ghi riêng; không đóng FET-13/task cha từ unit test.

### FE-01-01-OTP-COOLDOWN — sửa P0 ngày 02/12/2026

Login OTP dùng cùng form cho runtime v1 và preview v2. `Retry-After` từ `resendChallenge` chỉ chặn gửi lại; ô OTP và `verifyOtp` tiếp tục dùng mã hiện tại còn hiệu lực. `Retry-After` từ `verifyOtp` chặn riêng việc xác minh. Gửi lại thành công hoặc lỗi không xóa thời gian chờ của verify, không reset attempts tại FE. Mỗi thao tác vẫn dùng khóa request chung để tránh verify/resend đồng thời. Hết hạn theo `expiresAt`, mã terminal và phương thức chưa hỗ trợ khóa cả hai thao tác. Không tự retry.

Chỉ đạo người dùng và kết quả thực hiện tại [phiếu P0-OTP](../evidence/FE-01-01-OTP-COOLDOWN/2026-12-02-c1092cc/run-01.md). Không suy ra FET-02 hoặc task cha đã nghiệm thu từ sửa lỗi này.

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

## 9. Trường hợp đặc biệt

Double submit bị khóa. Challenge context hết khi đổi user/purpose. Resend vô hiệu OTP nhập cũ. Tab sleep tính lại countdown. WebAuthn cancel/unsupported cho fallback được phép. Thay đổi phiên trong lúc request đang chạy loại response cũ. Logout offline báo kết quả server chưa xác nhận.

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

### Cập nhật ngày 29/11/2026 — Bố cục login OTP

Màn AUTH-CHALLENGE dùng cách trình bày mới theo ảnh người phụ trách FE cung cấp. Đồng hồ góc trên bên phải đọc `expiresAt` từ challenge, sáu ô hiển thị mặc định và có thể nhập mã 7–8 chữ số theo contract. Kiểm chứng Chrome QA v1 và preview v2 MSW ở [OTP UI run-01](../evidence/FE-01-01-OTP-UI/2026-11-29-c1092cc/run-01.md).

### Passcode v1 — 30/11/2026

Theo DEC-ID-PASSCODE-20261130 và OpenAPI1.3.0, v1 có login nhanh bằng passcode6–8 số chỉ khi server xác nhận cookie DB_DEVICE còn hiệu lực, không lưu proof ở FE. Login mật khẩu vẫn OTP. Màn /security/passcode quản lý đăng ký/đặt lại/quên thiết bị: chỉ phiên password+OTP, từng thao tác phải OTP mới; đổi/đặt lại hủy các đăng ký cũ và session passcode. CanManage do server trả. Secret chỉ ở input/request memory, xóa sau gửi/kết thúc; countdown dùng expiresAt, Retry-After điều khiển thử lại. Feature mặc định tắt, v2/mock cũ không tự hỗ trợ lifecycle mới.

Shared step-up nhận OTP/PASSCODE theo challenge server; PASSCODE có fallback OTP giữ ID/budget/binding/expiry. Không tự mở approval write UI staff: người dùng chốt chỉ API/helper dùng chung, staff vẫn chỉ đọc. Bằng chứng và giới hạn tại [run-01](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md); FIDO enrollment vẫn ngoài phạm vi.

## FE-FND-03-UIUX — 04/12/2026

Passcode login hiện lỗi local theo field, focus lỗi đầu khi submit; username/passcode không hợp lệ không phát request. Chọn phương thức nhận focus h1; quay về password trả focus cho nút chuyển phương thức. Settings có helper/error/aria cho device name, OTP/passcode/confirm, thời điểm hết hạn và focus challenge/opener. Xóa secret sau xử lý và mọi khóa quyền/busy/Retry-After giữ nguyên. Host customer/staff lazy có loading và lỗi tải giao diện, không thay session lifecycle. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

BankingAppearance chỉ bọc renderAuthenticated. Login/password/passcode picker và login OTP chưa redesign, chờ người dùng chốt riêng. Security/passcode sau login đổi shell/panel thiết bị/setup/lưu ý; quyền, OTP, busy/cooldown, cảnh báo hậu quả reset và secret clearing giữ nguyên. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].

## FE-01-01-LOGIN-MESSAGES — 12/12/2026

Quyết định từ chat người dùng: chỉ hiện lỗi sai tên đăng nhập/mật khẩu trên form login, bỏ phần kiểm tra lại phiên và ghi chú đăng ký/khôi phục đang chờ hợp đồng. V1/v2 dùng thông báo chung AUTH_INVALID_CREDENTIALS, không hiển thị code/mã hỗ trợ hoặc lỗi API khác; ẩn flow notice khi anonymous. Validation nhập liệu và cơ chế khóa request/Retry-After vẫn áp dụng. Không đổi bootstrap/OTP/thu hồi phiên phía BE. Đây là ngoại lệ UI login so với thông báo session/logout và API-ERR-01 ở các mục lịch sử; không thay việc phân loại kết quả server trong controller. [Evidence](../evidence/FE-01-01-LOGIN-MESSAGES/2026-12-12-f9e549f7/run-01.md); chờ review, không đóng FET-01/13/task cha.

### FE-01-01-QUICK-LOGIN-UI — 12/12/2026

Theo ảnh và yêu cầu người dùng: tách lựa chọn PIN/sinh trắc/FIDO khỏi submit mật khẩu bằng phân cách/khoảng cách, trình bày box có icon/nhãn chính-phụ/mũi tên. Giữ toàn bộ điều kiện capability/browser/device, username validation, pending/cooldown và loginWithDevice; chỉ đổi UI, không đổi API/security. Chờ người dùng review. [Design](../design/screens/AUTH-LOGIN.md), [phiếu và checks](../evidence/FE-01-01-QUICK-LOGIN-UI/2026-12-12-4ddaf17c/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Khu vực Bảo mật của khách hàng bỏ liên kết “Về khu vực làm việc”. Điều hướng Trang chủ vẫn có trong trình đơn. Không thay đổi nút quay lại hay quyền của nhân viên. [Phiếu kiểm tra](../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

## Mã PIN giao dịch trong Bảo mật — 14/12/2026

Tại `/security/devices`, CUSTOMER xem trạng thái PIN giao dịch và thiết lập bằng mật khẩu đăng nhập nếu chưa có PIN. Khi đổi PIN, chọn PIN hiện tại hoặc mật khẩu đăng nhập. Đổi PIN thành công thu hồi proof chuyển tiền đã cấp. Mã PIN giao dịch dùng cho chuyển tiền, tách khỏi passcode đăng nhập thiết bị. Nguồn: DEC-TX-PIN-20261214 và API-AUTH-09–11.

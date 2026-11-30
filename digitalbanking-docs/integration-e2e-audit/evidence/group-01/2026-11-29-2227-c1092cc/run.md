# Nhóm 01 · Đăng nhập, xác thực và phiên

**Kết luận.** Login password → OTP hoạt động cho Customer và Staff. Ba điểm cản nghiệm thu là màn OTP khóa xác minh sau khi hết lượt gửi lại, đăng xuất từ tab cũ để lại phiên hoạt động trên BE, và sự kiện login/lockout chưa được ghi bền vào audit theo thiết kế. Passcode/FIDO end-to-end còn thiếu đầu vào và entry UI.

## 1. Bản chạy

| Thuộc tính | Giá trị |
|---|---|
| Ngày và phạm vi | 29/11/2026, bắt đầu 22:27 Asia/Ho_Chi_Minh. Chat “Hãy chạy tiếp nhóm tiếp theo”. Gồm E2E-AUTH-01/02/03. |
| FE/BE | `codex/fe-be-v1-integration@c1092cc9a42cec2896980ddcb3c55aacc10a8280`. Working tree có tài liệu audit. BE dùng lại image ID `sha256:1fe85ba25c852c233e1aae4d67ade0d013d1b2d56b2161ce910db014b2fb41e1` từ nhóm 00. |
| Contract | OpenAPI `1.2.0`, base `/api/v1`, SHA-256 `a2c385c74b827cba9e355507e2129ff0aadebe12330a3663ec4df2ddf2dd6a3b` |
| QA | Docker project `banking-audit-group01-c1092cc`, PostgreSQL 16 và Flyway V1–V26, profile local, dữ liệu và mailbox synthetic riêng. FE 5180 proxy tới BE 18090, mailbox 18091 và DB 15439 trên loopback. MSW tắt. Node 22.14.0, pnpm 10.34.9, Chrome 152.0.7977.82 qua Playwright 1.65.1. |
| Nguồn | [Nhóm 01](../../../groups/01-auth-session.md), [BRD/SRS và phạm vi](checks/requirements.md), [kết quả nhóm 00](../../group-00/2026-11-29-2202-c1092cc/run.md) |

Chrome và API runner chỉ ghi status, Problem code, Retry-After và correlation. 47/47 correlation trong các ca Chrome và kiểm trusted entry khớp access log QA BE. OTP, cookie value và CSRF value được xử lý trong bộ nhớ của runner. [Tổng hợp correlation](backend/correlation.json)

## 2. Kết quả theo task

| Task / ca | Kết quả | Quan sát có bằng chứng |
|---|---|---|
| **E2E-AUTH-01 A · Password và OTP** | **Pass luồng chính** | Password trả 202, purpose `LOGIN_NEW_DEVICE`, protected session còn 401. OTP đúng trả 200 và mở workspace Customer/Operations theo role. [OTP](browser/customer-otp.png) · [Customer](browser/customer-workspace.png) · [Staff](browser/staff-workspace.png) |
| **E2E-AUTH-01 B · OTP sai, hết hạn, khóa, dùng lại** | **Pass các ca đã chạy** | OTP sai trả 401 và UI giữ challenge. Lần sai thứ 5 và mã đúng sau khóa đều trả 423 `AUTH_CHALLENGE_LOCKED`. OTP đã dùng trả 409 khi thử xác minh lại. Protected session vẫn 401 sau mã sai hoặc challenge khóa. Sau TTL thực, BE trả 410 `AUTH_OTP_EXPIRED`, không cấp cookie và DB chuyển EXPIRED. Browser tua đồng hồ 301 giây để kiểm thông báo và nút bị khóa. [Sai OTP](browser/wrong-otp.png) · [Khóa OTP](browser/otp-locked.png) · [UI hết hạn](browser/otp-expiry-browser-clock.png) · [Hết hạn trên BE thật](api/otp-expiry-runtime.json) |
| **E2E-AUTH-01 C · Resend** | **BE Pass, FE Fail** | Gửi sớm trả 429, Retry-After 59–60 giây. Ba lượt gửi lại qua UI trả 202, giữ challenge và nhận mã mới. Mã cũ bị 401, một lần thử đã dùng vẫn được giữ. Lần gửi lại thứ tư trả 429 với Retry-After 300 giây. FE vô hiệu ô nhập OTP trong thời gian đó, khiến người dùng không xác minh được qua UI. Cùng mã mới nhất xác minh qua BE trả 200. [Cooldown](browser/resend-cooldown.png) · [Giới hạn resend](browser/resend-quota.png) · [Kết quả request](api/browser.json) |
| **E2E-AUTH-02 A · Password lockout** | **Pass khóa tạm, thiếu tầng khóa tài khoản** | Bốn lần sai trả 401. Lần thứ 5 và mật khẩu đúng sau đó đều trả 423 `AUTH_ACCOUNT_LOCKED`. DB có `failed_attempt_count=5`, trạng thái LOCKED và deadline còn hiệu lực. Quy tắc khóa tài khoản sau 3 lần khóa/24 giờ có trong BRD/SRS và còn thiếu theo phạm vi BE. [Ảnh lockout](browser/account-lockout.png) · [Đối chiếu DB](backend/qa-auth.txt) · [Yêu cầu](checks/requirements.md) |
| **E2E-AUTH-02 B · Bootstrap và CSRF** | **Pass QA HTTP** | Reload giữ workspace và server đổi CSRF. Logout thiếu CSRF trả 403, logout đúng ở một tab trả 204, kiểm lại phiên trả 401. Cookie `DB_SESSION` có HttpOnly, SameSite=Strict, Path=/ và Secure=false theo QA HTTP. Phần HTTPS ingress còn mở ở GAP-05. [Reload](browser/customer-reload.png) · [HTTP](api/browser.json) |
| **E2E-AUTH-02 C · Phiên và đổi actor** | **Pass timeout BE, Fail FET-13 đa tab** | BE Testcontainers đạt idle/absolute timeout qua fixture. Tab A đã login, tab B mở lịch sử và bootstrap session 200. Tab A bấm Đăng xuất nhận 403 `AUTH_FORBIDDEN`, UI về login với cảnh báo chưa thu hồi, BE vẫn trả session 200. Test đổi Customer → Operations sau logout một tab không hiển thị lịch sử Customer trên direct URL cũ. [Hai tab](browser/two-tab-logout.png) · [Đổi actor](browser/staff-customer-deep-link.png) · [Ca timeout](checks/executed.md#be-testcontainers) |
| **E2E-AUTH-03 A/C · Trusted-device dương tính** | **Blocked GAP-04** | Không có lựa chọn passcode/FIDO trên login v1. Passcode dương tính đang bị chặn theo DEC-ID-009. FIDO cần entry UI, RP/origin đã chốt và trusted credential được provision. [Ảnh login](browser/login-password-entry.png) · [Đối chiếu nguồn](checks/requirements.md) |
| **E2E-AUTH-03 B · Từ chối và fallback** | **Pass nhánh QA đã chạy** | Passcode trên thiết bị chưa provision trả 403 `AUTH_DEVICE_NOT_TRUSTED`. FIDO bị tắt ở QA trả 503 `SERVICE_UNAVAILABLE`. Phiên vẫn 401, password mở một challenge mới 202. FIDO HTTP fixture BE 33/33 đạt, gồm fallback password + OTP. [HTTP và phạm vi](api/trusted-and-expiry.json) · [BE fixture](checks/executed.md#be-testcontainers) |

BE Testcontainers đạt **178/179**. Ca xác minh OTP sau lỗi gateway trả 409 trong khi test kỳ vọng 503. Chi tiết lệnh, vị trí assertion và các ca timeout ở [kết quả thực thi](checks/executed.md).

## 3. Phát hiện cần review

| Phát hiện | Yêu cầu và tác động | Người phụ trách / điều kiện kiểm lại |
|---|---|---|
| **Xác minh OTP bị khóa theo giới hạn resend** | FR-004 / AC-003. `Retry-After: 300` cho lần gửi lại thứ tư làm ô OTP và nút verify bị vô hiệu đến lúc mã hết hạn, dù BE vẫn chấp nhận mã. | FE tách trạng thái cooldown resend khỏi verify theo contract đã chốt. Chạy lại từ lần gửi lại thứ nhất đến thứ tư và xác minh mã hiện tại qua UI. |
| **Đăng xuất đa tab không thu hồi phiên** | FR-006 / AC-004 / FET-13. Sau bootstrap của tab B, logout tab A trả 403, GET session trả 200. Cùng mẫu lỗi đã thấy ở nhóm 00. | FE/BE/Security đối chiếu vòng đời CSRF và phiên. Rerun hai tab phải cho logout 204 và session cũ 401. |
| **Thiếu audit bền cho login và lockout** | FR-007/035, AC-019 và design Audit §5.2/8.3. QA có login thành công/thất bại và khóa tài khoản. Trong `banking.audit_log` chỉ có ba dòng `AUTH_CHALLENGE_RESENT` trong nhóm action `AUTH_*`. Adapter hiện ghi security log cho login/lockout và chỉ gọi provider bền trên các nhánh challenge đã chọn. | BE Identity/Audit đối chiếu C2 khi tạo session và C3 khi login fail/lockout, xác nhận correlation trên bản ghi bền. [DB](backend/qa-auth.txt) · [Thiết kế Audit](<../../../../docs-common/design/01. audit-traceability.md>) |
| **Thiếu tầng khóa tài khoản 3 lần/24 giờ** | BRL-003 / FR-005. BRD/SRS ghi yêu cầu, bàn giao BE ghi chưa triển khai. | BA/BE Identity rà trạng thái quyết định và cung cấp kịch bản kiểm tầng khóa thứ hai. [Yêu cầu](checks/requirements.md) |
| **Thiếu trusted-device end-to-end** | FR-002/003 / AC-002. Passcode dương tính bị chặn và FIDO chưa có UI hoặc bộ thông tin provision cho browser. | FE/BE/Security xử lý GAP-04 và bàn giao credential, RP ID/origin, đường nhập/FIDO trên FE. |
| **Mã lỗi khác kỳ vọng sau lỗi gateway OTP** | FR-004/042. Test fixture đã thấy login 503 khi gateway hỏng. Verify mã chưa gửi trả 409, test kỳ vọng 503. | BE Identity đối chiếu quyết định lỗi của nhánh verify challenge đã bị vô hiệu và chạy lại ca. [Kết quả](checks/executed.md#be-testcontainers) |

Các trạng thái trên thuộc đúng phạm vi đã chạy. Review của người dùng đang chờ.

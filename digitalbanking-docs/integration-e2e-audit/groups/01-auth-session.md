# Đăng nhập, xác thực và phiên

Nguồn [BRD](<../../docs-common/02. BRD.md>) BP-001, BRL-001–007, [SRS](<../../docs-common/03. SRS.md>) UC-001–003, AC-001–004, AC-019/023/024, [API contracts](<../../docs-common/07. API contracts.md>) §3 và §8.1, [Security](<../../docs-common/design/04. security.md>) §4–5, [FE-01](../../docs-frontend/features/FE-01-auth-and-session.md), [màn đăng nhập](../../docs-frontend/design/screens/AUTH-LOGIN.md), [màn OTP](../../docs-frontend/design/screens/AUTH-CHALLENGE.md) và [chuẩn FE auth](../../docs-frontend/standards/04-auth-and-security.md). Đối chiếu `GAP-04/05` và handoff v1 trước khi chọn kỳ vọng.

## E2E-AUTH-01

**Password → OTP → workspace.** Dùng CUSTOMER và một staff tổng hợp, phiên sạch, mailbox QA có tin mới đúng người dùng/challenge. Operation `login`, `verifyOtp`, `resendChallenge`, `getSession`.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Nhập password hợp lệ với bối cảnh yêu cầu MFA. UI hiện thử thách v1, mailbox nhận OTP, OTP đúng tạo phiên. CUSTOMER vào workspace khách hàng, staff vào workspace theo vai trò. | Ảnh thử thách với ô OTP trống và workspace theo từng actor, status/role/session schema và correlation |
| B | Dùng fixture riêng cho OTP sai, hết hạn, đã dùng và vượt số lần thử theo chính sách. UI báo lỗi tương ứng, endpoint yêu cầu phiên tiếp tục từ chối khi chưa xác thực thành công. | Ảnh lỗi, response code và audit cần có |
| C | Gửi lại OTP từ UI khi được phép. Kiểm cooldown/quota, binding với challenge theo contract, lỗi khi gửi lại quá giới hạn và nội dung mailbox đã lọc. | Ảnh trạng thái gửi lại, response/Retry-After theo hợp đồng và metadata mailbox |

## E2E-AUTH-02

**Khóa đăng nhập và vòng đời phiên.** Dùng tài khoản có thể khóa trong DB QA riêng và hai actor để kiểm đổi phiên. Operation `login`, `getSession`, `logout`.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Theo ngưỡng BRL-003 đang áp dụng, thực hiện ca sai password và khóa tạm/khóa tài khoản qua fixture/suite đã có. Xác nhận khóa ở BE, UI hiện lỗi, audit phù hợp. | Ảnh lỗi khóa, status/Problem và audit event |
| B | Đăng nhập, reload trang được bảo vệ và đọc lại phiên. Kiểm tên/path/cờ cookie, vòng đời CSRF và schema role/privilege v1 theo GAP-05. Ca CSRF dùng suite QA cho request ghi có hoặc thiếu token khi có hành động đã đủ điều kiện. | Ảnh workspace sau reload, thuộc tính cookie đã lọc, kết quả CSRF và phiên |
| C | Dùng điều kiện kiểm soát thời gian đã có để kiểm idle và absolute timeout. Logout ở một tab, truy cập trang bảo vệ ở tab khác, sau đó đổi actor. Phiên cũ bị từ chối và dữ liệu cũ được dọn. | Ảnh phiên hết hạn/đăng nhập lại, status API, evidence đổi tab và đổi phiên |

## E2E-AUTH-03

**Thiết bị tin cậy, passcode/FIDO và fallback.** Cần trusted credential đã được seed/bàn giao, browser hỗ trợ và contract RP/origin/enrollment được chốt cho phạm vi test. Operation `loginPasscode`, `loginFido`. Ghi rõ theo `GAP-04` nếu thiếu UI, provider hoặc fixture.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Từ lối vào chính thức trên thiết bị đủ điều kiện, xác thực passcode và FIDO theo từng phương thức được bàn giao. Xác nhận session, workspace và audit. | Ảnh lựa chọn và workspace, browser/credential loại đã lọc, trạng thái API |
| B | Dùng ca thiết bị chưa tin cậy, xác thực thất bại hoặc thiết bị thiếu phương thức. Kiểm từ chối và fallback password/OTP theo policy. | Ảnh thông báo/fallback, response và hậu điều kiện phiên |
| C | Kiểm nguồn enrollment/provisioning và đường dẫn UI được chốt. Báo riêng mức chứng minh của endpoint verify và của toàn luồng người dùng. | Link tài liệu và kết quả quan sát, GAP khi thiếu |

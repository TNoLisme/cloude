# Identity/Auth — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Password đúng trả202 OTP, session sau proof challenge SENT; opaque DB_SESSION+CSRF hoặc bearer, idle15m/absolute8h/logout. Lockout/OTP attempt/resend theo app.security. WebAuthn enrollment/list/revoke và signed login có owner/UV/RP/origin/counter khi bật. `/auth/passcode` legacy không có positive flow; `/auth/passcode/verify` alias WebAuthn native UV, không gửi PIN. Staff directory Admin+ROLE_MANAGE bounded keyset.

StepUpChallengePort tạo/verify/consume binding purpose/user/customer/hash/key; transfer hiện dùng OTP. IdentityRoleCommand áp thay đổi đã được Admin duyệt, expected assignment version. Provider session thật đã ghép với Common, CustomerDeliveryContact/OtpGateway/AuditModuleApi có runtime; không còn blocker “chưa có SessionAuthenticator”. FIDO mặc định tắt, OTP cần contact/gateway hợp lệ; không dùng metadata client để trust. Recent MFA dựa session server-side5m, không client timestamp.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity)
- [IdentityRoleCommand](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/IdentityRoleCommand.java)
- [IdentityUserQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/IdentityUserQuery.java)
- [StaffDirectory](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/StaffDirectory.java)
- [StepUpChallengePort](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/StepUpChallengePort.java)
- [AuthController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/AuthController.java)
- [FidoController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/FidoController.java)
- [PasscodeController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/PasscodeController.java)
- [StaffDirectoryController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/StaffDirectoryController.java)
- [StepUpVerificationController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/StepUpVerificationController.java)
- [TrustedDeviceController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/TrustedDeviceController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [BE-ID-DOC-01](BE-ID-DOC-01.md)
- [BE-ID-IMP-02](BE-ID-IMP-02.md)
- [BE-ID-IMP-03](BE-ID-IMP-03.md)
- [BE-ID-IMP-04](BE-ID-IMP-04.md)
- [BE-ID-IMP-05](BE-ID-IMP-05.md)
- [BE-ID-IMP-06](BE-ID-IMP-06.md)
- [BE-ID-IMP-07](BE-ID-IMP-07.md)
- [BE-ID-IMP-08](BE-ID-IMP-08.md)
- [BE-ID-IMP-09](BE-ID-IMP-09.md)
- [BE-ID-IMP-10](BE-ID-IMP-10.md)
- [BE-ID-IMP-11](BE-ID-IMP-11.md)
- [BE-ID-IMP-12](BE-ID-IMP-12.md)
- [BE-ID-IMP-13](BE-ID-IMP-13.md)
- [BE-ID-TEST-01](BE-ID-TEST-01.md)
- [BE-ID-TEST-02](BE-ID-TEST-02.md)
- [BE-ID-TEST-03](BE-ID-TEST-03.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.

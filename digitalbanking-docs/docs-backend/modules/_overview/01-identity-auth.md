# Identity/Auth — tổng quan

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Password đúng trả202 OTP, session sau proof challenge SENT; opaque DB_SESSION+CSRF hoặc bearer, idle15m/absolute8h/logout. Lockout/OTP attempt/resend theo app.security. WebAuthn enrollment/list/revoke và signed login có owner/UV/RP/origin/counter khi bật. `/auth/passcode` legacy không có positive flow; `/auth/passcode/verify` alias WebAuthn native UV, không gửi PIN. Staff directory Admin+ROLE_MANAGE bounded keyset.

StepUpChallengePort tạo/verify/consume binding purpose/user/customer/hash/key; transfer hiện dùng OTP. IdentityRoleCommand áp thay đổi đã được Admin duyệt, expected assignment version. Provider session thật đã ghép với Common, CustomerDeliveryContact/OtpGateway/AuditModuleApi có runtime; không còn blocker “chưa có SessionAuthenticator”. FIDO mặc định tắt, OTP cần contact/gateway hợp lệ; không dùng metadata client để trust. Recent MFA dựa session server-side5m, không client timestamp.

[Hướng dẫn module hiện hành](../identity/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

# Yêu cầu và phạm vi xác thực

Nguồn [BRD](<../../../../../docs-common/02. BRD.md>) BP-001, BRL-001–007, [SRS](<../../../../../docs-common/03. SRS.md>) FR-001–007, FR-040/042/043, AC-001–004, AC-019/023/024, [API contracts](<../../../../../docs-common/07. API contracts.md>) §3/8.1, [Security](<../../../../../docs-common/design/04. security.md>) §4 và [FE-01](../../../../../docs-frontend/features/FE-01-auth-and-session.md).

| Yêu cầu | Quan sát / phạm vi cần giữ mở |
|---|---|
| BRL-003 / FR-005 · khóa xác thực | BRD §6.7 và SRS AUTH-03 ghi 5 lần sai khóa tạm 10 phút, cùng quy tắc 3 lần khóa trong 24 giờ. DEC-ID-003 và bàn giao BE-ID-IMP-02 chỉ triển khai ngưỡng 5 lần, để tầng khóa tài khoản 3 lần/24 giờ mở. Giữ phần này là yêu cầu chưa đáp ứng ở mức source/tài liệu. BA và BE Identity cần đối chiếu cách ghi phạm vi giữa hai nguồn. |
| FR-002 / AC-002 · passcode trusted | OpenAPI giữ schema và đánh dấu `x-runtime-status: blocked-positive`. DEC-ID-009 giữ fail-closed vì chưa có bằng chứng sở hữu thiết bị và lifecycle. Màn login v1 thiếu lựa chọn passcode, QA runtime trả `403 AUTH_DEVICE_NOT_TRUSTED` cho thiết bị synthetic chưa được cấp. |
| FR-003 / AC-002 · FIDO | OpenAPI đánh dấu partial. DEC-ID-010 bàn giao verification BE với fixture đã provision ngoài luồng, RP ID/origin hợp lệ và user verification bắt buộc. QA Compose mặc định tắt FIDO, thiếu UI lựa chọn và fixture credential đủ điều kiện để kiểm browser. Thuộc GAP-04. |
| FR-004 / FR-042 / AC-003 · fallback | Password sau từ chối/không khả dụng phải bắt đầu thử thách OTP mới. Đã thấy `202 LOGIN_NEW_DEVICE` từ entry password trong QA. Các test BE bật fixture FIDO được đánh giá riêng. |
| FR-006 / AC-004 · cookie HTTPS | QA local dùng HTTP và cookie `Secure=false` theo cấu hình local. Mức chứng minh của thuộc tính Secure trên HTTPS cần môi trường ingress triển khai theo GAP-05 và Security §4.3. |

[DECISIONS](../../../../../../DECISIONS.md) · [Bàn giao Identity BE](../../../../../docs-backend/modules/identity/BE-ID-IMP-02.md) · [GAP-04 và GAP-05](../../../../../docs-frontend/management/03-work-tracker.md) · [OpenAPI v1](../../../../../openapi/digital-banking-v1.yaml)

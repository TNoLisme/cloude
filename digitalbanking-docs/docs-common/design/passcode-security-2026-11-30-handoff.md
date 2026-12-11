# Bàn giao Security — Passcode PC-D01/02/03

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../reconciliation/current-state.md) và [phiếu cuối](../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

Ngày 30/11/2026; quyết định triển khai do người điều hành chốt trong chat, ghi DEC-ID-PASSCODE-20261130. Hồ sơ này mô tả thay đổi và phạm vi kiểm chứng để Security review; không tự ghi owner Security đã ký.

## Chính sách đã chốt

DB_DEVICE là cookie possession riêng: ngẫu nhiên 256 bit, host-only, HttpOnly, SameSite=Strict, Path=/api/v1, Secure trên HTTPS, hiệu lực tuyệt đối30 ngày. DB chỉ lưu hash; không tự gia hạn khi dùng. Metadata deviceRef/fingerprint là alias công khai, không phải bằng chứng thiết bị. Cookie không tự cấp session: phải kèm passcode đúng. Passcode 6–8 chữ số dùng Argon2id hiện có, không lưu FE storage/query cache hoặc log. Password login tiếp tục OTP theo DEC-ID-008.

Đăng ký, đặt lại, quên thiết bị cần phiên password+OTP còn hiệu lực và OTP mới gắn thao tác/user/session. Phiên passcode không đủ quyền tự cấp credential khác. Đặt lại thu hồi tất cả credential cũ và session passcode; quên thiết bị thu hồi session gắn thiết bị. Logout thường giữ đăng ký. Hết hạn/mất cookie dùng mật khẩu+OTP; không phục hồi proof từ deviceRef hoặc fingerprint.

Khi business yêu cầu step-up, ưu tiên PASSCODE trên thiết bị đã đăng ký; không thêm passcode cho mọi chuyển khoản. Challenge vẫn bind actor/purpose/request hash/key. Verify không thực hiện giao dịch. Consume recheck proof/version/expiry trong transaction, tránh dùng VERIFIED cũ sau thu hồi/đặt lại. Fallback OTP giữ ID/binding/budget/expiry, chỉ cho SENT chưa consume; không dùng chuyển phương thức để reset lượt sai.

## Kiểm soát đã thêm

- Feature flag mặc định tắt; startup guard không cho cookie thiết bị non-Secure ngoài override local/test/qa rõ ràng.
- Authentication_method lưu tại session do BE cấp, không tin field từ FE. Session cũ UNKNOWN phải password+OTP lại trước quản lý credential.
- CSRF và origin control vẫn theo chuỗi filter hiện có; proof cookie không thay CSRF. Public context no-store và không có owner/PII; duplicate/malformed cookie không được dùng làm proof: login passcode vẫn403, context coi chưa đăng ký; password+OTP và OTP step-up không bị cookie tùy chọn hỏng chặn.
- Login IP/username quota, step-up quota, challenge attempts và lockout user dùng cơ chế hiện có. Wrong passcode counter phải commit dù trả lỗi; không tạo session khi bị khóa.
- Lock/recheck credential chống stale hash giữa Argon verification và cấp session/VERIFIED; phiên bị thu hồi không được tiếp tục quản lý credential.
- Audit C2 lifecycle/login cùng transaction state, fail closed khi audit lỗi. Payload audit chỉ reasonCode/actor/target APP_USER; không ghi secret/proof/hash hoặc tên thiết bị tự do.
- OpenAPI v1 1.3.0 additive, không đổi security threshold, maker/checker hoặc quyền nghiệp vụ. Các blocker cũ DEC-ID-009/012 được thay riêng cho passcode khi feature bật; FIDO chưa được coi hoàn chỉnh.

## Giới hạn và review

Cookie web không phải hardware-bound key; không tuyên bố chống malware, XSS sử dụng credential, hoặc sao chép cả cookie+passcode. HttpOnly giảm khả năng đọc cookie bằng JS nhưng không ngăn XSS gửi request hợp lệ. 30 ngày là quyết định dự án, không phải bằng chứng chuẩn chứng nhận. Cần triển khai HTTPS, cookie Secure/host-only và CORS/origin đúng ở môi trường thật; localhost HTTP QA không chứng minh các điểm đó.

Kiểm chứng thực tế và phần chưa chạy cập nhật ở [phiếu chạy](../../docs-frontend/evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md). Review Security độc lập, môi trường HTTPS và khả năng vận hành đa instance không được tự đánh dấu đạt từ mock hoặc test PostgreSQL đơn lẻ.

Bổ sung scope đã chốt trong chat30/11: hoàn thiện API/shared step-up; giữ staff chỉ đọc hiện tại. Phần SENSITIVE_ACTION có kiểm chứng qua API/port/helper, không tự mở nghiệp vụ phê duyệt mới. V28 củng cố invariant trường bắt buộc proof/expiry và lifecycle name, không đổi chính sách Security.

Kết quả: tests device proof/OTP/session binding, revoke/Argon race, audit rollback, expiry sau VERIFIED và startup guard có trong72/72 source cuối; acceptance rộng745/745. QA là HTTP local có override, schema28; không chứng minh HTTPS production/multi-instance hoặc review Security độc lập. Browser credential entry phải user thực hiện; chưa ghi lifecycle browser đạt. Full repo còn regression được phân loại tại result/regression-open-items của task.

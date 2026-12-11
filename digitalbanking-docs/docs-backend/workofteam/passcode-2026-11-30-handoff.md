# Bàn giao BE — Passcode và thiết bị tin cậy

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../reconciliation/current-state.md) và [phiếu cuối](../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

Ngày 30/11/2026; nền `codex/fe-be-v1-integration@c1092cc`, source chưa commit. Quyết định nguồn: người điều hành chốt PC-D01/02/03 trong chat, ghi tại `DEC-ID-PASSCODE-20261130`. Đây là hồ sơ triển khai để BE đọc/review; không ghi thay xác nhận của owner BE.

## Contract và tương thích

OpenAPI v1 **1.3.0**, mở rộng additive trên `/api/v1`; không đổi business DTO, ledger, threshold, RBAC hoặc password login bắt buộc OTP. Thêm GET `/auth/passcode/device`, GET `/auth/passcode/devices`, POST `/auth/passcode/operations`, POST `/auth/passcode/operations/{challengeId}/complete`, POST `/auth/challenges/{challengeId}/method`. Route login passcode hiện có chỉ thành công khi feature được bật và có đúng cookie proof + passcode; thiếu proof vẫn403. FIDO enrollment/provider không nằm trong thay đổi.

Public device context trả `available/registered/device`, không trả owner/user hoặc proof. Danh sách self trả `items/canManage`; phiên tạo bằng passcode không được đăng ký/reset/revoke credential. Hai bước lifecycle yêu cầu phiên password+OTP, rồi OTP mới SENSITIVE_ACTION gắn operation/user/session. Complete không idempotent sau thành công: replay409, không phát lại raw proof. Nếu audit credential thất bại thì credential/consume rollback; retry cùng operation có thể dùng trạng thái OTP VERIFIED còn hạn.

## Source và dữ liệu

- V27 thêm device proof hash/version/expiry, session authentication_method, challenge credential version và bảng identity_passcode_operation. Session cũ mặc định UNKNOWN, cần đăng nhập password+OTP lại để quản lý credential; không suy từ session cũ thành OTP.
- Operation là con của challenge/session, xóa theo retention parent bằng CASCADE. Không tự thêm TTL retention. Runtime role banking_app được SELECT/INSERT/UPDATE bảng mới, không cấp quyền audit rộng hơn.
- PasscodeRepository là port; JdbcPasscodeRepository giữ SQL parameterized, các mutation/lock bắt buộc trong transaction. HttpDeviceProofContext chỉ đọc cookie theo request, không giữ raw proof ở singleton.
- PasscodeAuthenticationService dùng hasher Argon2id hiện có, lockout và rate limiter hiện có. Tính hash ngoài khóa rồi recheck proof/version/expiry/user dưới khóa trước cấp session. Session vẫn dùng LoginSessionService và DB_SESSION hiện có; ghi authentication_method.
- PasscodeLifecycleService đăng ký proof ngẫu nhiên 256 bit; DB chỉ SHA-256 hash. RESET thu hồi mọi credential passcode và mọi session tạo bằng passcode, rồi cấp credential mới. REVOKE kết thúc mọi session gắn thiết bị. Đăng ký lại cùng browser thay proof cũ, gắn phiên OTP hiện tại sang device mới trước khi thu hồi cũ.
- PasscodeChallengeService ưu tiên PASSCODE chỉ khi cookie thuộc đúng actor còn hiệu lực. Verify chỉ đánh dấu challenge, business transaction vẫn consume theo purpose/hash/key và recheck device version. Fallback đổi cùng challenge sang OTP, giữ attempt budget và không gia hạn expiry, không chuyển VERIFIED.
- Thứ tự khóa passcode: challenge (nếu có) → user → device; login user → device → challenge mới của chính transaction. Thu hồi không khóa challenge. RESET khóa device theo ID. Không bỏ khóa hoặc đổi thứ tự ledger hiện có.
- Audit C2 REGISTER/RESET/REVOKE và passcode login được ghi AuditModuleApi trong transaction credential/session; lỗi audit rollback. Login metric chỉ tăng sau commit. Không đưa passcode, OTP, proof/hash hoặc deviceName tự do vào audit.

## Bật và triển khai

Mặc định `app.security.passcode.enabled=false`. Bật bằng `APP_SECURITY_PASSCODE_ENABLED=true`, thời hạn `APP_SECURITY_PASSCODE_TRUST_DAYS=30`. Cookie Secure lấy cấu hình cookie hiện có. HTTP chỉ được phép khi đồng thời `APP_SECURITY_PASSCODE_ALLOW_INSECURE_FOR_DEV=true` và profile local/test/qa; startup từ chối các cấu hình HTTP khác. Đây là ngoại lệ QA, không phải cấu hình production.

Build artifact mới và chạy Flyway V27 bằng role migration; không sửa checksum migration cũ. Không rollback bằng cách xóa cột/tables trên DB đang có dữ liệu: có thể tắt feature trước; credential cũ không được dùng khi tắt. Đánh giá invalidation/cleanup theo Security nếu cần rollback vận hành. V1 cũ vẫn dùng OTP, feature tắt không cho positive passcode.

## Kiểm chứng và phần còn mở

Kết quả từng lượt, gồm lỗi test và sửa baseline migration, ở [phiếu chạy FE-01-02](../../docs-frontend/evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md). Không suy test chạy bằng postgres thành đã kiểm runtime banking_app hoặc HTTPS. Browser/QA và regression phải được ghi đúng sau khi chạy. Staff approval UI v1 hiện chỉ đọc; chưa tự mở mutation trong task passcode. Owner review độc lập và mốc merge/main vẫn riêng.

Bổ sung V28: ràng buộc proof/expiry phải cùng có hoặc cùng vắng và device_name phải có ở REGISTER/RESET, tránh CHECK UNKNOWN của PostgreSQL. V27 đã áp QA nên không sửa migration đó. Upgrade/rebuild cần cả V27 và V28; test baseline hiện tới28. Kết quả runtime V27 và API smoke trước V28 giữ ngày/lượt thật, không ghi ngược thành đã chạy V28.

Sửa fallback cookie tùy chọn: HttpDeviceProofContext trả absent khi malformed/duplicate thay vì ném lỗi toàn request. PASSCODE vẫn fail closed403/mismatch, nhưng auth OTP không bị lỗi metadata sau khi session commit, lifecycle freshOTP vẫn có thể cấp lại credential. Đã thêm test HTTP tương ứng; kết quả source cuối ở phiếu chạy.

Kết quả kiểm chứng source cuối: FE full275 tests và component passcode5 tests đạt; BE acceptance745 tests đạt, sau sửa fallback cookie hỏng kiểm lại72 tests đạt (15 passcode HTTP/PostgreSQL,2 startup guard,27 MFA,28 history). QA schema28 đã healthy. Full repo check cũ còn49 failures/8 suites chưa xử lý/retest sau khi nhóm29 lỗi đã được kiểm lại; không coi subset là fullcheck đạt. [Kết quả và snapshot](../../docs-frontend/evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/result.md). Browser credential lifecycle còn mở, không đóng bằng API test.

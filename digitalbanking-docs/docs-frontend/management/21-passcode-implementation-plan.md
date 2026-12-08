# PASSCODE-01 — Kế hoạch hoàn thiện passcode FE/BE/Security

Ngày 30/11/2026, nền `codex/fe-be-v1-integration@c1092cc` với working tree dirty. **Trạng thái: PC-D01/02/03 đã được người dùng chốt; source đang triển khai và kiểm chứng, chưa nghiệm thu/merge.** Yêu cầu nguồn chat: “giúp tôi hoàn thiện triển khai các luồng passcode còn thiếu”. Phiếu chạy [run-01](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md).

## 1. Căn cứ và phạm vi

SRS FR-002/026, UC-002/015 mô tả đăng nhập nhanh trên thiết bị tin cậy và xác thực bổ sung; Common API §8.1.2/8.1.5 có loginPasscode/verifyStepUp. DEC-ID-008 bắt buộc OTP cho password login; DEC-ID-009 chưa cho positive passcode vì thiếu enrollment/device proof/expiry. DEC-ID-012 và OpenAPI v1 mô tả step-up runtime chỉ OTP. FE-01-02/GAP-04 giữ trạng thái chặn. Source code xác nhận các điểm này: PasscodeLoginService từ chối403; StepUpVerificationController từ chối non-OTP409.

Phạm vi cần triển khai sau khi chốt: đăng ký passcode và credential thiết bị, xem/thu hồi thiết bị, đổi/đặt lại passcode, đăng nhập passcode, step-up chuyển tiền và hành động nhạy cảm khi BE cho phép, fallback mật khẩu/OTP, test và tài liệu bàn giao. Không thêm PIN bắt buộc cho mọi chuyển tiền; không thay RBAC/maker-checker/threshold hoặc ledger. FIDO riêng không thuộc yêu cầu triển khai passcode này.

## 2. Ba quyết định cần chốt

### PC-D01 — Bằng chứng thiết bị và vòng đời

**Đề xuất cho bản web hiện tại:** sau phiên password + OTP và một OTP mới dành riêng cho đăng ký thiết bị/passcode, BE cấp device credential ngẫu nhiên tối thiểu 256 bit qua cookie riêng `DB_DEVICE`, host-only, `HttpOnly`, `SameSite=Strict`, `Secure` khi triển khai HTTPS; scope `/api/v1` để login và business step-up cùng nhận proof. Cookie không tự tạo session. BE lưu hash credential, owner/device, version và hết hạn; không dùng deviceRef/fingerprint/trusted từ client làm bằng chứng.

Đề xuất hiệu lực tuyệt đối **30 ngày**, cấu hình được; không âm thầm gia hạn. Đăng ký mới/hết hạn/thu hồi phải đi qua password + OTP và OTP mới cho thay đổi credential. Passcode theo schema hiện có 6–8 số, lưu hash Argon2id qua hasher hiện có, không log/persist ở FE. Logout bình thường thu hồi phiên, giữ đăng ký trên thiết bị để lần sau đăng nhập nhanh; thao tác “Quên thiết bị này” thu hồi device credential và các session gắn thiết bị, xóa cookie.

Đề xuất đổi/đặt lại passcode cần session password+OTP và OTP mới được bind riêng cho thao tác; thu hồi tất cả device credential/passcode và session đã cấp bằng passcode của user, yêu cầu đăng ký lại, tránh thiết bị cũ tiếp tục dùng sau reset. Không đồng nhất việc biết passcode cũ với quyền cấp lại proof. Sai passcode áp lockout/attempt/rate-limit hiện có, không tạo policy ngầm khác. Race verify/rotate/revoke phải recheck dưới khóa, không dùng snapshot cũ để cấp session/VERIFIED.

Đây là credential sở hữu cookie của trình duyệt, không phải khóa phần cứng, không chống được mọi XSS/malware hoặc sao chép credential. HttpOnly không thay CSRF/origin control. Browser mất cookie không thể suy lại quyền sở hữu từ metadata. Local HTTP QA chỉ dùng cấu hình dev/test rõ ràng tương tự DB_SESSION; production không hạ Secure.

**Lựa chọn khác:** thiết kế proof ký bằng khóa bất đối xứng riêng trên thiết bị. Cần chốt storage/enrollment/nonce/signature/recovery protocol và ảnh hưởng FE-SEC-03 trước code; không tự chọn WebCrypto/IndexedDB hoặc tái sử dụng FIDO như passcode.

### PC-D02 — Phương thức ở bước chuyển tiền/thao tác nhạy cảm

**Đề xuất:** giữ điều kiện step-up/threshold hiện có. Khi cần step-up và cookie credential của đúng actor/device còn hiệu lực, BE có thể cấp challenge PASSCODE; thiết bị chưa đăng ký/hết hạn dùng OTP. Có fallback OTP do server cho phép. Khi đổi phương thức phải cấp/rebind challenge có kiểm soát, không chuyển proof hoặc VERIFIED từ challenge cũ, không reset budget sai/gửi lại bằng cách đổi method.

PASSCODE chỉ xác minh challenge đúng actor, session/device proof, purpose, request hash và idempotency key/approval binding. Verify không thực hiện chuyển tiền/approval và không cấp login session. Transfer retry giữ nguyên key/body; sensitive action giữ X-Step-Up-Challenge và maker/checker/RBAC. Chưa có session thì login passcode là luồng riêng, không dùng challenge chuyển tiền để đăng nhập.

**Lựa chọn khác:** vẫn ưu tiên OTP, chỉ cho dùng PASSCODE khi người dùng chủ động chọn và BE cho phép. Cả hai cần contract tạo/đổi challenge và test race/attempt binding trước runtime.

### PC-D03 — API/versioning

**Đề xuất:** mở rộng additive trên `/api/v1`, thêm operation cho enrollment/lifecycle/đổi phương thức challenge, cookie device proof riêng; giữ DTO/status/error của client v1 hiện hành. Login metadata-only thiếu proof tiếp tục403; không nới trust từ session/fingerprint. OTP và các business endpoint hiện tại giữ hành vi/contract. Không ép client cũ gửi field bắt buộc mới.

Common API §2.1 yêu cầu đổi version nếu phát sinh breaking change. Sau khi chốt hướng mở rộng phải viết OpenAPI cụ thể, phân loại compatibility từng field/status/header và cập nhật Common/Modules contract trước implementation; nếu không thể thực hiện additive phải trình lại phần breaking trước code. Tên endpoint/operationId mới trong tài liệu này chưa được ngầm chốt. V2 FE/mock hiện là draft Security baseline khác; không lấy draft đó làm bằng chứng BE v2.

**Lựa chọn khác:** xây nhóm API passcode phiên bản mới; phải chốt cookie/session interop và xử lý draft v2 hiện có, không chuyển toàn bộ business API v1 sang v2 chỉ để thêm passcode.

## 3. Thứ tự thực hiện sau quyết định

| Lát | Đầu ra | Điều kiện kiểm chứng |
|---|---|---|
| PC-01 | Đồng bộ quyết định, API/schema/error, device lifecycle, module ports, migration mới và security handoff | D1–D3 được chốt; v1 compatibility và contract checks |
| PC-02 | BE enroll/rotate/revoke, hash/lockout, device proof, session invalidation | PostgreSQL thật; wrong owner/CSRF/OTP/replay/expiry, revoke/verify race, audit rollback; không fake production |
| PC-03 | BE positive passcode login, reuse session/cookie/AuthResponse | Đúng passcode+proof cấp session; metadata-only/cookie sai/hết hạn/revoked không cấp session; lockout và quota qua multi-instance |
| PC-04 | BE PASSCODE challenge/verify/fallback cho transfer và sensitive action | Binding key/hash/actor/purpose/device; concurrent verify, stale credential, failed transaction không consume sai; kiểm soát method change |
| PC-05 | FE đăng ký/đổi/quên thiết bị, login nhanh, shared step-up | UI theo Ant/tokens hiện có, secret memory, không localStorage credential, countdown/attempt từ server, MSW dev/test theo contract đã chốt |
| PC-06 | Tích hợp từng UI đã được duyệt, browser critical flow và regression | Login/logout/reload, enrollment/expiry/revoke, transfer; SENSITIVE_ACTION qua API/helper, approval UI chỉ đọc theo chốt bổ sung; RBAC/CSRF/maker-checker; FE và BE checks; evidence có SHA thật |

Mỗi lát có phiếu/lệnh/kết quả riêng. Task cha không đóng bằng mock hoặc chỉ có fail-closed tests. Merge/push/đưa vào main cần mốc xác nhận tương ứng, không suy từ yêu cầu triển khai.

## 4. Hồ sơ BE và Security cần đồng bộ

Sau khi có quyết định: hồ sơ BE ghi migration mới, service/port/transaction/lock order, API compatibility, tests/evidence; hồ sơ Security riêng ghi proof/token lifecycle, threat model, secret storage, CSRF/origin/Secure/host-only, reauth/lockout/revoke/session invalidation và giới hạn QA. Cập nhật Common API, Security, Database design, Modules contract và OpenAPI cùng phiên bản. Giữ lịch sử DEC-ID-008/009/012; thêm quyết định mới thay phần nào, không sửa lịch sử thành đã từng duyệt.

## 5. Cơ sở kiểm tra ngoài repo

Tham khảo bổ trợ, không thay quyết định nghiệp vụ trong Common: [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) khuyến nghị tái xác thực khi thêm/thay credential hoặc thao tác nhạy cảm; [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) mô tả HttpOnly/Secure/SameSite, timeout phía server và việc SameSite không thay CSRF. Các giá trị 30 ngày, DB_DEVICE và chính sách ưu tiên PASSCODE ở trên là **đề xuất của lượt này**, không phải giá trị OWASP hoặc Common đã chốt.

## 6. Quyết định đã nhận trong chat 30/11/2026

Người dùng đã chọn **PC-D01 cookie thiết bị 30 ngày**, **PC-D02 ưu tiên PASSCODE khi thiết bị đã đăng ký**, **PC-D03 additive /api/v1**. Các mục 2 ghi “đề xuất” giữ lịch sử trình chốt; ba phương án được chọn nay là baseline triển khai theo DEC-ID-PASSCODE-20261130. Các lựa chọn thay thế không được chọn. PC-01 đã đồng bộ Common/OpenAPI; PC-02–05 có source đang kiểm chứng. Kết quả thực tế, các lượt lỗi và giới hạn cập nhật ở phiếu chạy. Đã chốt chỉ hoàn thiện API/shared step-up cho SENSITIVE_ACTION; màn phê duyệt staff v1 giữ chỉ đọc, không mở approval mutations. Chưa có review owner độc lập hoặc merge.

## 7. Cập nhật kiểm chứng và phạm vi

Người dùng đã trả lời câu hỏi staff30/11: “Hoàn thiện API/shared step-up; giữ staff chỉ đọc hiện tại (đề xuất)”. Không còn chờ quyết định phạm vi này. V27/V28 và API v1.3.0 có source; V28 chỉ củng cố invariant NULL ở database sau V27, không sửa migration đã áp QA. Lượt regression130/130 đạt; API QA runtime banking_app đã kiểm đăng ký, login nhanh, transfer/replay, fallback và thu hồi device riêng. Browser password+OTP→customer→Bảo mật đã quan sát; lifecycle credential trên browser và UI cuối chưa nghiệm thu. Full repo check và các lỗi phát hiện ghi ở phiếu chạy, không suy từ subset thành toàn bộ đạt.

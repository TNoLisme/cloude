# Rà soát FINAL-FIX

05/12/2026. Self-review theo code-review-and-quality, systematic-debugging, security-and-hardening và verification-before-completion; không ghi là reviewer độc lập/human approval. Gate cuối và input hashes ở run.md/validation.json.

| Trục | Nội dung đã đối chiếu |
|---|---|
| Correctness | C3 bốn POST Admin + control GET, fallback lỗi Audit vẫn giữ403; default create/activate/C2 nguyên tử, backfill/concurrency không overwrite; credential enrollment/expiry/replay/ownership/UV/origin, revoke bound sessions; legal hold OTP/version/maker–checker và C2 rollback, cold archive giữ nguồn/tamper/read-back/checkpoint rollback. |
| Readability | Tách TrustedDevicePanel, MaintenancePanel, RetentionDecision và các service/store theo module. Shared Auth/Approval chỉ bổ sung orchestration/typed variants; không nhồi form/quy tắc mới vào StaffWorkspace lớn. Java mới format AOSP; không thêm runtime dependency. |
| Architecture | Customer sở hữu ActivationPolicy SPI, Limit implement; read projection hai cột không PII. Admin dùng Audit API và canonical approval/idempotency/step-up. Audit giữ độc quyền hold/checkpoint/source; không query/ghi bảng nghiệp vụ khác để đoán scope. ArchUnit nằm trong full gate. |
| Security | Session metadata lấy từ DB, không từ body. CSRF/RBAC mọi route ghi, recent MFA cho device/default/archive; hold per-action OTP. Credential/key/PIN không vào logs/Audit/storage browser; chỉ public UUID hint. Dedicated AES-GCM/HMAC keys và private external directory, append-only giữ nguyên. Scope hold bảo toàn dư; không có purge runtime. |
| Performance | Device list max100 ưu tiên credential hiệu lực; enrollment4 live/8 trust, max32KiB proof; backfill100/customer transactions; archive1000/32MiB prefix, không xóa nguồn. Job đều opt-in, metric tags bounded. Bundle warning cũ vẫn được báo, không hạ gate. |

Các vấn đề tìm thấy trong lần sửa và đã xử lý: focus sau async/native ceremony; credential hiệu lực bị100 history che khuất (ca đỏ trước fix); harness Role đọc response sau navigation; test cleanup cascade chạm immutable legal_hold; fixtures Customer cần dọn FK default; oracle schema/permission/error catalog cần phản ánh V28–V30/OpenAPI1.3. Không bỏ assertion phân quyền, OTP, money, hash hoặc rollback để làm xanh.

Code/docs qua `git diff --check`. Khi kiểm cả evidence mới, giữ CRLF của CSV xuất thật bằng `core.whitespace=cr-at-eol`; loại riêng `c3-red.log` khỏi whitespace check vì dòng Gradle số2 có space cuối từ lần chạy gốc. Không sửa byte CSV/log chỉ để qua kiểm tra trình bày. Đây là ngoại lệ artifact, không phải nới lint/test sản phẩm.

Các giới hạn còn giữ: không chứng minh cloud/KMS/object lock/AI live; purge tắt theo quyết định dự án. Account status lifecycle, staff/Auditor search/target directory, CCCD/anonymous audit format và các Must ngoài ba lát được giao vẫn theo VP-23/VP-25. Medium worker batch50 là phát hiện cũ riêng; scheduled worker dùng processBatch(1), không được suy thành mất10/50 SMS production. Không merge/push hoặc tự ghi nghiệm thu toàn sản phẩm.

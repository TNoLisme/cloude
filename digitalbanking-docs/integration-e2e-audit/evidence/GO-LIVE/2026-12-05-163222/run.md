# GO-LIVE — hoàn thiện ngoài cloud và AI

05/12/2026. Base `aa69d10`, nhánh `audit-E2E`. Trạng thái: Đang làm; chưa kết luận go-live. Dữ liệu QA synthetic, phạm vi sản phẩm Single-bank/Core Simulated theo SRS. Không triển khai hoặc dùng dữ liệu thật.

Người điều hành yêu cầu trong chat: “Fix hết các mục còn chặn go-live ngoài cloud và AI giúp tôi. Bạn có quyền chốt phương án phù hợp nhất, cập nhật tài liệu và chạy lại đầy đủ kiểm thử trên bản cuối.” Quyền này thay các gate cần chốt kỹ thuật của các lượt trước; không giả chữ ký hoặc xác nhận độc lập.

## Phạm vi và gate

- Account status lifecycle qua canonical Admin approval/OTP, độc lập maker/checker, transition version, lock chung với money và C2 rollback.
- Auditor masked exact-ID theo SRS; single-bank scope và staff role target directory có kiểm tra server; không dựa cờ QA.
- CCCD có encryption/masking/provider thực tế và kiểm negative/ownership/rollback; không dùng dữ liệu thật.
- Canonical anonymous audit identifier/lookup tương thích, giữ audit lịch sử append-only.
- Notification just-in-time claim, slow gateway/concurrency/timeout/crash/fencing regression.
- Đối chiếu toàn bộ FR/NFR/AC/FET/SEC, chốt phạm vi Should tường minh; không hạ Must.
- Freeze bản cuối, full backend check + coverage, frontend6 gate + dependency audit, mọi browser journey và feature mới, SIGKILL/recovery, HTTPS/DR, load20RPS600s + mixed/reconciliation, a11y/focus/zoom.

Kết quả chưa chạy giữ Chưa chạy. Bằng chứng đỏ được giữ; không lấy gate cũ làm gate mới.

## Trust boundaries và abuse cases

HTTP untrusted → session DB-backed/CSRF/RBAC → module write-owner → encrypted storage/money locks → Audit C1/C2. Directory và masked DTO không cấp authority; malformed/stale/foreign IDs phải bị chặn. Kiểm spoof actor/role, self approval, tamper payload/version/proof, rollback khi Audit/crypto lỗi, IDOR/PII leakage và delivery lease expiry. Không đưa gateway vào transaction money. Snapshot/query cache bị xóa khi phiên thay đổi; giữ CSRF, OTP và raw national ID trong memory tối thiểu.

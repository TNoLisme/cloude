# M5 — điều kiện nối chuyển tiền FE với BE /api/v1

| Mục | Giá trị |
|---|---|
| Ngày rà | 28/11/2026 Asia/Bangkok |
| Task | FE-REL-V1-M5: FE-03-01/02-API |
| Nguồn ưu tiên | Common BRD/SRS, 07 API contracts, Security, OpenAPI v1.1.0; BE dev2@`740ab5f`; FE feature/standards/design |
| Trạng thái | GAP-02 đã chốt/triển khai riêng; GAP-09 đã chọn phương án FE và triển khai guard/GET độc lập; GAP-08, nối mutation và kiểm chứng end-to-end còn mở |
| Phiếu | [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-01.md]] |

## 1. Phần đã có căn cứ

- OpenAPI v1.1.0 có `POST /transfers` (`createTransfer`), `POST /auth/step-up/verify` (`verifyStepUp`), `GET /transfers/{reference}` (`getTransfer`), GET accounts/limits. `Idempotency-Key` và CSRF bắt buộc cho POST.
- Common 07 §5.2–5.4 đã chốt key/hash, replay terminal giữ nguyên 201/422 + `Idempotent-Replayed`, chưa terminal 409 + `Retry-After`, conflict 409, TTL tối thiểu 24 giờ từ terminal. Không mở lại những quyết định này.
- Common 07/Security yêu cầu 428 `TRANSFER_STEP_UP` trước T1, verify challenge bind cùng actor/key/payload, rồi retry cùng key/body; BE có controller và test cho những nhánh này. Nguồn BE test không thay browser/QA handoff cho FE.
- `GET /transfers/{reference}` và history hỗ trợ xác minh **khi đã biết reference**. FE-03-01-MOCK v2 vẫn là form/review khóa gửi; GAP-09 đã có UI đọc/đối chiếu độc lập trên v1 theo ủy quyền 28/11. Receipt sau submit và mốc duyệt lát UI gửi M5 còn mở.
- OpenAPI ghi 202 PENDING là **đề xuất**. `TransferController.mapOutcome` hiện có 201, lỗi 422/428/409 và replay; không thấy nhánh phát 202 trong controller đó. Không xây UX phụ thuộc 202 runtime trước khi BE xác nhận.

## 2. Quyết định và handoff còn mở

| Mục | Nguồn thiếu/mâu thuẫn | Câu hỏi cần chốt; owner | Phần M5 bị ảnh hưởng |
|---|---|---|---|
| UI M5 | Form/review submit vẫn chờ mốc cho phép mở gửi; CUST-RESULT đã có read/reconciliation GAP-09 được user ủy quyền, chưa receipt sau submit. | Lát GAP-09 độc lập đã được phép; duyệt UI submit/step-up/result và GAP-08 trước khi bật gửi tiền thật, thiết kế cuối theo mốc riêng. | Wiring POST/OTP/retry và full M5, không chặn read UI GAP-09 đã được phép. |
| GAP-02 recipient | Đã chọn API mới qua chat FE 28/11/2026 / DEC-INT-022; OpenAPI bổ sung 1.2.0 trên /api/v1. | Full name theo ngoại lệ Security, số che, quota PostgreSQL 10/user/phút và 30/IP/phút; 422 chung, 429/Retry-After và 503 quota fail closed. Chi tiết management/15,16; kiểm chứng theo run-02. Không ghi BE/Security trực tiếp ký duyệt. | Mở lát xác minh/xem lại người nhận; gửi tiền vẫn chờ GAP-08/09. |
| GAP-08 handoff HTTP | Common 07 quyết định replay/TTL/binding, YAML có status. Tracker vẫn yêu cầu vector/version và evidence từ BE/Security, gồm 428, 201/422 replay, 409, correlation và 202 support. | BE + Security giao bảng request/response QA v1.1.0 có header/body an toàn, test/vector cho same-key, 428→verify→retry, 201/422 replay, in-progress/conflict, correlation; xác nhận 202 có runtime hay chỉ đề xuất. FE sau đó chốt UX và test. | Transport/step-up/retry/result. |
| GAP-09 unknown/reload | User ủy quyền FE chốt theo BE ngày 28/11/2026 / DEC-INT-023. Giữ GET reference/history, không thêm lookup-by-key. | Chọn cờ cảnh báo không dữ liệu, giữ qua reload/logout, không persist key/payload/reference; GET thủ công và đối chiếu manual trước lệnh mới. Phương án FE/guard/read UI đã thực hiện theo management/17, evidence run-03; không ghi owner BE/Security trực tiếp ký. | Chưa chứng minh FET-07 E2E cho tới khi GAP-08 nối guard vào mutation và chạy API/browser. |

## 3. Lát độc lập có thể chuẩn bị

Đối chiếu DTO v1, FE intent/key và parser trạng thái trong memory; lập test vectors không gửi tiền; thiết kế state và test cho 201/422/409/428 theo contract. Không bật nút submit hoặc nối POST vào UI khi UI M5, recipient và recovery chưa chốt. QA giao dịch dùng tài khoản synthetic và BE invariant evidence, không suy từ mock hoặc HTTP 201 đơn lẻ.

M4 vẫn đang chờ người dùng tự kiểm browser và gửi kết quả cụ thể; chuyển sang chuẩn bị M5 không đóng M4 hoặc đồng nghĩa cho merge M4.
# Cập nhật mới nhất 28/11/2026 — DEC-INT-024

User đã chốt thực hiện GAP-08/M5 và retry thủ công 3 lần/15 phút theo đề xuất. Code v1 form/review/OTP/same-key retry/result đã nối recipient GAP-02 và guard GAP-09. Các ghi chú “chưa mở POST/chờ GAP-08” phía trước là lịch sử trước run-04, không phải trạng thái code mới. Runtime 202 xác định chưa phát; parser phòng vệ không kích hoạt async. Kết quả API QA đã đạt; BE invariant/regression, browser/review/merge theo phiếu run-04, **chưa nghiệm thu M5/chưa merge main**. Bàn giao hiện hành: management/18-gap08-m5-handoff.md và tài liệu BE/Security được liên kết tại đó.

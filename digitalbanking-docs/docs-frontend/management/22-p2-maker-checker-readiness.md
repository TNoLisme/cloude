# P2 — Maker–checker: readiness ngày 03/12/2026

Yêu cầu chat: “thực hiện **P2 — Maker–checker**”. Task FE-05-01/02 và FE-08-01 trong M6. Lượt đọc ban đầu ở [run-01](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-01.md); quyết định FE hiện hành và UI/mock ở [run-02](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md). Chưa đóng GAP tổng hoặc nghiệm thu tích hợp.

## Chốt FE và phạm vi hiện hành — 03/12/2026

Chỉ đạo mới nhất: “tích hợp API thật còn UI tôi sẽ chốt tổng thể dự án sau”. P2 được nối v1 ngay, UI chờ duyệt tổng thể; không cần hỏi lại gate UI riêng. Route thật `/staff/maker-checker`, dùng actor/CSRF/client từ phiên thật; không có fixture selector. [Run-03](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md) ghi HTTP QA thật và checks; browser critical flow/review/merge còn mở. Các đoạn “API thật sau duyệt UI” phía dưới là lịch sử đã được thay cho P2.

Người điều hành trong cùng chat: “tôi đồng ý với đề xuất của bạn hãy thực hiện” — đồng ý cả 5 phương án. Cho phép triển khai UI/mock v1: exact user ID QA và review; policy role/privilege; retry thủ công 3 lần/15 phút, immutable key/body memory, guard cờ không dữ liệu qua reload/đổi actor, đối chiếu rồi xác nhận; 409 ROLE_CONFLICT/generic 403; schema Money và quan hệ giá trị, BE quyết định trần policy. Không hỏi lại các lựa chọn này. Phần bảng dưới giữ lịch sử trước chốt.

[Run-02](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md) theo dõi UI/mock. API thật sau duyệt UI; chưa có phê duyệt BA/BE/Security về policy production, user lookup hoặc đồng bộ nguồn mã lỗi. Chưa đóng GAP tổng hoặc task cha.

## Phần đủ căn cứ

Common `07` §5.6 đã quy định Admin idempotency, TTL 24 giờ từ completed_at, replay cùng key/body, conflict/in-progress và retry không đổi key. Maker step-up bind key + proposal hash, checker bind approvalId + decision hash; FE không gửi/hash expectedVersion server-capture. `Modules contract` §12.1 đã có orchestrator/provider và báo cáo BE-INT-09; không cần tạo dependency mới hoặc mock thay module thiếu.

YAML v1.3.0 có checker, decidedAt, appliedAt, decisionNote trong ApprovalSummary/Detail. Bổ sung các metadata này vào v1 read-only, hiển thị “—” khi null/missing, giữ trạng thái server. Không suy ra APPLIED từ APPROVED hoặc thời gian. Payload/result vẫn là object tự do nên không render.

## Câu hỏi cần người phụ trách FE chốt trước mutation

| ID / nguồn | Câu hỏi và phương án để xem xét — chưa duyệt | Phần phụ thuộc |
|---|---|---|
| P2-Q1 / GAP-03, FE-08 §3/12, OI-API-18 | Nguồn chọn targetUserId là gì? Có cho phép nhập exact ID từ danh sách QA được cấp trong bước demo, hay phải chờ user lookup contract? Đề xuất chỉ nhập exact ID nếu người điều hành chốt rõ nguồn/cách xác nhận; không tự seed user selector và không thêm endpoint tìm kiếm. | Role/privilege maker |
| P2-Q2 / GAP-07, M4 read-only, UserSummary | Có chốt hiển thị limit maker cho Operations/Admin, role maker cho Admin; checker cần CHECKER cộng role theo loại request, khác maker và khác target role, BE kiểm quyền mỗi request? Sau 403 xóa dữ liệu bị từ chối và khóa action, session bị thu hồi theo runtime. Không thêm permission/capability vào DTO. Đây là đề xuất FE cho write, không phải xác nhận BE/Security. | Menu/direct URL/action, kiểm đổi quyền |
| P2-Q3 / GAP-08, standards API-RETRY-01, common 07 §5.6 | Chọn budget retry và hành vi unknown/reload của admin. Đề xuất giữ immutable key/body trong memory; retry thủ công cùng key, tôn trọng Retry-After; dùng ngân sách 3 lần/15 phút chỉ nếu được chốt riêng cho Admin. Không persist OTP/key/body; reload mất intent phải đối chiếu list/detail trước thao tác mới, không ghép theo amount/time. Cần quyết định guard đa tab/reload trước triển khai. | Proposal/decision controller, step-up, retry |
| P2-Q4 / Security §5.3/SEC-CHK-05 và common 07 §8.8/OpenAPI | Security ghi self-approve 403 MAKER_CHECKER_VIOLATION, common/OpenAPI ghi 409 ROLE_CONFLICT. Đề xuất FE bám public contract 409 và xử lý cả 403 theo generic deny; cần owner đồng bộ nguồn Security, không tự ghi là đã xác nhận. | Error mapping và FET-12/13 |
| P2-Q5 / OI-API-05 | Policy ceiling production của limit cần BA/BE xác nhận. Đề xuất FE chỉ validate schema Money/quan hệ đã có contract và hiển thị validation server; không gắn numeric ceiling hoặc lấy default customer làm trần maker. Có cho phép demo theo policy QA hiện hành với giới hạn bằng chứng rõ ràng? | Limit maker/approve và nghiệm thu AC-017/028 |

AGENTS.md mục 3 yêu cầu hỏi và chờ phần phụ thuộc; các đề xuất trên chưa được dùng làm fixture/handler hoặc quyết định ngầm. Không gửi thông điệp tới owner ngoài chat. Khi được chốt FE sẽ ghi nguyên ý, ngày/nguồn, đồng bộ feature/design/controller và mock theo YAML. Duyệt UI/mock, tích hợp API/browser và xác nhận merge vẫn là các mốc riêng theo lifecycle/FE-TEST-03.

# M5 còn mở và bàn giao bắt đầu M6

Ngày 29/11/2026, người dùng yêu cầu “ghi lại các phần chưa làm được vào tài liệu và chuyển sang merge m6”. Nền nhánh tích hợp `codex/fe-be-v1-integration` tại `b368888`, working tree chứa cả các lát M4/M5 đang làm. M5 chuyển sang **tạm hoãn nghiệm thu**.

| Việc còn mở ở M5 | Hiện trạng | Điều kiện quay lại |
|---|---|---|
| BE stress T2 `INT06-03` | Hai ca 20 executor funded 10/20 lỗi `55P03` khi chờ customer advisory lock sau claim. Kiểm thử worker recovery khi timeout trước claim đã đạt. | BE phân tích thời gian giữ khóa T2 và chạy lại hai ca với kỳ vọng ledger, balance, terminal và usage gốc. Thay đổi quy tắc claim/rearm cần owner review. |
| Browser FET-04–07 | Có dashboard Chrome QA và hai giao dịch QA đã đối chiếu ledger. Thiếu bằng chứng thao tác OTP, bấm trùng, mất kết quả và đối chiếu sau reload trên trình duyệt. | Hoàn tất chạy QA, ghi kết quả theo từng ca và mã giao dịch đã che dữ liệu nhạy cảm. |
| Review và merge | Chưa đủ FE-TEST-03, thay đổi đang nằm cùng các lát trước trong working tree. | Sau hai mục trên, tách phạm vi review, gắn evidence vào revision và trình mốc merge M5. |

Chi tiết [phiếu M5 run-06](../evidence/FE-REL-V1-M5/2026-11-29-b368888/run-06.md) và [bàn giao BE](../../docs-backend/modules/transfer/GAP-08-M5-runtime-handoff.md).

## M6 theo từng lát

| Lát | Nguồn đã có | Điểm còn mở |
|---|---|---|
| Audit export · FE-07 | Common §8.6.3, OpenAPI `exportAudit`, DEC-INT-020 và BE `AuditController` mô tả Auditor tải CSV/JSONL trực tiếp từ snapshot giới hạn. | DEC-INT-025, QA HTTP và browser đã đạt các ca ghi ở [M6 run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md) và M7 run-01. Còn review. |
| Fraud review · FE-06 | Common §8.7.2 và OpenAPI `reviewFraudFlag` có bốn quyết định. BE matcher yêu cầu Operations/FRAUD_REVIEW. `BLOCK` đổi trạng thái cờ và giữ nguyên giao dịch, sổ cái. | FR-048 chốt tại DEC-INT-026. Chrome đã kiểm bốn quyết định và 409 sau khi API đổi cờ sang terminal. Còn review và FR-044–047. [M6 run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md). |
| Hạn mức và phê duyệt · FE-05 | OpenAPI `createLimitChange`/`approveLimitChange` và BE có controller; quy trình maker khác checker. | GAP-07/08 xác nhận ngữ cảnh và quyền theo loại, binding step-up và retry tạo/duyệt, UI limit maker/checker cần duyệt. |
| Vai trò và privilege · FE-08 | OpenAPI `createRoleChange`/`approveRoleChange` và BE có controller. | GAP-03 nguồn `targetUserId`, GAP-07/08 quyền, binding và tác động phiên sau APPLIED, UI FE-08 còn chờ. |

Audit Export là lát đầu được kiểm trên QA. Cả hai định dạng trả 200, SHA-256 khớp bản ghi audit, Admin nhận 403 và lỗi vượt dòng trả 413. UI tại [STAFF-AUDIT](../design/screens/STAFF-AUDIT.md). Trạng thái triển khai và số liệu kiểm chứng xem [M6 run-02](../evidence/FE-REL-V1-M6/2026-11-29-b368888/run-02.md).

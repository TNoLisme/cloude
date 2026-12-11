# Transfer — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Runtime đã ghép bởi banking.bootstrap.TransferCompositionConfiguration →transfercandidate.web.TransferRuntimeConfiguration; tên Candidate không đồng nghĩa chưa đăng ký. TransferCreateService/Orchestrator T0/T1/T2 có provider thật Account/Limit/Identity/Ledger/Audit/Fraud/Notification. Controller POST /transfers, GET receipt/history và risk-assessment tùy chọn.

T0 input/security/replay/guard/step-up; T1 PENDING+idempotency+reservation+audit commit; claim fence rồi T2 locked money/ledger/usage/terminal replay response/outbox và C1/C2. Retry HTTP chỉ replay/processing/conflict, không settlement lần hai. Purpose khácUNKNOWN bind hash/OTP, advisoryDraftId chỉ trace. Recovery opt-in primary evidence/fence/lease hoặc manual, không sửa tiền từ timeout. Advisory độc lập Rule+SystemOne, không quyết định thanh toán; V39 terminal projection giải quyết liên kết trace async muộn.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [GAP-02-recipient-resolve-handoff](GAP-02-recipient-resolve-handoff.md)
- [GAP-08-M5-runtime-handoff](GAP-08-M5-runtime-handoff.md)
- [GAP-09-frontend-recovery-handoff](GAP-09-frontend-recovery-handoff.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.

## Advisory capability v4

V4 là capability additive `X-Advisory-Capability: scenarios-v4`, scenario policy phải bật; một request combined trả đúng sáu field customer `status`, `warningLevel`, `reasons`, `correlationId`, `caseCode`, `questionCode`. SystemOne SUCCESS hợp lệ chọn NONE/YELLOW/RED theo dual config versioned (seed0.700/0.900 tạiV40), có thể bỏ rule warning khi dưới yellow hoặc tạo generic warning khi rule không case. Provider vắng/lỗi/không cấu hình đúng giữ rule fallback; WARNING fallback là YELLOW. Baseline không header giữ OR, v1/v2/v3 giữ semantics tương thích riêng. Không có weighted fusion/rule score trong quyết định customer, không ML training/Ollama. Budget BE4500ms/capacity2/reserve100ms, provider4s chia chung deadline; không chặn Confirm/OTP/tiền. Recipient activity aggregate chỉ account đích, completeness/null và source-derived facts, không raw history/PII. Trace V38/V39 có thêm warningLevel/decisionSource/redThreshold từV40; staff-only score/diagnostics. Chi tiết tại thiết kế advisory06/ma trận07.

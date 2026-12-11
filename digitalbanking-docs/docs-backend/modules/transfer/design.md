# Transfer — thiết kế hiện hành

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Runtime đã ghép bởi banking.bootstrap.TransferCompositionConfiguration →transfercandidate.web.TransferRuntimeConfiguration; tên Candidate không đồng nghĩa chưa đăng ký. TransferCreateService/Orchestrator T0/T1/T2 có provider thật Account/Limit/Identity/Ledger/Audit/Fraud/Notification. Controller POST /transfers, GET receipt/history và risk-assessment tùy chọn.

T0 input/security/replay/guard/step-up; T1 PENDING+idempotency+reservation+audit commit; claim fence rồi T2 locked money/ledger/usage/terminal replay response/outbox và C1/C2. Retry HTTP chỉ replay/processing/conflict, không settlement lần hai. Purpose khácUNKNOWN bind hash/OTP, advisoryDraftId chỉ trace. Recovery opt-in primary evidence/fence/lease hoặc manual, không sửa tiền từ timeout. Advisory độc lập Rule+SystemOne, không quyết định thanh toán; V39 terminal projection giải quyết liên kết trace async muộn.

## Thiết kế dùng chung

- [Transaction/provider contracts](../../../docs-common/design/05.%20Modules%20contract.md)
- [T0/T1/T2, rollback và recovery](../../../docs-common/design/02.%20consistency-concurrency.md)
- [C1/C2/C3, hash chain và retention](../../../docs-common/design/01.%20audit-traceability.md)
- [Session/CSRF/proof/PII](../../../docs-common/design/04.%20security.md)
- [Data dictionary, constraints và index](../../../reconciliation/database-inventory.md)
- [Chữ ký interface và consumer thực tế](../../../reconciliation/module-inventory.md)

Thiết kế chi tiết được quản lý tại các nguồn liên kết để tránh sao chép signature/DDL rồi lệch. [README module](README.md) giữ mục lục hồ sơ task; không coi “blocked” trong kế hoạch dev2 cũ là thiếu code ở main.

## Advisory capability v4

V4 là capability additive `X-Advisory-Capability: scenarios-v4`, scenario policy phải bật; một request combined trả đúng sáu field customer `status`, `warningLevel`, `reasons`, `correlationId`, `caseCode`, `questionCode`. SystemOne SUCCESS hợp lệ chọn NONE/YELLOW/RED theo dual config versioned (seed0.700/0.900 tạiV40), có thể bỏ rule warning khi dưới yellow hoặc tạo generic warning khi rule không case. Provider vắng/lỗi/không cấu hình đúng giữ rule fallback; WARNING fallback là YELLOW. Baseline không header giữ OR, v1/v2/v3 giữ semantics tương thích riêng. Không có weighted fusion/rule score trong quyết định customer, không ML training/Ollama. Budget BE4500ms/capacity2/reserve100ms, provider4s chia chung deadline; không chặn Confirm/OTP/tiền. Recipient activity aggregate chỉ account đích, completeness/null và source-derived facts, không raw history/PII. Trace V38/V39 có thêm warningLevel/decisionSource/redThreshold từV40; staff-only score/diagnostics. Chi tiết tại thiết kế advisory06/ma trận07.

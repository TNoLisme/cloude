# Transfer — tổng quan

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Runtime đã ghép bởi banking.bootstrap.TransferCompositionConfiguration →transfercandidate.web.TransferRuntimeConfiguration; tên Candidate không đồng nghĩa chưa đăng ký. TransferCreateService/Orchestrator T0/T1/T2 có provider thật Account/Limit/Identity/Ledger/Audit/Fraud/Notification. Controller POST /transfers, GET receipt/history và risk-assessment tùy chọn.

T0 input/security/replay/guard/step-up; T1 PENDING+idempotency+reservation+audit commit; claim fence rồi T2 locked money/ledger/usage/terminal replay response/outbox và C1/C2. Retry HTTP chỉ replay/processing/conflict, không settlement lần hai. Purpose khácUNKNOWN bind hash/OTP, advisoryDraftId chỉ trace. Recovery opt-in primary evidence/fence/lease hoặc manual, không sửa tiền từ timeout. Advisory độc lập Rule+SystemOne, không quyết định thanh toán; V39 terminal projection giải quyết liên kết trace async muộn.

[Hướng dẫn module hiện hành](../transfer/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

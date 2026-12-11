# Transfer — hiện trạng module

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Runtime đã ghép bởi banking.bootstrap.TransferCompositionConfiguration →transfercandidate.web.TransferRuntimeConfiguration; tên Candidate không đồng nghĩa chưa đăng ký. TransferCreateService/Orchestrator T0/T1/T2 có provider thật Account/Limit/Identity/Ledger/Audit/Fraud/Notification. Controller POST /transfers, GET receipt/history và risk-assessment tùy chọn.

T0 input/security/replay/guard/step-up; T1 PENDING+idempotency+reservation+audit commit; claim fence rồi T2 locked money/ledger/usage/terminal replay response/outbox và C1/C2. Retry HTTP chỉ replay/processing/conflict, không settlement lần hai. Purpose khácUNKNOWN bind hash/OTP, advisoryDraftId chỉ trace. Recovery opt-in primary evidence/fence/lease hoặc manual, không sửa tiền từ timeout. Advisory độc lập Rule+SystemOne, không quyết định thanh toán; V39 terminal projection giải quyết liên kết trace async muộn.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V39](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [GAP-02-recipient-resolve-handoff](GAP-02-recipient-resolve-handoff.md)
- [GAP-08-M5-runtime-handoff](GAP-08-M5-runtime-handoff.md)
- [GAP-09-frontend-recovery-handoff](GAP-09-frontend-recovery-handoff.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-01.md) ghi lệnh/kết quả thực chạy.

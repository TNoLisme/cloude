# Fraud/Advisory — hiện trạng module

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

FraudEvaluation/JdbcFraudEvaluation đọc rule DB hiệu lực, tạo flag T2 và review qua REST; LARGE_VALUE seed mới>=50M sauV27 (chỉ nâng default chưa chỉnh), HIGH_FREQUENCY>5/600s đếm customer intents trong window. app.fraud.velocity-* không là nguồn rule DB. Seed auto_block=false, pipeline hỗ trợ BLOCK khi config auto_block bật. Fail-open chỉ sau savepoint rollback an toàn/usable transaction; audit flag bắt buộc C2.

Advisory PreTransferAdvisory độc lập trước confirm: Rule+SystemOne monotone OR, threshold/policy DB versioned, hai phase, thiếu history không all-clear. Default route/classifier off, budget2000ms/capacity2/reserve100ms. Không ML/Ollama/weighted score. Async trace V38 queue256/core1/max2 AbortPolicy catch+metrics/REQUIRES_NEW; V39 projection exact terminal link, ambiguous bỏ reference, không synchronous UPDATE/wait150ms trong transfer. Staff reads masked, không raw prompt/secret/response trong trace.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud)
- [AdvisoryAssessmentTracePort](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/AdvisoryAssessmentTracePort.java)
- [AdvisoryThresholdQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/AdvisoryThresholdQuery.java)
- [FraudEvaluation](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/FraudEvaluation.java)
- [FraudFlagSummaryQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/FraudFlagSummaryQuery.java)
- [PreTransferAdvisory](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/PreTransferAdvisory.java)
- [AdvisoryAssessmentController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/AdvisoryAssessmentController.java)
- [FraudFlagController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V39](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [BE-AI-01-advisory-implementation-status](BE-AI-01-advisory-implementation-status.md)
- [BE-AI-01-app-scam-offline-evaluation](BE-AI-01-app-scam-offline-evaluation.md)
- [BE-AI-01-fraud-feasibility](BE-AI-01-fraud-feasibility.md)
- [BE-AI-01-verification-report](BE-AI-01-verification-report.md)
- [BE-AI-02-risk-signals-and-levels](BE-AI-02-risk-signals-and-levels.md)
- [BE-AI-03-implementation-and-review](BE-AI-03-implementation-and-review.md)
- [BE-AI-03-verification-report](BE-AI-03-verification-report.md)
- [BE-FRD-01-rules-and-review](BE-FRD-01-rules-and-review.md)
- [BE-FRD-01-verification-report](BE-FRD-01-verification-report.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-01.md) ghi lệnh/kết quả thực chạy.

# Fraud/Advisory — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

FraudEvaluation/JdbcFraudEvaluation đọc rule DB hiệu lực, tạo flag T2 và review qua REST; LARGE_VALUE seed mới>=50M sauV27 (chỉ nâng default chưa chỉnh), HIGH_FREQUENCY>5/600s đếm customer intents trong window. app.fraud.velocity-* không là nguồn rule DB. Seed auto_block=false, pipeline hỗ trợ BLOCK khi config auto_block bật. Fail-open chỉ sau savepoint rollback an toàn/usable transaction; audit flag bắt buộc C2.

V4 là capability additive `X-Advisory-Capability: scenarios-v4`, scenario policy phải bật; một request combined trả đúng sáu field customer `status`, `warningLevel`, `reasons`, `correlationId`, `caseCode`, `questionCode`. SystemOne SUCCESS hợp lệ chọn NONE/YELLOW/RED theo dual config versioned (seed0.700/0.900 tạiV40), có thể bỏ rule warning khi dưới yellow hoặc tạo generic warning khi rule không case. Provider vắng/lỗi/không cấu hình đúng giữ rule fallback; WARNING fallback là YELLOW. Baseline không header giữ OR, v1/v2/v3 giữ semantics tương thích riêng. Không có weighted fusion/rule score trong quyết định customer, không ML training/Ollama. Budget BE4500ms/capacity2/reserve100ms, provider4s chia chung deadline; không chặn Confirm/OTP/tiền. Recipient activity aggregate chỉ account đích, completeness/null và source-derived facts, không raw history/PII. Trace V38/V39 có thêm warningLevel/decisionSource/redThreshold từV40; staff-only score/diagnostics. Chi tiết tại thiết kế advisory06/ma trận07.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud)
- [AdvisoryAssessmentTracePort](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/AdvisoryAssessmentTracePort.java)
- [AdvisoryThresholdQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/AdvisoryThresholdQuery.java)
- [FraudEvaluation](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/FraudEvaluation.java)
- [FraudFlagSummaryQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/FraudFlagSummaryQuery.java)
- [PreTransferAdvisory](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/PreTransferAdvisory.java)
- [AdvisoryAssessmentController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/AdvisoryAssessmentController.java)
- [FraudFlagController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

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

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.
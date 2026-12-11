# Fraud/Advisory — tổng quan

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

FraudEvaluation/JdbcFraudEvaluation đọc rule DB hiệu lực, tạo flag T2 và review qua REST; LARGE_VALUE seed mới>=50M sauV27 (chỉ nâng default chưa chỉnh), HIGH_FREQUENCY>5/600s đếm customer intents trong window. app.fraud.velocity-* không là nguồn rule DB. Seed auto_block=false, pipeline hỗ trợ BLOCK khi config auto_block bật. Fail-open chỉ sau savepoint rollback an toàn/usable transaction; audit flag bắt buộc C2.

Advisory PreTransferAdvisory độc lập trước confirm: Rule+SystemOne monotone OR, threshold/policy DB versioned, hai phase, thiếu history không all-clear. Default route/classifier off, budget2000ms/capacity2/reserve100ms. Không ML/Ollama/weighted score. Async trace V38 queue256/core1/max2 AbortPolicy catch+metrics/REQUIRES_NEW; V39 projection exact terminal link, ambiguous bỏ reference, không synchronous UPDATE/wait150ms trong transfer. Staff reads masked, không raw prompt/secret/response trong trace.

[Hướng dẫn module hiện hành](../fraud/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

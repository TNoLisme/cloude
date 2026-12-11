# Readiness backend hiện hành

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Common/Identity/Customer/Account/Limit/Ledger/Audit/Fraud/Notification/Admin/Transfer providers đã có wiring thật trên main. Các blocker skeleton/missing session/audit/ledger port trong báo cáo11/2026 không là blocker hiện hành. Readiness vẫn phụ thuộc DB V1–V39/grants, crypto/DB secrets/origins/profile và các gateway/optional flags theo môi trường.

PackagedApplicationReadinessIntegrationTest chạy đúng bootJar với PostgreSQL16 và role tách; đây là local verification, không cloud TLS/DR/business acceptance. Actuator public health status-only; API health/metrics theo quyền. Missing required config/provider không fake success. FIDO/SMS/recovery/advisory/archive không tự active từ code tồn tại.

Build/check dùng Java21/Docker, clean check; perfTest riêng. Targeted docs verification không thay full suite/release acceptance; báo cáo số chính xác ở [run-01](../../reconciliation/evidence/run-01.md). [Configuration](configuration.md), [test plan](../../docs-common/09.%20Test%20plan.md), [runbook](cloud-runbook.md).

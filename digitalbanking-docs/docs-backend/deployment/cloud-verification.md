# Kiểm chứng cloud — phạm vi và oracle

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

| Mức | Bằng chứng | Không tự chứng minh |
|---|---|---|
| Source | workflow/config/DDL/controller | Cloud đang chạy đúng commit hoặc secrets/SG đúng |
| Local/QA thật | JAR+PostgreSQL/API/browser/evidence | Cloud TLS/RDS/ingress/DR |
| CD artifact | Job output/tag/digest | SSH step chạy hoặc app healthy |
| Cloud smoke | Host artifact/config + HTTP/browser/DB/metrics | D5 tiền hoặc uptime dài hạn |
| Cloud acceptance | Critical flows/invariants/security/restore/load theo release | Sign-off người chưa review |

Hậu kiểm cần commit/image digest; health/Flyway/JPA; OTP/session/CSRF; FIDO khi bật; self/staff permission/ownership; transfer/receipt/history/limit/ledger/audit/outbox; approval/recovery/retention/advisory theo flags. TLS origin/header/DB private/secret management và restore kiểm ở môi trường thật.

Main có k6 mới634 GET200 và123 POST4xx/429,0 POST2xx; không đủ chứng minh D5 20RPS600s hoặc invariant DB. CloudWatch artifact riêng window12h không thay API flow/primary reconciliation. GO-LIVE05/12 là báo cáo lịch sử local trên baseline riêng, không cloud/current sign-off. [Test plan](../../docs-common/09.%20Test%20plan.md), [evidence docs](../../reconciliation/evidence/run-02.md).

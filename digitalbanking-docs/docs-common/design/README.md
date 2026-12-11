# Thiết kế theo runtime main

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).

| Thiết kế | Nội dung hiện hành |
|---|---|
| [01 Audit](01.%20audit-traceability.md) | C1/C2/C3, JCS chain, query/export, hold/archive copy |
| [02 Consistency](02.%20consistency-concurrency.md) | T0/T1/T2, lock order, savepoint, idempotency, primary recovery |
| [03 Fraud](03.%20fraud-detection-rules.md) | Rule T2 DB50M/>5 trong600s, review và fail-open có giới hạn |
| [04 Security](04.%20security.md) | Opaque session/CSRF, WebAuthn/OTP, permissions/proof, PII/log boundary |
| [05 Modules](05.%20Modules%20contract.md) | Provider-owned API, transaction boundary và source consumers |
| [06 Advisory](06.%20transfer-advisory.md) | Rule+SystemOne, policy/features/trace V34–V40, giới hạn |

FINAL-2026-12-05 và các GAP review là hồ sơ thời điểm, không tài liệu tổng hợp runtime mới. Không coi finding đã ghi ngày05/12 là còn mở nếu source V39 đã xử lý; không tự gán independent review/sign-off. [Current-state](../../reconciliation/current-state.md), [register](../../reconciliation/document-register.md).

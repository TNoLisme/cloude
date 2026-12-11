# Common platform — hiện trạng module

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Common cung cấp config/context/crypto/error/logging: opaque session/CSRF security chain qua SessionAuthenticator do Identity hiện thực, permission gates, bounded process-local token buckets/body limit, CORS/security headers, ProblemWriter RFC9457, safe JSON stdout/metrics/health. Không còn trạng thái “identity adapter chưa có”; cả SPI và provider runtime đã ghép.

PiiCryptoService AES256GCM/keyID/AAD, HmacService blind index, JcsCanonicalizer, PiiMaskingUtils dùng bởi domain provider. Correlation filter validate/preserve hoặc sinh safe ID, server requestId riêng, explicit async bind/cleanup. Common không sở hữu bảng nghiệp vụ/transaction; generic SQLSTATE mapping không quyết định replay hoặc retry tiền.

Boot4.1.3, Jackson2 compatibility HTTP strict, Springdoc3.1.1, BC1.87; health status-only public, protected metrics/health theo role. Forward headers none, limiter process-local/peer socket; cloud TLS/distributed quota không suy từ property. Domain audit C1/C2/C3 do Audit provider, technical logs không thay durable evidence.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/common)
- [HealthController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/common/config/HealthController.java)
- [OpenApiContractController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/common/config/OpenApiContractController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V39](../../../reconciliation/database-inventory.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-01.md) ghi lệnh/kết quả thực chạy.

# Customer — thiết kế hiện hành

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

CustomerQuery cung cấp identity theo user/customer, không có pseudo-method getCustomerView/resolveNotificationDestination trong interface này. Profile self và staff detail dùng application services/PII view riêng; staff scope và masked fields theo permission. RecipientNameQuery chỉ cấp tên đầy đủ cho recipient resolve; CustomerDeliveryContact cấp số điện thoại theo OTP/transfer purpose tới gateway, không broadcast raw PII.

CustomerLifecycle.activate chạy atomic với CustomerActivationPolicy.ensureDefaults do Limit cung cấp và C2; default5M/20M bền trước activation, không fabricate ID/config trong GET. CCCD optional12digits qua self national-id GET/POST; AES256GCM/AAD owner-field, chỉ mask, POST recent MFA, không giá trị trong log/audit. Đây không phải eKYC. Không có public create customer/account hoặc opening balance workflow production.

## Thiết kế dùng chung

- [Transaction/provider contracts](../../../docs-common/design/05.%20Modules%20contract.md)
- [T0/T1/T2, rollback và recovery](../../../docs-common/design/02.%20consistency-concurrency.md)
- [C1/C2/C3, hash chain và retention](../../../docs-common/design/01.%20audit-traceability.md)
- [Session/CSRF/proof/PII](../../../docs-common/design/04.%20security.md)
- [Data dictionary, constraints và index](../../../reconciliation/database-inventory.md)
- [Chữ ký interface và consumer thực tế](../../../reconciliation/module-inventory.md)

Thiết kế chi tiết được quản lý tại các nguồn liên kết để tránh sao chép signature/DDL rồi lệch. [README module](README.md) giữ mục lục hồ sơ task; không coi “blocked” trong kế hoạch dev2 cũ là thiếu code ở main.

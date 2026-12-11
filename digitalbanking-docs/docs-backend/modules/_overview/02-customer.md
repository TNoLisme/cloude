# Customer — tổng quan

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

CustomerQuery cung cấp identity theo user/customer, không có pseudo-method getCustomerView/resolveNotificationDestination trong interface này. Profile self và staff detail dùng application services/PII view riêng; staff scope và masked fields theo permission. RecipientNameQuery chỉ cấp tên đầy đủ cho recipient resolve; CustomerDeliveryContact cấp số điện thoại theo OTP/transfer purpose tới gateway, không broadcast raw PII.

CustomerLifecycle.activate chạy atomic với CustomerActivationPolicy.ensureDefaults do Limit cung cấp và C2; default5M/20M bền trước activation, không fabricate ID/config trong GET. CCCD optional12digits qua self national-id GET/POST; AES256GCM/AAD owner-field, chỉ mask, POST recent MFA, không giá trị trong log/audit. Đây không phải eKYC. Không có public create customer/account hoặc opening balance workflow production.

[Hướng dẫn module hiện hành](../customer/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

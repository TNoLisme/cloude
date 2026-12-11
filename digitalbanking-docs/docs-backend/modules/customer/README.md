# Customer — hiện trạng module

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

CustomerQuery cung cấp identity theo user/customer, không có pseudo-method getCustomerView/resolveNotificationDestination trong interface này. Profile self và staff detail dùng application services/PII view riêng; staff scope và masked fields theo permission. RecipientNameQuery chỉ cấp tên đầy đủ cho recipient resolve; CustomerDeliveryContact cấp số điện thoại theo OTP/transfer purpose tới gateway, không broadcast raw PII.

CustomerLifecycle.activate chạy atomic với CustomerActivationPolicy.ensureDefaults do Limit cung cấp và C2; default5M/20M bền trước activation, không fabricate ID/config trong GET. CCCD optional12digits qua self national-id GET/POST; AES256GCM/AAD owner-field, chỉ mask, POST recent MFA, không giá trị trong log/audit. Đây không phải eKYC. Không có public create customer/account hoặc opening balance workflow production.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer)
- [CustomerActivationPolicy](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerActivationPolicy.java)
- [CustomerDeliveryContact](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerDeliveryContact.java)
- [CustomerLifecycle](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerLifecycle.java)
- [CustomerQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerQuery.java)
- [RecipientNameQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/RecipientNameQuery.java)
- [CustomerAdminDetailController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerAdminDetailController.java)
- [CustomerLifecycleController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerLifecycleController.java)
- [CustomerNationalIdController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerNationalIdController.java)
- [CustomerProfileController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerProfileController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V39](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [BE-CUS-IMP-01](BE-CUS-IMP-01.md)
- [BE-CUS-IMP-02](BE-CUS-IMP-02.md)
- [BE-CUS-IMP-03](BE-CUS-IMP-03.md)
- [BE-CUS-IMP-04](BE-CUS-IMP-04.md)
- [BE-CUS-IMP-05](BE-CUS-IMP-05.md)
- [BE-CUS-IMP-06](BE-CUS-IMP-06.md)
- [BE-CUS-IMP-07](BE-CUS-IMP-07.md)
- [BE-CUS-IMP-08](BE-CUS-IMP-08.md)
- [BE-CUS-IMP-09](BE-CUS-IMP-09.md)
- [BE-CUS-IMP-10](BE-CUS-IMP-10.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-01.md) ghi lệnh/kết quả thực chạy.

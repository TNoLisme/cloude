# Limit — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

TransferLimits quản lý customer guard bằng advisory xact lock, snapshot/step-up, durable reservation, locked check, settle/release và evidence. Tất cả JOIN transaction caller với guard; CUSTOMER rồi ACCOUNT, revalidate config/business date theo primary terminalAt. Config/usage/effect có version, không reset counter khi đổi config; missing config fail-closed cho tiền, GET không fabricate hạn mức vô hạn.

V28 limit_default_policy SYSTEM v1: CUSTOMER5M/lệnh20M/ngày, provision trước activation qua CustomerActivationPolicy; default backfill bounded100 dryRun/apply, không ghi đè lịch sử/customer config đã có. Discretionary proposal/approve dùng LimitPolicy: trần sản phẩm50M/100M, cần APP_LIMIT_POLICY_MAX_PER_TRANSACTION/MAX_DAILY hợp lệ không vượt trần; source default rỗng nên chưa cấu hình trả503 khi propose/approve, vượt policy422, reject không bị chặn chỉ vì thiếu policy. Step-up single>=10M/projectedDaily>20M là chính sách riêng.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit)
- [ApplicableLimits](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/ApplicableLimits.java)
- [LimitChanges](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitChanges.java)
- [LimitConfigMutationPort](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitConfigMutationPort.java)
- [LimitConfiguration](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitConfiguration.java)
- [LimitEnforcement](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitEnforcement.java)
- [LimitRules](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitRules.java)
- [LimitUsage](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitUsage.java)
- [TransferLimits](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/TransferLimits.java)
- [DefaultLimitController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/in/DefaultLimitController.java)
- [LimitCustomerController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/in/LimitCustomerController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [DELIVERY-PLAN](DELIVERY-PLAN.md)
- [DEV2-MIGRATION](DEV2-MIGRATION.md)
- [E1-verification](E1-verification.md)
- [E2-verification](E2-verification.md)
- [E3-verification](E3-verification.md)
- [E4-verification](E4-verification.md)
- [REF-VERIFICATION](REF-VERIFICATION.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.

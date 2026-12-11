# Limit — tổng quan

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

TransferLimits quản lý customer guard bằng advisory xact lock, snapshot/step-up, durable reservation, locked check, settle/release và evidence. Tất cả JOIN transaction caller với guard; CUSTOMER rồi ACCOUNT, revalidate config/business date theo primary terminalAt. Config/usage/effect có version, không reset counter khi đổi config; missing config fail-closed cho tiền, GET không fabricate hạn mức vô hạn.

V28 limit_default_policy SYSTEM v1: CUSTOMER5M/lệnh20M/ngày, provision trước activation qua CustomerActivationPolicy; default backfill bounded100 dryRun/apply, không ghi đè lịch sử/customer config đã có. Discretionary proposal/approve dùng LimitPolicy: trần sản phẩm50M/100M, cần APP_LIMIT_POLICY_MAX_PER_TRANSACTION/MAX_DAILY hợp lệ không vượt trần; source default rỗng nên chưa cấu hình trả503 khi propose/approve, vượt policy422, reject không bị chặn chỉ vì thiếu policy. Step-up single>=10M/projectedDaily>20M là chính sách riêng.

[Hướng dẫn module hiện hành](../limit/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

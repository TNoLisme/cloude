# Backend — mục lục bản chốt

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../reconciliation/README.md).

## Module và trạng thái

Provider/core REST đã ghép trong source main; không còn danh sách Customer/Account/Limit/Admin skeleton hoặc Transfer chưa activate. Tính năng optional vẫn có điều kiện cấu hình; source tồn tại không là gate test/cloud đã pass.

- [identity](modules/identity/README.md)
- [customer](modules/customer/README.md)
- [account](modules/account/README.md)
- [transfer](modules/transfer/README.md)
- [ledger](modules/ledger/README.md)
- [limit](modules/limit/README.md)
- [audit](modules/audit/README.md)
- [fraud](modules/fraud/README.md)
- [notification](modules/notification/README.md)
- [admin](modules/admin/README.md)
- [recipient](modules/recipient/README.md)
- [common](modules/common/README.md)

11 domain package gồm recipient; common nền tảng/bootstrap composition không phải domain. Kế hoạch “11 module” cũ có common/chưa recipient là lịch sử. [Provider signatures/consumers](../reconciliation/module-inventory.md).

## Hướng dẫn

- [Architecture/conventions](00.%20architecture%20%26%20conventions.md).
- [Deployment/configuration](deployment/README.md).
- [DB](../reconciliation/database-inventory.md), [HTTP API](../reconciliation/api-inventory.md), [property/bean conditions](../reconciliation/configuration-inventory.md).
- [Current-state](../reconciliation/current-state.md), [test plan](../docs-common/09.%20Test%20plan.md), [phiếu kiểm mới](../reconciliation/evidence/run-01.md).

BE task/report/workofteam là lịch sử theo commit/ngày, giữ bằng chứng kết quả gốc; xem README từng module để đọc hành vi hiện tại. Không copy số test cũ hoặc chữ “chờ provider” vào release status. Lượt docs không đổi code/DDL/OpenAPI/frontend, không push/deploy.

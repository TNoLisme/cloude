# Account — hiện trạng module

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

AccountQuery read/resolve/ownership, AccountBalance lock accounts theo account_id ASC và conditional debit/credit tham gia cùng T2. Credit savepoint hỗ trợ owner phân loại lỗi; không tự transaction riêng giữa debit và credit. AccountTransferEvidence đọc account_transfer_movement cho recovery bên cạnh ledger evidence.

Read self chỉ ownership, staff exact-ID/list theo role+ACCOUNT_READ/CustomerQuery, PII mask. Số tài khoản mã hóa/blind index, không plaintext lookup. Status ACTIVE/LOCKED/CLOSED qua AccountStatusCommand/Admin maker-checker và OTP/idempotency/expected status_version; row lock đồng bộ money, CLOSED terminal và hai balances0. V33 đã có status lifecycle/C2, không còn blocker chờ viết status transition. Public onboarding/mở tài khoản và provenance tiền đầu vào production chưa có.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account)
- [AccountBalance](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountBalance.java)
- [AccountContractChecks](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountContractChecks.java)
- [AccountQuery](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountQuery.java)
- [AccountStatusCommand](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountStatusCommand.java)
- [AccountTransferEvidence](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountTransferEvidence.java)
- [AccountController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AccountController.java)
- [AdminCustomerAccountsController](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AdminCustomerAccountsController.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V39](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [BE-ACC-01](BE-ACC-01.md)
- [BE-ACC-02](BE-ACC-02.md)
- [BE-ACC-03](BE-ACC-03.md)
- [BE-ACC-04](BE-ACC-04.md)
- [BE-ACC-05](BE-ACC-05.md)
- [BE-ACC-06](BE-ACC-06.md)
- [BE-ACC-07](BE-ACC-07.md)
- [BE-ACC-09](BE-ACC-09.md)
- [BE-ACC-10](BE-ACC-10.md)
- [BE-ACC-11](BE-ACC-11.md)
- [BE-ACC-12](BE-ACC-12.md)
- [BE-ACC-DOC-01](BE-ACC-DOC-01.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-01.md) ghi lệnh/kết quả thực chạy.

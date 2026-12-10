# Module `ledger` — Chỉ mục

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** BE-MOD-LEDGER-00
> **Phiên bản:** v1.1 — 17/11/2026
> **Trạng thái:** Draft — chờ review
> **Owner:** Phương; **Reviewer:** Transfer, Account, DB, API, Audit, Security, QA, Ops

Ledger sở hữu bút toán kép append-only và cung cấp evidence cho đối soát. Transfer điều phối money path; Account sở hữu số dư. Baseline DEC-LED-002 giao projection lịch sử PENDING/FAILED/COMPLETED cho Transfer với facts từ Account.

**VP-02 ngày03/12/2026:** application bootstrap sở hữu đăng ký `LedgerPostingConfiguration` cùng lát Transfer; consumer chỉ import `ledger.api`. `TransferCompositionPostgreSqlIntegrationTest` kiểm startup thực bằng `banking_app`, một provider qua Spring proxy, MANDATORY ngoài transaction bị từ chối và cờ tắt không bật provider. [Phiếu kiểm chứng](../../../integration-e2e-audit/evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/run.md); không thay hợp đồng/bất biến posting hoặc migration.

- [Thiết kế chi tiết](design.md): phạm vi, hiện trạng, workflow, API, database, security và rủi ro.
- [Kế hoạch và checklist](tasks/README.md): công việc, phụ thuộc, tiêu chí nghiệm thu và evidence.
- [BE-LED-03 — Posting](tasks/BE-LED-03.md): contract, domain/persistence, transaction, rollback và vector kiểm thử cho provider Ledger. [Evidence provider](tasks/evidence/BE-LED-03.md) (LED-POST-01–14, candidate).
- [[digitalbanking-docs/docs-common/design/05. Modules contract.md]] §9, §12.3, §13.4: contract và điểm chờ review.
- [[digitalbanking-docs/docs-backend/modules/_overview/05-ledger.md]] tóm tắt boundary và dẫn tới các nguồn chính thức.

**Cập nhật BE-INT-06 (19/11/2026)** · Ledger posting chạy trên V14 canonical trong cùng T2 với Account và Limit. Transfer truyền `ledgerBalance` từ hai UPDATE; Ledger flush và kiểm tra cặp bút toán từ PostgreSQL trước khi Limit settle. [Kiểm chứng BE-INT-06](../../workofteam/integration%20modules/BE-INT-06-verification.md)

**Snapshot 17/11/2026:** provider posting BE-LED-03 đã triển khai trong `banking.ledger` (api/domain/application/adapter, MANDATORY, read-back native projection) với 103 test mới LED-POST-01–14 PASS trên PostgreSQL 16 candidate; service/adapter đăng ký tường minh, chưa kích hoạt production. Account vẫn chưa có Java provider; migration production cho `account`/`ledger_entry` chưa có trong chain Flyway (duplicate V2 chờ DB owner). Transfer có candidate và test PostgreSQL dùng fixture giả lập, chưa chứng minh tích hợp provider thật hay money path. Security common đã khai báo matcher cho GET transactions; ownership/scope vẫn cần kiểm chứng. BE-LED-01 có baseline DEC-LED-001–003 và bộ fixture contract; owner review và evidence tích hợp còn chờ. [BE-LED-02](tasks/BE-LED-02.md) có schema candidate và kiểm thử PostgreSQL 16 với fixture FK Account/Transfer. Việc kích hoạt production chờ chain Flyway và migration thật của các owner.

**VP-08 ngày04/12/2026:** Trên `audit-E2E@e1251f6` cộng test delta, PostgreSQL kiểm đồng thời/atomicity183/183; năm vòng stress độc lập30/30 mỗi vòng, giữ funded10/20 và timeout gốc. Mỗi COMPLETED đối chiếu đúng cặp ledger với Account movement, reservation/usage/audit/outbox; các fault money/ledger/usage/audit/outbox rollback, terminal và ledger không bị sửa, Ledger giữ JOIN/MANDATORY. Probe chỉ trong test, không đổi mã nghiệp vụ. Chờ review tích hợp; không thay gate restart thật VP-09 hoặc release VP-25. [Phiếu VP-08](../../../integration-e2e-audit/evidence/VP-08/2026-12-04-184503-e1251f6/run.md).

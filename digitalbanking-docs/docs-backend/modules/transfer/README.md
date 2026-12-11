# Module `transfer` — Chỉ mục

**GAP-09 / 28/11/2026:** FE chọn GET reference/history và đối chiếu manual theo BE hiện có, không sửa BE code hoặc contract. [[digitalbanking-docs/docs-backend/modules/transfer/GAP-09-frontend-recovery-handoff.md]] ghi guard/GET và điều kiện nối mutation GAP-08; không là nghiệm thu E2E.

**GAP-02 / 28/11/2026:** bổ sung API recipient resolve độc lập, full name theo ngoại lệ và quota DB chia sẻ, không thay create/replay/recovery transfer. Bản ghi thay đổi cho BE: [[digitalbanking-docs/docs-backend/modules/transfer/GAP-02-recipient-resolve-handoff.md]]; Security: [[digitalbanking-docs/docs-common/design/GAP-02-recipient-disclosure-review.md]]. Mức kiểm chứng theo phiếu, chưa ghi release/merge.

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-TRANSFER-00`
> **Phiên bản:** v1.5
> **Ngày cập nhật:** 19/11/2026
> **Trạng thái:** T0/T1 đã ghép theo BE-INT-05. T2 Account/Ledger/Limit đã ghép theo BE-INT-06. Fraud thật, Audit C2→C1 và C3 fallback đã được xác minh theo BE-INT-07. BE-INT-08/10 đã có provider notification/recovery; main kích hoạt Transfer bằng composition root, recovery scheduler vẫn opt-in. [Kiểm chứng Fraud và Audit](../../workofteam/integration%20modules/BE-INT-07-verification.md)
> **Owner:** Vũ
> **Reviewer:** Backend Lead, Account/Ledger/Identity, QA, Security — chờ review
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/03. SRS.md]] §2.4, §2.13; [[digitalbanking-docs/docs-common/06. System architecture.md]] §6–§8; [[digitalbanking-docs/docs-backend/00. architecture & conventions.md]] §12.

`transfer` điều phối chuyển tiền giữa các tài khoản trong cùng ngân hàng mô phỏng; chịu trách nhiệm vòng đời transfer, idempotency và phục hồi PENDING. Module phối hợp với account, identity, ledger, limit, audit, fraud, notification và common qua internal API. Nó không sở hữu số dư, ledger hay cơ chế xác thực của các module đó.

- [Thiết kế chi tiết](design.md): phạm vi, kiến trúc, DB, API, T0–T3, bảo mật, recovery, kiểm thử và các quyết định còn mở.
- [Kế hoạch và checklist triển khai](tasks/README.md): thứ tự, phụ thuộc, tiêu chí nghiệm thu và evidence cho từng task (`BE-TRF-01`..`BE-TRF-09`).
- [BE-TRF-01](tasks/BE-TRF-01.md) & [BE-TRF-02](tasks/BE-TRF-02.md): chốt hợp đồng liên module, candidate DDL (`db/transfer-candidate/V2__transfer.sql` → `V7` khi tích hợp), domain state machine và JPA persistence adapter.
- [BE-TRF-03](tasks/BE-TRF-03.md) & [BE-TRF-04](tasks/BE-TRF-04.md): HTTP boundary (`TransferController`, `TransferCreateService`, `TransferQueryService`), JCS request hash, idempotency, `TransferCreateOrchestrator` và UUID challenge binding (`DEC-TRF-016`, `DEC-TRF-017`).
- [BE-TRF-05](tasks/BE-TRF-05.md) & [BE-TRF-06](tasks/BE-TRF-06.md): T2 settlement candidate (`TransferSettlementCandidate`), recovery/reconciliation/purge (`TransferRecoveryCandidate`, `TransferRecoveryJob`) và runbook vận hành.
- [BE-TRF-07](tasks/BE-TRF-07.md): candidate security/context/audit (`TransferStaffScope`), metrics/alerts (`TransferTelemetry`) và mapping outbox T2 (`TransferNotifications`). [Evidence kiểm thử](tasks/evidence/BE-TRF-07-candidate.md).
- [[digitalbanking-docs/docs-backend/modules/_overview/04-transfer.md]]: tài liệu tổng quan module Transfer (đã đồng bộ với `04`, `07` và `DEC-TRF-001..017`).

**BE-INT-05 (19/11/2026).** `TransferCreateIntegrationConfiguration` nối POST Transfer với Customer, Account, Limit, Identity, Audit và persistence V13/V20. HTTP retry tra global key trước preflight. T0 dispatch sau commit. T1 commit intent, key, reservation, consume/attach nếu cần và C1 trước handoff. [Chi tiết task](../../workofteam/integration%20modules/BE-INT-05.md)

**Snapshot triển khai độc lập (18/11/2026; không phải trạng thái kích hoạt main):** Toàn bộ các thành phần ứng viên `BE-TRF-01..07` đã được triển khai và kiểm chứng độc lập trong `com.simulatedbank.banking.transfer` và `com.simulatedbank.transfercandidate` (ngoài component-scan mặc định cho đến khi hoàn tất wiring với các provider thật):
- **Domain & Persistence (`BE-TRF-02`):** Value objects, state machine, `TransferRequestHash`, `IdempotencyDecision`, `StepUpAmountPolicy`, `IdempotencyRetention`, `TransferReferenceGenerator`, SQL primitives (`TransferPersistence`), JPA adapter (`transfercandidate.persistence`) và migration candidate `db/transfer-candidate/V2__transfer.sql` (12 migration tests + 8 JPA PostgreSQL tests).
- **HTTP Boundary & Query (`BE-TRF-03`, `DEC-TRF-016`):** `TransferCreateInput` (10 tests), `TransferController`, `TransferCreateService`, `TransferQueryService`, `SecurityDenyAudit` và 38 unit/slice/OpenAPI contract tests.
- **Preflight, Step-Up, T1 & Orchestrator (`BE-TRF-04`, `DEC-TRF-017`):** `TransferPreflightCandidate` (13 tests), `TransferIntentCandidate` (14 tests), `TransferCreateOrchestrator` (seam điều phối T0/T1/T2 và ánh xạ UUID challenge sang FK nội bộ).
- **T2 Settlement (`BE-TRF-05`):** `TransferSettlementCandidate` (19 unit/fake tests + 5 PostgreSQL transactional tests với synthetic providers).
- **Recovery, Reconciliation & Purge (`BE-TRF-06`):** `TransferRecoveryCandidate` và `TransferRecoveryJob` (quét định kỳ 60 giây, 2-phase claim fence, evidence reconciliation, TTL purge).
- **Security Scope, Telemetry & Notification Outbox (`BE-TRF-07`):** `TransferStaffScope`, `TransferTelemetry`, `TransferNotifications` và bộ quy tắc cảnh báo Ops ([tasks/ops/README.md](tasks/ops/README.md)).

Bean runtime đã được `TransferCompositionConfiguration` import tường minh cùng provider Account/Limit/Ledger/Identity/Audit/Fraud/Notification. Canonical chain hiện V1–V40; tên `transfercandidate` giữ từ giai đoạn phát triển, không có nghĩa route chưa được đăng ký. Trạng thái task/nghiệm thu vẫn theo evidence từng revision.

## Change Log

| Version | Ngày | Người cập nhật | Mô tả |
|---|---|---|---|
| 1.0 | 15/11/2026 | Vũ (`transfer`) | Tạo chỉ mục thiết kế và kế hoạch; ghi hiện trạng sau rà soát source. |
| 1.1 | 16/11/2026 | Vũ (`transfer`) | Cập nhật hiện trạng T1/T2 candidate, primitive độc lập và giới hạn evidence. |
| 1.2 | 16/11/2026 | Vũ (`transfer`) | Đồng bộ preflight, T2/recovery candidate và phạm vi kiểm thử synthetic. |
| 1.3 | 16/11/2026 | Vũ (`transfer`) | Ghi nhận JPA mapping/terminal adapter candidate, boundary ArchUnit và evidence `check` đầy đủ (298 test, 95 Transfer). |
| 1.4 | 17/11/2026 | Vũ (`transfer`) | Thêm chỉ mục đặc tả BE-TRF-07. |
| 1.5 | 18/11/2026 | Backend Team | Đồng bộ toàn bộ hiện trạng `BE-TRF-01..07` (`TransferController`, `TransferCreateOrchestrator`, `TransferRecoveryCandidate`, `TransferTelemetry`, `TransferNotifications`) và chuẩn hóa tài liệu. |

**VP-08 ngày04/12/2026:** Trên `audit-E2E@e1251f6` cộng test delta, PostgreSQL kiểm đồng thời/atomicity183/183; năm vòng stress độc lập30/30 mỗi vòng, giữ funded10/20 và timeout gốc. Mỗi COMPLETED đối chiếu đúng cặp ledger với Account movement, reservation/usage/audit/outbox; các fault money/ledger/usage/audit/outbox rollback, terminal và ledger không bị sửa, Ledger giữ JOIN/MANDATORY. Probe chỉ trong test, không đổi mã nghiệp vụ. Chờ review tích hợp; không thay gate restart thật VP-09 hoặc release VP-25. [Phiếu VP-08](../../../integration-e2e-audit/evidence/VP-08/2026-12-04-184503-e1251f6/run.md).

**VP-09 ngày04/12/2026:** đã kiểm recovery trên hai JVM đóng gói và PostgreSQL16 riêng: SIGKILL sauT1/trướcT2commit/saucommit trướcresponse; startup và polling60s thật, lease120s hết tự nhiên, owner/fence, evidence thiếu/lệch/read-error và exact replay. Browser sau restart giữ Unknown/flag, reload không tự POST và GET terminal không tự bind lại. Không thay application contract/config/ledger/status; chờ review. [Phiếu VP-09](../../../integration-e2e-audit/evidence/VP-09/2026-12-04-191046-3aa2157/run.md). Full release/HTTPS/DR/D5 giữ gate riêng.

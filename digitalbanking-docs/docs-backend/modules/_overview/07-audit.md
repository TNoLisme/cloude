# Module 07: `audit` — Tóm tắt & Công việc Thực thi

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-SUM-07`
> **Phiên bản:** 1.1
> **Ngày cập nhật:** 12/12/2026 (số test component giữ theo report gốc)
> **Module:** `com.simulatedbank.banking.audit`
> **Owner chính:** **Thịnh** (Phối hợp: Đạt — `identity` & `admin`, Vũ & Phương — `transfer` & `ledger`, Thắng — FE)
> **Mốc tập trung:** **Tuần 3 – Tuần 5 (W3–W5)** theo `10 Master timelines.md`
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/03. SRS.md]] (FR-034..038, FR-053), [[digitalbanking-docs/docs-common/04. Database design & analysis.md]] (§4.6), [[digitalbanking-docs/docs-common/06. System architecture.md]] (§6.2, §8.5), [[digitalbanking-docs/docs-common/07. API contracts.md]] (§8.6), [[digitalbanking-docs/docs-common/design/01. audit-traceability.md]] (Toàn bộ §2–§13), [[digitalbanking-docs/docs-common/design/05. Modules contract.md]] (§11.1, §13.4), [[DECISIONS.md]] (`DEC-COM-001/002`, `DEC-TRF-007`)

---

## 1. Mục tiêu và Phạm vi Trách nhiệm

Module `audit` cung cấp hệ thống bằng chứng kiểm toán nghiệp vụ bất biến (**Append-only, Tamper-Evident Audit Trail**) cho toàn bộ các giao dịch tiền tệ và hành động nhạy cảm. Module quản lý việc nối chuỗi băm mật mã liên tiếp (`SHA-256` hash chain trên dữ liệu chuẩn hóa RFC 8785 JCS), đảm bảo truy vết đầu-cuối qua `correlation_id`, cung cấp API tra cứu/xuất bằng chứng kiểm toán cho nhân viên vận hành và kiểm toán viên (`OPERATIONS`, `ADMIN`, `AUDITOR`), và thực thi chính sách lưu trữ (`Retention Policy`) cùng giữ pháp lý (`Legal Hold`).

---

## 2. Dữ liệu Sở hữu Độc quyền (`Write-Owner` trong Schema `banking`)

Module `audit` sở hữu độc quyền 4 bảng (`04. Database design & analysis.md` §4.6, `design/01` §6.5, migration `V10` (retention/hold/checkpoint tại V30) theo `DEC-COM-001`):

| Bảng | Mục đích & Ràng buộc Trọng tâm | Quy tắc Bảo toàn Bằng chứng |
|---|---|---|
| **`banking.audit_log`** | Lưu nhật ký kiểm toán với `audit_id BIGINT IDENTITY PK`, `occurred_at`, `actor_type`, `actor_user_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `before_state JSONB`, `after_state JSONB`, `amount`, `currency`, `correlation_id`, `request_id`, `outcome`, **`client_info_masked JSONB`**, **`canonical_payload JSONB NULL` (V17 bridge, writer mới luôn có payload)**, `prev_hash CHAR(64) NULL` (writer mới luôn cung cấp), `record_hash CHAR(64) NOT NULL`, `hash_version SMALLINT NOT NULL` | **Append-only tuyệt đối (`I-AUD-02`, `DEC-COM-002`):** Tài khoản DB `banking_app` chỉ có quyền `SELECT, INSERT` (thu hồi `UPDATE, DELETE, TRUNCATE`), kết hợp trigger mức câu lệnh chặn mọi thao tác sửa/xóa. Cột `canonical_payload` lưu biểu diễn chuẩn phục vụ `AuditChainVerifier` tái chuẩn hóa qua `JcsCanonicalizer` và đối chiếu khớp với từng cột hiển thị. |
| **`banking.legal_hold`** | UUID hold_ref, scope_type/scope_id, reason_code, status ACTIVE/RELEASED, version, placed/last approval IDs, actors/times | OTP maker/checker; any ACTIVE hold chặn toàn archive batch; source purge disabled. |
| **`banking.retention_policy`** | PK data_class AUDIT_LOG/TRANSFER/LEDGER_ENTRY, minimum_years>=5, archive_after_years>=4 nullable, purge_enabled=false | Immutable V30; AUDIT_LOG copy sau4 năm, không DELETE source. |
| **`banking.audit_archive_checkpoint`** | archive_id UUID, after/through_audit_id, through_record_hash, row_count<=1000, file_hash, manifest_json, created_at | Archive witness append-only; không phải checkpoint PURGE/ANCHOR hoặc external daily anchoring job. |

---

## 3. Hợp đồng REST API Phụ trách (`07. API contracts.md` §8.6)

| Mã API | Method & Path | Quyền truy cập | Hành vi cốt lõi |
|---|---|---|---|
| `API-AUD-01` | `GET /api/v1/audit` | `OPERATIONS`, `ADMIN`, `AUDITOR` (`AUDIT_READ`) | Tra cứu nhật ký kiểm toán đa tiêu chí (`correlationId`, `reference`, `actorUserId`, `actorType`, `action`, `entityType`, `entityId`, `outcome`, `from`–`to`, `sort=occurredAt,desc\|asc`). Thao tác đọc không sinh thêm bản ghi audit mới (`DD-AUD-11`). |
| `API-AUD-02` | `GET /api/v1/audit/{auditId}` | `OPERATIONS`, `ADMIN`, `AUDITOR` (`AUDIT_READ`) | Xem chi tiết một bản ghi kiểm toán kèm `beforeState`, `afterState`, `clientInfo`, `prevHash`, `recordHash` (qua bộ lọc an toàn `AuditDetailProjection`). |
| `API-AUD-03` | `GET /api/v1/audit/export` | Chỉ **`AUDITOR`** (`AUDIT_EXPORT`) | Xuất bằng chứng kiểm toán ra `CSV` hoặc `JSONL` (tối đa `10.000` dòng; vượt ngưỡng trả `413 EXPORT_TOO_LARGE`). **Bắt buộc ghi và commit thành công sự kiện `AUDIT_EXPORTED` (`C2`) trước khi truyền dữ liệu file về client.** |

---

## 4. Hợp đồng Giao tiếp Nội bộ (`Internal Ports` — `design/01` §4.3, `design/05` §11.1)

Module `audit` cung cấp các giao diện ghi và truy vấn bằng chứng kiểm toán:

1. **`recordInTransaction(AuditEvent event)` (`Propagation.MANDATORY`):**
   - Dùng cho nhóm **`C1` (Financial Atomic: `TRANSFER_CREATED`, `TRANSFER_COMPLETED`, `TRANSFER_FAILED`, `TRANSFER_RECONCILED`)** và nhóm **`C2` (Sensitive State Atomic: `AUTH_LOGIN_SUCCESS`, `AUTH_CHALLENGE_CREATED`, `AUTH_STEP_UP_VERIFIED`, `LIMIT_CHANGE_*`, `ROLE_CHANGE_*`, `FRAUD_FLAG_CREATED`, `FRAUD_FLAG_REVIEWED`, `LEGAL_HOLD_*`, `AUDIT_EXPORTED`)**.
   - **Nguyên tắc Fail-closed (`AC-034`, `DEC-TRF-007`):** Nếu ghi audit thất bại, đánh dấu rollback và ném ngoại lệ để rollback toàn bộ giao dịch nghiệp vụ hiện tại.
   - **Nguyên tắc giữ khóa ngắn nhất:** Luôn được gọi ở thao tác DB cuối cùng ngay trước khi transaction commit (`SELECT pg_advisory_xact_lock(4707744067222718542)`).
2. **`recordStandalone(AuditEvent event)` (`Propagation.REQUIRES_NEW`):**
   - Dùng cho nhóm **`C3` (Security Best-effort: `AUTH_LOGIN_FAILED`, `AUTH_ACCOUNT_LOCKED`, `AUTH_SESSION_LOGOUT`, `AUTH_CHALLENGE_LOCKED`, `AUTH_STEP_UP_FAILED`, `SECURITY_ACCESS_DENIED`, `SECURITY_IDEMPOTENCY_CONFLICT`)**.
   - Chạy trong transaction riêng để lưu lại bằng chứng kể cả khi request nghiệp vụ bị từ chối (`401`/`403`/`409`/`423`); nếu lỗi ghi DB thì kích hoạt `SecurityAuditFallbackLog` + metric cảnh báo mà không làm đổi phản hồi từ chối.

---

## 5. Danh sách Công việc & Trạng thái Triển khai

1. [x] Hiện thực domain & validator kiểm toán (`AuditActionCatalog`, `AuditEvent`, `AuditEventValidator`, `AuditSnapshotValues`, `AuditCanonicalJson` ủy quyền RFC 8785 cho `common.crypto.JcsCanonicalizer`, `AuditHashing` dùng `HmacService.sha256Hex`) (`BE-AUD-01`).
2. [x] Hiện thực `AuditRecorder` (`MANDATORY`), outbound port `AuditRecordWriterPort`, `AuditJdbcWriter` (`READ COMMITTED` guard + `pg_advisory_xact_lock(4707744067222718542)`) và migration schema/triggers/permissions cùng 14 PostgreSQL concurrency/rollback integration tests (`BE-AUD-01`).
3. [x] Hiện thực `AuditSearchQuery`, `AuditQueryPort`, `AuditQueryJdbcStore`, `AuditQuerySql`, `AuditDetailProjection` (bảo vệ read-time allowlist 14 entity types) và `AuditQueryService` (`BE-AUD-02`).
4. [x] Hiện thực `AuditChainVerifier` và `AuditChainJdbcVerifier` (quét theo lô keyset `1.000` bản ghi, tái chuẩn hóa JCS và đối chiếu khớp toàn bộ cột DB với `canonical_payload`) — tổng cộng **171 tests PASS** trên PostgreSQL 16 Testcontainers (`BE-AUD-01/02`).
5. [x] Canonical V10/V17/V30, AuditModuleApi C1/C2/C3, AuditController/export và retention/legal-hold/archive đã có. Archive storage/job opt-in; purge disabled, không coi copy là xóa source.

**Tài liệu chi tiết module `audit`:**
- [Chỉ mục Module Audit](../audit/README.md)
- [BE-AUD-01 — Audit Writer](../audit/tasks/BE-AUD-01-audit-writer.md) ([Báo cáo kiểm chứng](../audit/tasks/evidence/BE-AUD-01-verification-report.md))
- [BE-AUD-02 — Query, Export & Verifier](../audit/tasks/BE-AUD-02-query-export-verification.md) ([Báo cáo kiểm chứng](../audit/tasks/evidence/BE-AUD-02-verification-report.md))
- [BE-AUD-03 — Retention & Legal Hold](../audit/tasks/BE-AUD-03-retention-legal-hold.md) ([Báo cáo kiểm chứng](../audit/tasks/BE-AUD-03-historical-test-plan.md))

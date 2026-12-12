# Tiến độ Dự án (`PROGRESS.md`)

> **Dự án:** Digital Banking MVP — Single-Bank, Core Simulated
> **Ngày cập nhật:** 12/12/2026 (source main `9c52b055`)
> **Giai đoạn hiện tại:** Các module đã được ghép trên main; rà soát tài liệu theo code đã chốt. Trạng thái test/release/cloud chỉ theo evidence tương ứng, không coi tài liệu đã cập nhật là nghiệm thu.

---

## 1. Tổng quan Trạng thái Dự án

- **Tài liệu kỹ thuật (`digitalbanking-docs/`):**
  - `docs-common/01–11`: **Hoàn thành (v1.0)** — Đã chuẩn hoá toàn bộ yêu cầu nghiệp vụ (`BRD`), đặc tả hệ thống (`SRS`), thiết kế cơ sở dữ liệu (`Database Design`), ngăn xếp công nghệ (`Technical Stack`), kiến trúc hệ thống (`System Architecture`), hợp đồng API (`API Contracts`), hạ tầng triển khai (`Deployment Infrastructure`), kế hoạch kiểm thử (`Test Plan`), lộ trình (`Master Timelines`) và phân công nhân sự (`Resource Plan`).
  - `docs-common/design/01–05`: **Hoàn thành (v1.0)** — Đã đồng bộ hoàn toàn thiết kế chuyên sâu về Audit (`01`), Consistency & Concurrency (`02`), Fraud Detection Rules (`03`), Security (`04`) và Hợp đồng giao tiếp nội bộ giữa 11 module (`05. Modules contract`).
  - `openapi/digital-banking-v1.yaml`: **Contract v1.9.0, 53 operations/48 ErrorCode** — Đã đồng bộ ngữ nghĩa HTTP status codes (`201`/`422` cho idempotency replay), headers và schemas với `07. API contracts.md`.
  - `docs-backend/`: **Hoàn thành (v1.0)** — Đã chuẩn hoá chuẩn kiến trúc (`00. architecture & conventions.md`), cấu hình vận hành (`deployment/`), tổng quan 11 module (`modules/_overview/`) và tài liệu chi tiết từng module (`modules/<module>/`).
  - `docs-frontend/`: **Hoàn thành (v1.2)** — Đã chốt baseline thiết kế màn hình và đặc tả tính năng Frontend.

---

## 2. Trạng thái Hiện thực 11 Module Backend (`digitalbanking-backend/`)

| # | Module | Owner | Trạng thái Hiện thực | Chi tiết Thành phần Đã Hoàn thành & Công việc Cần Ghép Tích hợp |
|---:|---|---|---|---|
| 01 | `identity` | Đạt | **Đã ghép runtime** | Opaque session/CSRF + password/OTP, WebAuthn enrollment/list/revoke, StepUp/role providers đã ghép Customer/Audit/Notification; legacy passcode fail-closed. |
| 02 | `customer` | Đạt | **Đã ghép runtime** | Self/staff masked read, CustomerQuery/DeliveryContact/RecipientNameQuery, activation cùng default Limit; CCCD optional self-service AES-GCM/C2. |
| 03 | `account` | Đạt | **Đã ghép runtime** | Read/ownership/crypto, lock ASC/debit/credit, movement evidence và account-status maker/checker V33 đã ghép tiền; public opening/provisioning ngoài scope. |
| 04 | `transfer` | Vũ | **Đã ghép runtime** | T0/T1/T2 đã ghép provider thật qua TransferCompositionConfiguration; HTTP retry không chạy settlement lần hai, recovery evidence/fence opt-in. |
| 05 | `ledger` | Phương | **Đã ghép runtime** | LedgerPosting.postDoubleEntry/findEvidence đã ghép T2, MANDATORY, balanced pair/read-back; canonical V14 và append-only. |
| 06 | `limit` | Vũ | **Đã ghép runtime** | Config/usage/reservation/effect, TransferLimits guard/settle, default5M/20M activation/backfill; proposal/approve cần cấu hình LimitPolicy hợp lệ. |
| 07 | `audit` | Thịnh | **Đã ghép runtime** | AuditModuleApi C1/C2/C3, hash chain/query/CSV/JSONL; legal hold và archive copy, purge false, storage/job cần bật riêng. |
| 08 | `fraud` | Thịnh | **Đã ghép runtime** | Rule/flag/review T2 đã ghép; advisory v4/provider-led fallback, recipient activity, trace/config V34–V40; không quyết định tiền. |
| 09 | `notification` | Thịnh | **Đã ghép runtime** | OTP gateway ACK và transfer outbox/worker/lease/fence đã có; SMS/worker opt-in, contact/gateway theo môi trường. |
| 10 | `admin` | Đạt & Thịnh | **Đã ghép runtime** | Role/limit/account-status/retention-hold maker/checker, OTP/idempotency/version, reads và detector vận hành đã có; không tự approve. |
| 11 | `common` | Phương | **Đã ghép runtime** | 39 Java files/5 packages, error48codes, crypto/context/headers/logging/metrics; IdentitySessionAuthenticator thật đã ghép. |

---

## 3. Danh mục Cần Xử lý Khi Ghép Tích hợp (`Pre-Merge Integration Checklist`)

1. **Đồng bộ đánh số Flyway Migration (`DEC-COM-001`):**
   - Đã có canonical V1–V40, không trùng version. Transfer V13, Ledger V14, Limit evidence V20, advisory V34–V40. SQL candidate/legacy còn trong repo để truy vết, không nằm trong Flyway locations hiện hành.
   - Giữ migrations đã phát hành; fresh/upgrade/checksum kiểm bằng CanonicalMigrationAssertions, không đổi số/checksum cũ để sửa dữ liệu QA.
2. **Bổ sung quyền `CUSTOMER_READ` và `FRAUD_READ` cho `AUDITOR` trong seed `V2` (`DEC-ID-001`):**
   - Quyền cuối chuỗi đã bổ sung: Fraud read qua V25 và masked customer exact-ID qua V31. Không sửa V2 đã phát hành; role/permission phải đọc cuối chuỗi cùng runtime gates.
3. **Chuẩn hoá package DTO của `notification.api` (`DEC-NOT-001`):**
   - `notification.api.NotificationOutboxPort` và provider-owned DTO đã có, `TransferSettlementIntegrationConfiguration` enqueue SMS qua API; không còn việc di chuyển DTO/chờ provider như snapshot trước tích hợp.
4. **Hoàn thiện các module `customer`, `account`, `limit`, `admin` và nối dây (`wiring`) các port:**
   - Các provider đã ghép; kiểm lại wiring/config và release evidence khi đổi source/môi trường, không tạo provider trùng.
   - D1–D5, browser/cloud/load vẫn cần đúng revision và môi trường; không dùng test mock/component hoặc báo cáo cũ để ghi đạt bản chốt.

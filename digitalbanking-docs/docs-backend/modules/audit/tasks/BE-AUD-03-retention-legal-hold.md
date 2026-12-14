# BE-AUD-03 — Đặc tả Lưu trữ (`Retention`), Giữ Pháp lý (`Legal Hold`) và Archival

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-AUDIT-03` (`Task: BE-AUD-03`)
> **Phiên bản:** 1.1
> **Ngày cập nhật:** 12/12/2026
> **Trạng thái:** FINAL 05/12/2026 đã triển khai hold maker–checker và archive copy; purge tắt theo DEC-FINAL-004, kiểm chứng tại FINAL-FIX
> **Owner:** Thịnh · **Reviewer:** Đạt (`admin`, `identity`), Phương (`common`, `ledger`), Vũ (`transfer`)
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/design/01. audit-traceability.md]] (§10), [[digitalbanking-docs/docs-common/04. Database design & analysis.md]] (§4.6), [[digitalbanking-docs/docs-common/07. API contracts.md]], [[digitalbanking-docs/docs-backend/modules/common/CURRENT-STATE.md]], [[DECISIONS.md]] (`DEC-COM-001`)

---

**Tình huống nghiệp vụ.** Khi cần bảo toàn chứng cứ để điều tra, yêu cầu legal hold đang hiệu lực sẽ dừng toàn bộ đợt sao lưu archive. Sau khi hết điều kiện chặn, việc archive có thể tiếp tục theo chính sách. Bản ghi gốc vẫn được giữ để người có quyền đối chiếu với bản sao.


## 1. Mục tiêu và phạm vi

Đặc tả chính sách thời hạn lưu trữ (`banking.retention_policy`), lệnh giữ pháp lý (`banking.legal_hold`) và sao lưu kiểm toán cùng mốc `banking.audit_archive_checkpoint` theo quyết định FINAL. MVP không cung cấp chức năng xóa dữ liệu nguồn (`purge`).
- **Giữ dữ liệu:** thời hạn tối thiểu 5 năm theo lịch; audit đủ 4 năm có thể được sao chép archive khi storage được cấu hình.
- **Legal hold:** bất kỳ lệnh giữ `ACTIVE` đều chặn toàn bộ archive; scope là thông tin truy vết, không phải bộ lọc đã phân giải tự động.

---

Phạm vi yêu cầu của task là BR-041; FR-053; DEC-FINAL-004. Thiết kế toàn module nằm ở [design.md](../design.md), thứ tự phụ thuộc và tiêu chí theo dõi tại [kế hoạch task](README.md).

## 2. Nguồn và phụ thuộc

Nguồn cần đối chiếu gồm SRS, Database, API contracts, thiết kế liên quan trong docs-common và OpenAPI. Các mã quyết định cụ thể được giữ trong nguồn tham chiếu đầu tài liệu và phần đặc tả của task. Khi nguồn mâu thuẫn, ghi lại mục bị ảnh hưởng để owner phân xử trước khi thay đổi hành vi.

| Phụ thuộc | Hợp đồng và trách nhiệm |
|---|---|
| Module phối hợp | Admin/Identity điều phối maker–checker và OTP của hold; Audit sở hữu hold/policy/checkpoint; storage cấu hình tường minh. |
| Common | Dùng context, lỗi an toàn, cấu hình và các primitive đã có. |
| QA và owner liên quan | Đối chiếu cùng vector với provider thật và lưu revision/môi trường của từng lượt. |

## 3. Đầu việc và tiêu chí nghiệm thu

Các mã dưới đây là mã truy vết tài liệu bổ sung ngày 13/12/2026. Chúng nhóm lại yêu cầu đã có để đối chiếu; kết quả lịch sử vẫn gắn với tên test trong báo cáo gốc.

| ID | Công việc | Đầu ra và điều kiện nghiệm thu |
|---|---|---|
| AUD-03.1 | Lưu giữ theo chính sách | Giữ nguồn tối thiểu 5 năm theo lịch, archive copy sau 4 năm. MVP giữ nguyên nguồn và không cung cấp purge runtime. |
| AUD-03.2 | Hold và archive | Bất kỳ hold ACTIVE nào chặn toàn batch. Kiểm chuỗi, sao chép mã hóa, kiểm artifact, kiểm lại hold trước ghi checkpoint. |
| AUD-03.3 | Checkpoint và phục hồi lỗi | Checkpoint và RETENTION_ARCHIVED C2 cùng transaction. Lỗi Audit hoàn tác checkpoint; file tồn tại riêng chưa chứng minh archive đã commit. |

<a id="2-phân-định-quyền-sở-hữu-và-tái-sử-dụng-common"></a>

## 4. Phân định Quyền Sở hữu và Tái sử dụng `common`

- Module `audit` sở hữu các bảng `audit_log`, `audit_archive_checkpoint`, `legal_hold` và `retention_policy`; V30 bổ sung retention/hold/archive.
- Module `admin` điều phối phê duyệt maker–checker và OTP khi đặt hoặc giải phóng legal hold; sự kiện được ghi C2 cùng transaction.
- Archive chạy qua API hoặc job opt-in khi storage được cấu hình; `app.jobs.retention-cleanup-cron` không chứng minh có scheduler dọn dữ liệu.

---

<a id="3-quy-trình-archive-hiện-hành"></a>

## 5. Quy trình Archive hiện hành

1. Kiểm tra storage đã cấu hình và không có legal hold `ACTIVE`; nếu có hold thì dừng với `409 LEGAL_HOLD_ACTIVE`.
2. Kiểm định chuỗi nguồn, chọn đoạn tiền tố liên tục của `audit_log` đủ 4 năm theo lịch, trong giới hạn mỗi lượt.
3. Tạo bản sao mã hóa và manifest có HMAC; đọc lại và kiểm định artifact.
4. Trong transaction cuối, kiểm tra lại hold và artifact, ghi `audit_archive_checkpoint` cùng `RETENTION_ARCHIVED` (`C2`). Lỗi audit làm rollback checkpoint.
5. Giữ nguyên toàn bộ `audit_log` nguồn. File còn lại khi transaction cuối thất bại không chứng minh archive đã commit.

Chi tiết: [thiết kế Audit §10](../../../../docs-common/design/01.%20audit-traceability.md) và [quyết định FINAL](../../../../docs-common/design/FINAL-2026-12-05.md).

---

<a id="cập-nhật-final--05122026"></a>

## 6. Cập nhật FINAL — 05/12/2026

FINAL runtime triển khai Admin RETENTION_HOLD maker–checker/OTP và Audit-owned holds/archive witnesses. Giữ nguyên dữ liệu nguồn; archive copy sau 4 năm theo lịch, thời hạn tối thiểu 5 năm; không cung cấp purge ở MVP. Mọi ACTIVE hold chặn toàn bộ archive theo DEC-FINAL-004.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].

## 7. Kế hoạch kiểm thử và bằng chứng

| Đầu việc | Tình huống cần đối chiếu | Oracle |
|---|---|---|
| AUD-03.1 | Lưu giữ theo chính sách ở luồng thành công, biên và khi lỗi | Giữ nguồn tối thiểu 5 năm theo lịch, archive copy sau 4 năm. MVP giữ nguyên nguồn và không cung cấp purge runtime. |
| AUD-03.2 | Hold và archive ở luồng thành công, biên và khi lỗi | Bất kỳ hold ACTIVE nào chặn toàn batch. Kiểm chuỗi, sao chép mã hóa, kiểm artifact, kiểm lại hold trước ghi checkpoint. |
| AUD-03.3 | Checkpoint và phục hồi lỗi ở luồng thành công, biên và khi lỗi | Checkpoint và RETENTION_ARCHIVED C2 cùng transaction. Lỗi Audit hoàn tác checkpoint; file tồn tại riêng chưa chứng minh archive đã commit. |

Báo cáo và artifact được dẫn tại [bằng chứng của task](../../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md). Test độc lập kiểm contract/mapping và hành vi thành phần. Kiểm transaction, khóa và dữ liệu liên module phải đối chiếu PostgreSQL cùng provider thật. Mỗi lượt ghi lệnh thực tế, revision, môi trường, expected, actual, artifact và giới hạn.

## 8. Phối hợp và điều kiện đóng

Đối chiếu từng tiêu chí mục 3 với báo cáo và artifact được dẫn ở phần kiểm thử và phạm vi provider/môi trường được ghi trong report. Mốc kiểm riêng thành phần, tích hợp và xác nhận người phụ trách được theo dõi riêng trong [kế hoạch](README.md). Trạng thái của một lần kiểm lịch sử được giữ theo phiên bản của lần đó.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.3` | 11–12/11/2026 | Khởi tạo thiết kế an toàn cho `retention_policy`, `legal_hold` và `audit_chain_checkpoint`. |
| `v1.0` | 18/11/2026 | Chuẩn hóa văn phong tiếng Việt và đồng bộ chuỗi migration `DEC-COM-001`. |
| `v1.1` | 12/12/2026 | Sửa quy trình chính theo quyết định FINAL đã có: copy-only, V30, checkpoint archive và hold chặn toàn bộ. Không thêm quyết định hay kết quả kiểm thử mới. |

| Ngày | Thay đổi cấu trúc |
|---|---|
| 13/12/2026 | Chuẩn hóa mục tiêu, nguồn/phụ thuộc, đầu việc/AC, đặc tả, kiểm chứng và điều kiện đóng theo cấu trúc task Transfer. Giữ nội dung và kết quả lịch sử. |

# BE-AUD-03 — Kế hoạch kiểm ban đầu về lưu giữ và bảo toàn chứng cứ

> **Dự án:** Digital Banking MVP · **Owner:** Thịnh
> **Mã tài liệu:** `BE-MOD-AUDIT-03-REPORT`
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Hồ sơ kế hoạch lịch sử ngày 18/11/2026, không phải hiện trạng triển khai. Runtime copy-only/hold V30 và bằng chứng sau đó xem [FINAL](../../../../docs-common/design/FINAL-2026-12-05.md) và [FINAL-FIX](../../../../integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md). Không đổi các dòng Planned dưới đây thành PASS.
> **Đặc tả công việc:** [BE-AUD-03-retention-legal-hold.md](BE-AUD-03-retention-legal-hold.md)

---

## 1. Ma trận Kiểm chứng Dự kiến tại mốc lịch sử

Các ca phân giải scope/purge/checkpoint sau cắt chuỗi dưới đây thuộc thiết kế cũ, không phải tiêu chí runtime copy-only đã chọn tại FINAL. Đặc tả hiện hành giữ nguồn và chặn toàn bộ archive khi có hold ACTIVE.

| Hạng mục kiểm tra | Thủ tục kiểm thử | Kết quả mong đợi | Trạng thái |
|---|---|---|---|
| Phân giải phạm vi `legal_hold` | Unit test với dữ liệu giả lập cho `CUSTOMER`, `ACCOUNT`, `TRANSFER`, `AUDIT_LOG` | Phát hiện chính xác mọi bản ghi nằm trong phạm vi đang có `legal_hold = ACTIVE` | **Planned** |
| Cổng an toàn chặn `RETENTION_PURGED` mặc định | `AuditEventValidatorTest` (đã có trong `BE-AUD-01`) | Hành động `RETENTION_PURGED` bị từ chối fail-closed khi quy trình purge chưa được kích hoạt | **Verified (Fail-closed Guard)** |
| Lỗi tạo bản lưu trữ / checkpoint | Testcontainers PostgreSQL + tiêm lỗi | Không xóa bất kỳ dòng nào nếu tệp lưu trữ hoặc `audit_chain_checkpoint` bị thiếu/hỏng | **Planned** |
| Đua đồng thời giữa đặt `legal_hold` và tiến trình `purge` | Hai giao dịch PostgreSQL độc lập + barrier | Lệnh `legal_hold` đang `ACTIVE` luôn chặn hoàn toàn thao tác xóa | **Planned** |
| Kiểm định chuỗi băm sau khi cắt tiền tố (`Checkpoint Continuity`) | Testcontainers PostgreSQL | `AuditChainVerifier` xác minh thành công phần chuỗi còn lại bắt đầu từ `through_record_hash` của checkpoint | **Planned** |

---

## 2. Ghi chú Vận hành

Trong phạm vi MVP hiện tại, bảng `banking.audit_log` giữ nguyên toàn bộ lịch sử (không chạy job xóa vật lý) và được bảo vệ bởi quyền `SELECT, INSERT` của `banking_app` cùng trigger chặn `UPDATE/DELETE/TRUNCATE` (`DEC-COM-002`).

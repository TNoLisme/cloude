# Ma trận truy vết yêu cầu

Danh mục lấy từ [BRD §4–6](<../docs-common/02. BRD.md>) và [SRS §2–5, §10–11](<../docs-common/03. SRS.md>). Các dòng dưới đây ánh xạ yêu cầu đến task sẽ kiểm, với bằng chứng bổ sung theo [Test plan chung](<../docs-common/09. Test plan.md>) và [ma trận FET](../docs-frontend/standards/05-testing-and-acceptance.md). Coverage ở đây là **đã có task dự kiến**. Trạng thái thực tế phải truy đến ca và phiếu của đúng revision trong báo cáo review.

## 1. Nghiệp vụ và chức năng

| Quy trình BRD §5 | Nhóm task |
|---|---|
| BP-001 · Xác thực và phiên | [Đăng nhập](groups/01-auth-session.md), [giao OTP](groups/08-notifications.md) |
| BP-002 · Chuyển tiền nội bộ | [Chuyển tiền](groups/03-transfers-recovery.md) |
| BP-003 · Lỗi và khôi phục | [Chuyển tiền](groups/03-transfers-recovery.md#e2e-trf-04), [kiểm chứng BE](groups/03-transfers-recovery.md#e2e-trf-05) |
| BP-004 · Lịch sử và tra soát | [Khách hàng](groups/02-customer-accounts-history.md), [vận hành](groups/04-staff-reads.md), [audit](groups/07-audit-data.md) |
| BP-005 · Hạn mức | [Xem hạn mức](groups/02-customer-accounts-history.md#e2e-cust-03), [thay đổi hạn mức](groups/05-maker-checker.md#e2e-adm-01) |
| BP-006 · Gian lận | [Cờ và quyết định xử lý](groups/06-fraud.md) |
| BP-007 · Quản trị vai trò | [Đổi vai trò và quyền](groups/05-maker-checker.md#e2e-adm-02) |

| Nghiệp vụ | BR từ BRD | FR từ SRS | UC, AC và bằng chứng chính | Task |
|---|---|---|---|---|
| Password, MFA, lockout, thiết bị tin cậy và phiên | BR-001–BR-005 | FR-001–FR-007 | UC-001–UC-003, AC-001–AC-004, AC-019, AC-024. FET-01/02/13 | E2E-AUTH-01, E2E-AUTH-02, E2E-AUTH-03, E2E-NOT-01 |
| Hồ sơ, số dư và quyền sở hữu tài khoản | BR-006–BR-007 | FR-008–FR-011 | UC-004, AC-005, AC-023–AC-024. FET-03/13 | E2E-CUST-01, E2E-OPS-01 |
| Chuyển cùng chủ/khác chủ, validation và hạn mức | BR-008–BR-012 | FR-012–FR-016 | UC-005–UC-006, AC-006–AC-009. FET-04 | E2E-TRF-01, E2E-TRF-02, E2E-TRF-05 |
| Chống trùng, vòng đời giao dịch, rollback và đối soát | BR-013–BR-015 | FR-017–FR-023 | UC-005–UC-008, UC-014, AC-007–AC-008, AC-010–AC-014, AC-034. FET-06/07, D1–D3 | E2E-TRF-02, E2E-TRF-04, E2E-TRF-05 |
| Biên nhận và mô tả | BR-016–BR-017 | FR-024–FR-025 | UC-005–UC-006, UC-008, AC-007–AC-008, AC-014. FET-04/08 | E2E-TRF-02, E2E-CUST-02 |
| Xác thực tăng cường | BR-002, BR-039 | FR-026 | UC-015, AC-003, AC-033. FET-05 | E2E-TRF-03, E2E-NOT-01, E2E-ADM-01, E2E-ADM-02 |
| Lịch sử, lọc, chi tiết và chỉ đọc | BR-018–BR-021 | FR-027–FR-030 | UC-009, AC-015–AC-016. FET-08 | E2E-CUST-02, E2E-OPS-01 |
| Xem và cấu hình hạn mức | BR-022–BR-023, BR-039 | FR-031–FR-033 | UC-009, UC-011, AC-017, AC-028. FET-09 | E2E-CUST-03, E2E-OPS-02, E2E-ADM-01 |
| Ghi, tra cứu, bảo toàn audit và correlation | BR-024–BR-028 | FR-034–FR-038 | UC-012, AC-018–AC-022, AC-034. FET-11, D3–D4 | E2E-AUD-01, E2E-AUD-02, E2E-AUD-03, E2E-TRF-05 |
| Bảo mật, masking và quyền trên tài nguyên | BR-004, BR-007, BR-029–BR-032 | FR-039–FR-040 | AC-023–AC-024, AC-030. FET-13, D4 | E2E-AUTH-02, E2E-CUST-01, E2E-OPS-01, E2E-OPS-02, E2E-AUD-03, E2E-REL-01 |
| Gửi OTP, thông báo kết quả và masking | BR-033–BR-034 | FR-041–FR-043 | UC-003, UC-008, UC-015, AC-003, AC-023, AC-025, AC-033 | E2E-NOT-01, E2E-AUTH-01, E2E-TRF-03 |
| Gắn cờ, rà soát fraud | BR-035–BR-038 | FR-044–FR-048 | UC-010, AC-026–AC-027. FET-10 | E2E-FRD-01, E2E-FRD-02 |
| Tra cứu vận hành, quản lý vai trò/quyền và kiểm soát kép | BR-038–BR-039 | FR-049–FR-051 | UC-004, UC-010–UC-013, AC-019, AC-027–AC-028. FET-09/10/12/13 | E2E-OPS-01, E2E-OPS-02, E2E-ADM-01, E2E-ADM-02 |
| Phân loại dữ liệu, lưu giữ và legal hold | BR-040–BR-041 | FR-052–FR-053 | UC-012, AC-029. Report dữ liệu và job | E2E-AUD-03 |
| Bằng chứng bắt buộc và kiểm thử tải | BR-042 | Theo NFR và demo | AC-031–AC-032, D1–D5, FET-14/15 | E2E-TRF-05, E2E-AUD-03, E2E-REL-01, E2E-REL-02, E2E-REL-03 |

## 2. Yêu cầu phi chức năng

| NFR từ SRS §3 | Phương thức | Task |
|---|---|---|
| NFR-001–NFR-004, NFR-024 | Tải mục tiêu/hỗn hợp, đo riêng độ trễ transfer, truy vấn và xác thực. Đối soát bất biến | E2E-REL-02 |
| NFR-005, NFR-007 | Health/monitoring, đánh giá backup/DR và số liệu RTO/RPO theo môi trường | E2E-ENV-01, E2E-REL-01 |
| NFR-006, NFR-008–NFR-012 | Restart/recovery, failure isolation, consistency, TTL và trạng thái | E2E-TRF-04, E2E-TRF-05, E2E-FRD-01, E2E-NOT-01 |
| NFR-013–NFR-020 | Checklist Security, hồ sơ cấu hình, RBAC, OTP, CSRF và kiểm chứng dữ liệu đã lọc | E2E-AUTH-01, E2E-AUTH-02, E2E-CUST-01, E2E-OPS-01, E2E-AUD-03, E2E-REL-01 |
| NFR-021–NFR-023 | Audit bất biến, lưu giữ, legal hold và bao phủ sự kiện | E2E-AUD-01, E2E-AUD-02, E2E-AUD-03 |
| NFR-025–NFR-027 | Health, log/metrics, OpenAPI, versioning và CI/test report | E2E-ENV-01, E2E-REL-01, E2E-REL-02 |
| NFR-028–NFR-029 | UI tiếng Việt, lỗi, tiền tệ, thời gian và thử nghiệm trình duyệt | E2E-CUST-01, E2E-CUST-02, E2E-TRF-02, E2E-REL-01 |
| NFR-030–NFR-032 | Phân loại, quyền, retention và dữ liệu tổng hợp | E2E-ENV-01, E2E-AUD-03 |

## 3. Kiểm phần thiếu giữa đặc tả, thiết kế và bản chạy

- Trong mỗi task, bẻ dải ID thành các dòng riêng khi tiêu chí có nhiều vế. Ghi mức Must/Should từ từng BR/FR/NFR và vào AC có liên quan. `AC-014` có cả tra cứu kết quả và biên nhận. `AC-017` có cả xem hạn mức và thay đổi/phê duyệt. `AC-026` có cả phát sinh và rà soát cờ. Một vế đạt không quyết định vế còn lại.
- Khi rà đủ chức năng, so entry point/UI, API, quy tắc thiết kế và dữ liệu quan sát được. Nếu yêu cầu đã rõ nhưng sản phẩm thiếu một lớp, ghi thiếu lớp đó với BR/FR, màn/operation và ảnh hoặc bằng chứng source. Khi contract hoặc quyền chưa chốt, ghi câu hỏi và ca bị chặn. Giữ yêu cầu đã có trong ma trận cho tới khi có quyết định có thẩm quyền.
- Giữ mức ưu tiên của từng ID. Ví dụ BR-023 và BR-037 là Should, nhưng bảng FR trong SRS §2 ghi FR-033 và FR-048 là Must. Nếu bảng tổng hợp SRS §11.2 gây cách hiểu khác, ghi nguồn và gửi BA xác nhận. Giữ hai FR trong phạm vi audit.
- Dùng SRS §11.1 để lần lại từng BR đến các FR/NFR/UC/AC hoặc trường hợp chỉ có tiêu chí hệ thống. Đối chiếu cả GAP sau baseline để phát hiện những yêu cầu triển khai hoặc quyết định chưa được phản ánh trong danh mục nguồn.

## Kết quả hồi quy VP-25 · 05/12/2026

Ma trận phía trên là ánh xạ kế hoạch. [Report VP25](evidence/VP-25/2026-12-05-003539-07112ff/run.md) ghi kết quả thực tại ứng dụng07112ff, test fixture10471b9:53FR,34AC tách47 lát,32NFR,15FET,8SEC-CHK,10 bất biến tiền,D1–D5 và26vector đỏ/chặn gốc. Ưu tiên lấy từ SRS; không tự chuyển Must thành Hoãn. Test plan§11.3 đặt AC002 cho session khác SRS§10.1; report giữ SRS AC002 cho trusted-device Must và ghi session ở AC004.

Kết luận sản phẩm NO-GO. R25-01 thiếu POST Admin C3 mức High mở lạiVP18; R25-02 batch lease/attempt của Notification mở lạiVP20. Anonymous entityId format giao BE/Security chốt theo quyết định người dùng. Các phần VP23A–G,CCCD và human sign-off chưa có vẫn mở; một lát Pass không làm toàn AC Pass.

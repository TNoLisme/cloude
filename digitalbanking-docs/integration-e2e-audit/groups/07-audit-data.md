# Nhật ký kiểm toán, xuất dữ liệu và lưu giữ

Nguồn [BRD](<../../docs-common/02. BRD.md>) BP-004, BRL-021–027/033/034, [SRS](<../../docs-common/03. SRS.md>) UC-012, FR-034–040/052/053, AC-018–024/029/030, [thiết kế Audit](<../../docs-common/design/01. audit-traceability.md>), [Security](<../../docs-common/design/04. security.md>), [API contracts](<../../docs-common/07. API contracts.md>) §8.6, [FE-07](../../docs-frontend/features/FE-07-audit.md) và [màn nhật ký](../../docs-frontend/design/screens/STAFF-AUDIT.md).

## E2E-AUD-01

**Từ hành động tới audit và tra soát.** Dùng giao dịch và hành động nhạy cảm QA đã có known reference/correlation hoặc có thể tạo qua nhóm nghiệp vụ. Operation `searchAudit`, `getAuditRecord`.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Mở list, lọc reference/correlation/thời gian theo contract và vào chi tiết. Đối chiếu actor, action, entity, thời điểm, outcome, amount/fields đã che theo loại sự kiện. | Ảnh bộ lọc và chi tiết có dữ liệu, request/status và trường đối chiếu |
| B | Lần cùng giao dịch từ request/transfer, ledger, audit tới notification. Kiểm correlation theo hợp đồng cho cả request có ID và trường hợp server sinh ID. Đối chiếu audit login/lockout, thay đổi hạn mức, vai trò và điều kiện thay đổi trạng thái tài khoản theo phạm vi nguồn. | Bảng sự kiện theo mốc, report/audit records đã lọc và link các task tạo sự kiện |
| C | Kiểm filter rỗng và role/actor bị từ chối, quyền list/detail và denial audit theo contract. | Ảnh empty/lỗi, status và audit event đã lọc |

## E2E-AUD-02

**Tải CSV/JSONL trên trình duyệt.** Dùng Auditor, Admin và bộ lọc QA cho ra mẫu nhỏ có thể đối chiếu, thêm bộ dữ liệu quá giới hạn. Operation `exportAudit`. Đối chiếu [bàn giao M6](../../docs-frontend/management/19-m5-open-items-m6-handoff.md) và DEC-INT-025, GAP-12.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Auditor lọc list, chọn tải từng định dạng và bắt sự kiện download thật. Mở/parse file synthetic, kiểm MIME, tên file, dữ liệu theo filter, mask và SHA-256 khớp sự kiện audit xuất. | Ảnh hộp xuất, mốc tải xong hoặc file mở an toàn, metadata/download report và hash |
| B | Với fixture vượt giới hạn, kiểm `413` hiển thị trên UI và filter giữ nguyên. Dùng ca quota QA cho `429` và `Retry-After` theo hợp đồng. | Ảnh lỗi và trạng thái filter, status/headers đã lọc |
| C | Đăng nhập Admin và xác nhận UI không hiện action, endpoint bị từ chối theo contract. Kiểm đổi phiên/rời màn khi đang tải nếu QA hỗ trợ. | Ảnh màn Admin và kết quả quyền, báo cáo hủy request nếu chạy |

## E2E-AUD-03

**D4, dữ liệu và job nội bộ.** Dùng bộ test Audit/Security có sẵn, dữ liệu synthetic và tài liệu [retention/legal hold](../../docs-backend/modules/audit/tasks/BE-AUD-03-retention-legal-hold.md). Ghi mức chứng minh theo từng ca và dùng test report cho phần hệ thống không có màn hình.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Chạy các phép kiểm audit append-only và hash chain trong QA. Đối chiếu kết quả kiểm tính toàn vẹn, sự kiện bất thường và cơ chế bảo vệ dữ liệu audit. | Báo cáo D4/tamper-evident và hash verification của bộ test |
| B | Kiểm phân loại dữ liệu, masking ở UI/API/log/notification, quyền và retention đối với fixture có tuổi dữ liệu. Kiểm archive và bản ghi legal hold được giữ đúng theo chính sách. | Policy, kết quả runner, report đối chiếu và link E2E-AUD-01/E2E-NOT-01 cho lớp có UI |
| C | Kiểm các mục `SEC-CHK-01–08` theo Security, gồm TLS, mã hóa, hashing, secret management và kết quả kiểm tra các biện pháp bảo vệ của suite sẵn có. Đối chiếu RBAC/CSRF với phiếu browser/API liên quan. | Checklist và report theo revision, mục phụ thuộc môi trường hoặc owner |

GAP-10 ghi riêng câu hỏi về UI retention. Bằng chứng job nội bộ phải đối chiếu FR-053/AC-029 ngay cả khi UI còn chờ định nghĩa.

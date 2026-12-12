# Audit — thiết kế nghiệp vụ

| Tình huống | Quy tắc và lý do | Căn cứ |
|---|---|---|
| Một lệnh chuyển sắp hoàn tất | Ghi kết quả tiền và nhật ký bắt buộc trong cùng lần xử lý. Nếu ghi nhật ký lỗi và T2 hoàn tác, lệnh đã tiếp nhận ở T1 giữ PENDING để đối soát. | BR-024, FR-034–038, AC-034 |
| Nhân viên quyết định trên một cờ | Lưu người thực hiện, hành động và đối tượng cùng quyết định. Nếu ghi audit lỗi, quyết định trên cờ cũng hoàn tác. | BR-025, thiết kế Audit, nhóm sự kiện C2 |
| Nhân viên tra soát hoặc cần mang dữ liệu ra khỏi hệ thống | Tra cứu theo quyền và mã liên kết. Xuất tệp cần quyền của Auditor và phải ghi nhận hành động xuất. Chuỗi băm giúp phát hiện bản ghi bị thay đổi. | BR-026–028, thiết kế Audit |
| Đến kỳ lưu trữ | Giữ bản gốc khi sao chép archive. Bất kỳ legal hold đang ACTIVE nào cũng chặn toàn bộ đợt archive để bảo toàn chứng cứ. | BR-041, FR-053, DEC-FINAL-004 |

[Thiết kế kiểm toán dùng chung](../../../docs-common/design/01.%20audit-traceability.md) · [Quyết định lưu giữ hiện hành](../../../docs-common/design/FINAL-2026-12-05.md) · [Task và kết quả theo nghiệp vụ](README.md)

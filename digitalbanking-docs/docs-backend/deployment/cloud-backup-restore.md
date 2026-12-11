# Backup, restore và giới hạn bằng chứng

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Source có PostgreSQL16 và audit-copy archive; workflow CD không tự backup trước migration hoặc cấu hình RDS automated backup/PITR. Các tính năng này không được ghi đã bật chỉ từ kế hoạch. Backup DB và archive audit là hai lớp khác nhau; archive không thay backup toàn DB.

Quy trình cần thực hiện tại môi trường được chọn: chốt release/schema/role/key references, tạo snapshot/logical backup phù hợp, encrypt/checksum và lưu ngoài runtime storage. Ghi ngày/size/hash/access/retention và điểm dữ liệu; không ghi password/key/connection string chứa secret.

Restore **vào DB cô lập**: provision roles/grants, restore schema/data/Flyway history, cấp key đúng, validate V1–V40/checksum và JPA, startup health, đối soát account/movements/ledger/limit/reservation/idempotency/outbox/audit chain. Đo RTO/RPO của lần đó, không dùng số local05/12 làm cam kết RDS hiện tại. Cutover/overwrite DB đang dùng là hành động riêng cần quy trình vận hành.

Không sửa audit gốc, xóa checksum/history hoặc dùng latest image để giả rollback. Phục hồi schema và rollback app phải xét tương thích phiên bản; Flyway migration forward-only không tự đảo bởi JAR cũ. [Runbook](cloud-runbook.md), [evidence](cloud-evidence.md).

# Database triển khai hiện hành

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

PostgreSQL16 là engine source/test/local; README cloud ghi RDS16 private. JDBC trực tiếp DB_HOST/PORT/NAME, currentSchema=banking, runtime banking_app và migrator banking_migrator. Flyway canonical V1–V39, Hibernate validate; [dictionary](../../reconciliation/database-inventory.md) có37tables/5views fresh chain.

Không dùng DB candidate/legacy SQL ngoài migration path, không out-of-order/checksum rewrite để sửa QA cũ. DB từng dùng advisory V27–V31 trước merge cần rebuild synthetic hoặc kế hoạch chuyển riêng; hiện canonical advisory V34–V39. Pool max20/min5 mặc định, connection3s; không suy mọi RDS instance dùng đúng giá trị đó.

Runtime env/profile chứa password/crypto references riêng. JDBC source chưa thêm sslmode; chứng minh DB TLS/private SG/user grants theo môi trường, không ghi RDS certificate/PITR/Multi-AZ đã bật khi repo không có evidence. Backup restore kiểm schema/history/grants/PII keys/financial+audit invariants trên môi trường cô lập. [Backup](cloud-backup-restore.md).

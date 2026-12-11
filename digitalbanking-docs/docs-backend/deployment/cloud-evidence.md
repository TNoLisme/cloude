# Evidence triển khai — yêu cầu ghi nhận

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Một release record cần ngày/timezone, commit/source dirty state, JAR/image SHA/digest, workflow job/result, deployment host/config references và canonical migration version/checksum. Không đưa env secret/key/OTP/token/cookie/raw backend logs vào repo.

Ghi actual command/exit/HTTP status+Problem code; snapshot DB đã redact chứng minh financial/audit invariants; browser/TLS/CSRF/ownership/proof; backup/restore hash và RTO/RPO của lần đó; workload/time window/target cho metrics. Cloud status phải dựa cloud evidence, không đánh dấu đạt từ source inventory hoặc screenshot chart riêng.

Giữ báo cáo đỏ và repair, phân biệt target/test result/sign-off. Không thay nội dung/hashes của evidence cũ để khớp code mới. Danh mục [document register](../../reconciliation/document-register.md) phân loại các hồ sơ lịch sử theo đường dẫn; [run-01](../../reconciliation/evidence/run-02.md) chỉ ghi những kiểm tra đã thực hiện trong lượt docs.

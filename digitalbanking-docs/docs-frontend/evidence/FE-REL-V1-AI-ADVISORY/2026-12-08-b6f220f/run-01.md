# Phiếu xử lý xung đột PR #21

## 1. Định danh và phạm vi

- Ngày 08/12/2026, Codex. Người điều hành yêu cầu trong chat: “Giờ bạn vào resolve giúp tôi, và mô tả xem PR này làm cái gì”.
- Đầu nhánh PR yuiyL tại 6b1ada9, nhánh đích audit-E2E tại b6f220f, tổ tiên chung 952044a. Checkout sạch trong bản sao Git riêng trước khi đồng bộ. Ghi nhận 19 file xung đột từ merge.
- Task FE-REL-V1-AI-ADVISORY, FET-04–07 và staff trace FE-06. Đối chiếu FE README/tracker, hướng dẫn vòng đời task, FE-03/06, design màn chuyển tiền, BRD/SRS, API contracts, security, modules contract, DESIGN-ADV-06 và OpenAPI.

## 2. Xử lý xung đột

- Giữ nguyên các quyết định audit, route và quyền staff hiện có. Thêm route tra cứu advisory, matcher phân quyền cho ba operation advisory và test hủy request advisory khi xác nhận. Giữ cả hai biến thể timestamp biên nhận của test audit.
- PG Flyway dùng đúng từng bản V1–V33 của audit. Xếp năm file SQL advisory vào V34–V38 theo thứ tự cũ; giữ nội dung SQL từng file. Cặp số đưa ra trong phiếu QA cũ thuộc nhánh trước khi xử lý xung đột.
- Ghép OpenAPI /api/v1 phiên bản 1.5.0, sinh lại kiểu FE, giữ đủ 50 cặp method/path và operationId của audit, cộng ba operation advisory. Đồng bộ test với Spring Boot 4.1 hiện có của audit.
- Phạm vi là cập nhật yuiyL để review. Các quyết định cấu hình, ngưỡng cảnh báo và quyền BE/Security theo nguồn hiện có.

## 3. Kiểm tra

- FE: `pnpm check` với Node 22.19.0, pnpm 10.34.9 và lockfile cố định, `VITEST_MAX_WORKERS=2`. Lint, typecheck, API check, format, tests và production build đều exit 0. 300 test đạt, một ca kết nối advisory QA opt-in chưa chạy. Build giữ cảnh báo kích thước bundle. Lượt ban đầu dùng toolchain lồng sai phiên bản báo ba lỗi timing UI và không được tính vào gate cuối.
- Flyway 12 trên PostgreSQL 16.15 tổng hợp: migrate tới V33, nâng lên V38 với đúng 5 migration, validate cả chuỗi 38 migration. Lượt probe ban đầu trỏ nhầm schema history public, đã sửa harness sang schema banking của ứng dụng rồi chạy lại trên container mới. Cả hai container probe đã dọn.
- Đối chiếu Git xác nhận SQL audit V1–V33 byte-identical, SQL PR khi đổi số cũng byte-identical. OpenAPI giữ 50 operation cũ và có 3 operation mới, generated types v1/v2 khớp.
- BE: Gradle `test` có bộ lọc Advisory, SystemOne, TransferRiskAssessment, JdbcTransactionHistoryPostgreSqlIntegrationTest, TransferT2PostgreSqlIntegrationTest, TransferRequestHashTest và PackagedApplicationReadinessIntegrationTest. JDK 21, Docker PostgreSQL 16, exit 0. 179 đạt, 2 skip (opt-in), 21 suite. `compileTestJava` ban đầu phát hiện hai import Boot 3 và đã được sửa theo Boot 4.1.

## 4. Trạng thái review

Phiên xử lý xung đột. Dữ liệu QA tổng hợp. Lượt này chưa chạy lại 16 hành trình browser E2E của GO-LIVE và chưa nghiệm thu SystemOne hoặc provider với dữ liệu thật. Hai finding ADV-REV-01/02 về độ trễ và liên kết trace đến muộn vẫn mở ở báo cáo BE-AI-03. Chưa có xác nhận merge vào audit-E2E.

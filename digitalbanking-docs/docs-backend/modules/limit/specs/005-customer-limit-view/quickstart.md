# Quickstart

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](../../README.md) và [danh mục đối chiếu](../../../../../reconciliation/document-register.md).

From `digitalbanking-backend`: `./gradlew test --tests '*LimitCustomer*' --tests '*ModuleBoundaryArchTest'`. Requires Docker access for PostgreSQL Testcontainers. Real provider and transfer integration remain pending. Run focused and full regression as environment permits.

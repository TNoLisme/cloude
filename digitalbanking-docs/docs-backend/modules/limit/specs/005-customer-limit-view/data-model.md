# Data model

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](../../README.md) và [danh mục đối chiếu](../../../../../reconciliation/document-register.md).

Read `limit_config` LEFT JOIN `limit_usage` by customer, matching nullable account and business date. Select ACTIVE and effective window for customer plus optional selected account. A missing usage row means 0. Items preserve ID, account, amount, interval and version. Effective values are minima of the respective per-scope values; clamp remaining to zero. Data is a read snapshot, never a reservation.

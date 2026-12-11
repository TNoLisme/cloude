# Final C3: Admin write denials

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](../README.md) và [danh mục đối chiếu](../../../../reconciliation/document-register.md).

05/12/2026, theo yêu cầu sửa High sau RECHECK. Common dùng mapping đóng cho POST `/admin/limits`, `/admin/roles`, và `/{id}/approve`; phát một ReadAccessDenied cho Audit C3 cùng actor/target/correlation. Không đổi RBAC, CSRF hoặc response từ chối. Publisher/writer lỗi giữ 403 và fallback log/metric.

Năm regression mới đỏ trước sửa, unit xanh sau sửa. PostgreSQL HTTP kiểm bốn vector và CHECK fault ở Audit writer đạt. JAR QA thật kiểm `admin-denials` và browser Audit đạt; runner Audit chờ query của bốn trường form thay vì bắt nhầm response cũ khi reload. Không đổi assertion hoặc dữ liệu nghiệp vụ.

Bằng chứng: `integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/c3-targeted.json`, `c3-journeys/journeys.json` và `c3-source.json`. Các lát credential/default/retention là thay đổi riêng, chưa được kết luận từ lượt này.

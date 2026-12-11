# Tóm tắt artifact k6 đã lưu

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../digitalbanking-docs/reconciliation/README.md).

Nguồn: output của [notebook](../stress_test_report.ipynb) và bảng README ở main `bea52f66`, không chạy lại tải. Summary647request/342samples trước đây không khớp notebook và đã bị thay. Raw k6 JSON/resources CSV không có trong checkout tracked, nên không thể tái tính hoặc xác nhận target/host/Problem codes từ repo này.

| Chỉ tiêu | GET | POST |
|---|---:|---:|
| Requests |634|123|
| RPS |10.56|2.02|
| 2xx |634|0|
| 409 |0|0|
| 429 |0|76|
| 4xx khác (theo README) |0|47|
| 5xx được báo cáo |0|0|
| p95(ms) |675.97|942.42|
| p99 |Không có dữ liệu|Không có dữ liệu|

Tổng757request; output notebook ghi62mẫu tài nguyên, CPU container aggregate96.60%,RAM667.27MB,DBactive1/waiting0. RAM% không có trong bảng output notebook. Đây không phải số đo CPU toàn EC2 hoặc D5 transfer thành công.0 POST2xx, không primary DB reconciliation, thiếu raw metadata; chưa kết luận invariant/timeout/errorRate mục tiêu. [Test plan](../../digitalbanking-docs/docs-common/09.%20Test%20plan.md), [giới hạn CloudWatch/k6](../../README.md#64-giám-sát-hạ-tầng-thực-tế-trên-aws-cloudwatch).

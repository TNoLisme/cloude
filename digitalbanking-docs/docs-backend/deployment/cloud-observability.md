# Observability theo source và artifact

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

Backend stdout SafeJsonLogEncoder allowlist, trace correlation/request; không arbitrary raw messages/PII/headers/body/query/exception stack. Micrometer http.server.requests/Actuator Prometheus, domain metric có allowlist label. Health public /actuator/health status-only, protected /api/v1/health và metrics Admin/Auditor. API no-store/Problem errors giữ trace.

Các rule YAML có ở backend ops/prometheus cho Admin/Notification/Transfer-Audit; không tự có Prometheus/Grafana deployment trong Compose/CD. Runbook alert phải dùng metric names đã đăng ký; không IDs/PII làm label. Recovery/PENDING metrics cần recovery bean khi bật; property job khai báo không chứng minh scheduler hoạt động.

README và stress-test/plots có CloudWatch EC2/RDS/CloudFront window12h ngày11/12,5 metrics, period60s; đây là artifact quan sát, không live alert. CPU docker aggregate96,6% khác EC2 CloudWatch20,72%; không kết luận EC2 saturation từ số container. Raw k6 không lưu BASE_URL và samplers không đủ metadata để đồng bộ từng request/host; không suy CloudFront là target k6.

Alert routing/dashboard/retention/log rotation và outage response cloud cần evidence môi trường. Xem [Admin runbook](../modules/admin/runbook.md), [test plan](../../docs-common/09.%20Test%20plan.md), [cloud verification](cloud-verification.md).

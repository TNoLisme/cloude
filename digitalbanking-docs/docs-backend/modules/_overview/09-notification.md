# Notification — tổng quan

> Bản hiện hành theo main `bea52f66` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

OtpGateway dùng contact của CustomerDeliveryContact, ACK thành công trước Identity chuyển challenge SENT. NotificationOutboxPort enqueue transfer SMS trong T2, rollback cùng nghiệp vụ; gateway network sau commit. HttpSmsGateway cấu hình bởi SMS flag+endpoint, demo-staff-contacts chỉ profile demo/local/test.

Outbox worker claim/lease/SKIP LOCKED/fence/retry; poller opt-in cả worker.enabled và sms.enabled, mỗi vòng batch50 nhưng claim từng row trước send để tránh lease của row chờ trong memory hết hạn. Default poll2s/lease30s/retry max5/backoff cơ sở5s theo implementation. Failure send không đảo tiền. Simulator phải opt-in property/profile, không fallback ngầm production. Không email/inbox production; sns-bridge cloud ngoài source repo, local QA có mailbox Python riêng.

[Hướng dẫn module hiện hành](../notification/README.md) · [Source contracts](../../../reconciliation/module-inventory.md)

# Notification — hiện trạng module

> Bản hiện hành theo main `9c52b055` · 12/12/2026 · [hồ sơ đồng bộ](../../../reconciliation/README.md).
> Mô tả source đã chốt; không phải xác nhận nghiệm thu hoặc trạng thái cloud trực tiếp.

OtpGateway dùng contact của CustomerDeliveryContact, ACK thành công trước Identity chuyển challenge SENT. NotificationOutboxPort enqueue transfer SMS trong T2, rollback cùng nghiệp vụ; gateway network sau commit. HttpSmsGateway cấu hình bởi SMS flag+endpoint, demo-staff-contacts chỉ profile demo/local/test.

Outbox worker claim/lease/SKIP LOCKED/fence/retry; poller opt-in cả worker.enabled và sms.enabled, mỗi vòng batch50 nhưng claim từng row trước send để tránh lease của row chờ trong memory hết hạn. Default poll2s/lease30s/retry max5/backoff cơ sở5s theo implementation. Failure send không đảo tiền. Simulator phải opt-in property/profile, không fallback ngầm production. Không email/inbox production; sns-bridge cloud ngoài source repo, local QA có mailbox Python riêng.

## Source và giao tiếp

- [Source module](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification)
- [NotificationOutboxPort](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/api/NotificationOutboxPort.java)
- [OtpGateway](../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/api/OtpGateway.java)

[Chữ ký API và consumer](../../../reconciliation/module-inventory.md) · [HTTP contract](../../../reconciliation/api-inventory.md) · [DDL cuối V40](../../../reconciliation/database-inventory.md)

## Hồ sơ task theo thời điểm

Các file dưới đây là kế hoạch/báo cáo của lần thực hiện gốc; trạng thái test/blocker trong đó không phải main hiện hành. Dùng mô tả ở trên và nguồn code khi đối chiếu bản chốt.

- [BE-NOT-01-transactional-outbox](BE-NOT-01-transactional-outbox.md)
- [BE-NOT-01-verification-report](BE-NOT-01-verification-report.md)

## Kiểm chứng

Không dùng số suite cũ để tuyên bố gate mới. [Test plan](../../../docs-common/09.%20Test%20plan.md) nêu oracle; [phiếu đồng bộ](../../../reconciliation/evidence/run-02.md) ghi lệnh/kết quả thực chạy.

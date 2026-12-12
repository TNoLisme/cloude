# VP-20 · OTP, timeout SMS và retry outbox

Baseline `audit-E2E@205aa95`, worktree ban đầu sạch. Bắt đầu 04/12/2026 22:54 +07:00. Truy vết E2E-NOT-01, UC-003/008/015, FR-041–043 và AC-003/023/025/033. Nguồn áp dụng gồm AGENTS, VP-20, Notification, Modules contract §11.3, consistency/outbox T2/T3 và [audit nhóm 08](../../group-08/2026-11-30-1055-c1092cc/run.md). Lỗi UI resend đã xử lý ở [VP-04](../../VP-04/2026-12-04-151122-952044a/run.md). Phạm vi inbox/kênh khác thuộc VP-23.

## Phát hiện

- Nhóm 08 đã tái hiện timeout và đường retry có DB/metric nhưng thiếu sự kiện lỗi đã lọc. VP-20 xác nhận và sửa ở worker, Identity và encoder. Log worker cũ chỉ đặt ở lần terminal và dùng thông báo format bị encoder chuyển thành `APPLICATION_LOG`; log OTP cũ cũng dùng thông báo format.
- Worker claim cả batch, nên lease có thể quá hạn trong lúc các bản ghi trước còn chờ gateway. Worker kiểm và gia hạn lease ngay trước lần gửi, dùng đồng hồ PostgreSQL và claim token. Sau thành công, row `SENT` xóa failure code và lịch cũ. Tin có thể đã được gateway nhận trước khi worker ghi kết quả, nên adapter SMS giữ một khóa idempotency cho notification qua các lần gửi.
- Hai lượt chẩn đoán ban đầu dừng ở assertion runner về mask có dấu cách và trạng thái `RETRYING` tạm trong khi còn giữ claim. Lượt xác nhận chờ claim được giải phóng và kiểm đúng dạng mask đã công bố.

## Kiểm chứng

Node 22.14.0, Chrome 152.0.7977.82, Vite API v1 và PostgreSQL 16 trên project QA riêng, MSW tắt. OpenAPI v1.2.0 SHA-256 `dfdb8d54cbdcfbee7d246eec68733941186f4da6b94107869877b075110f47ec`; Flyway V27. JAR chứa thay đổi VP-20 trên baseline, commit chưa tạo lúc chạy. JAR hash, cổng, actor, ID và timestamps theo [kết quả Chrome](browser-01/result.json).

| Ca | Kết quả |
|---|---|
| E2E-NOT-01A | OTP đến mailbox người gửi, không xuất hiện ở mailbox người nhận, verify 200 trên Chrome. TTL, một lần dùng, resend và quota đã kiểm ở [VP-04](../../VP-04/2026-12-04-151122-952044a/run.md), [nhóm 08](../../group-08/2026-11-30-1055-c1092cc/run.md) và Identity JUnit. [Ảnh challenge trống](browser-01/otp-empty.png). |
| E2E-NOT-01B/C | Pause SMS trước xác nhận. Chrome nhận 201 và hiển thị transfer COMPLETED. Outbox #1 ghi `GATEWAY_TIMEOUT` ở attempt 1 với lease đã nhả, backoff khoảng 5,88 giây. JSON log và metric đối chiếu một lần thất bại. Sau restart BE và unpause SMS, chính outbox này thành `SENT` ở attempt 2, xóa mã lỗi/lịch retry. Mailbox người gửi có đúng một tin, payload chỉ gồm 5 trường đã lọc, số tài khoản đích hiển thị `**** **** 0012`. Mailbox người nhận không có tin cùng correlation. [Ảnh biên nhận](browser-01/terminal.png). |
| AC-025 | Snapshot từ lúc transfer commit qua timeout, OTP lỗi và restart giữ cùng transfer/idempotency, số dư, cặp debit/credit, movement, usage, reservation và audit tiền. JUnit dùng PostgreSQL thật kiểm hai connection, lease/fence, stale worker không gọi gateway và retry exhaustion. |
| AC-033 | Login và transfer step-up đều trả 503 `OTP_DISPATCH_FAILED`, không trả cookie/challenge dùng được. Hai generation ở DB `CANCELLED`, chưa sent/verified/consumed, anonymous session 401 và không sinh transfer/idempotency mới. Hai event OTP có trace khớp và metric ghi đúng 2 timeout. Identity integration kiểm cả no-session và no-authorized-proof. |

JUnit trước thay đổi fence cuối: **248/248** pass, gồm OTP delivery, challenge lifecycle, Device MFA, Transfer T2 và Notification. Báo cáo JaCoCo lượt đó báo bytecode không khớp do JAR fence được build cùng lúc. Đã chạy lại suite Notification và encoder cuối trên bytecode mới, **106/106** pass và JaCoCo hoàn tất. [JUnit tích hợp ban đầu](backend-initial-junit-summary.json) · [JUnit fence cuối](backend-final-junit-summary.json).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*SafeJsonLogEncoderTest' --tests 'com.simulatedbank.banking.notification.*' \
  --tests '*OtpDeliveryPostgreSqlIntegrationTest' --tests '*OtpChallengePostgreSqlIntegrationTest' \
  --tests '*DeviceMfaLoginHttpIntegrationTest' --tests '*TransferT2PostgreSqlIntegrationTest'
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 bootJar
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*SafeJsonLogEncoderTest' --tests 'com.simulatedbank.banking.notification.*'
```

[Cách chạy browser và fault](<../../../vu phuong/qa/vp20/README.md>) · [Tra log và metric](../../../../docs-backend/modules/notification/tasks/BE-NOT-01-transactional-outbox.md#quan-sát-lỗi-gửi).

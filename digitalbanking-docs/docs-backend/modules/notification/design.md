# Module `notification` — Thiết kế chi tiết

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** BE-MOD-NOTIFICATION-DESIGN
> **Phiên bản / ngày:** 2.0 / 13/12/2026
> **Owner:** Thịnh
> **Trạng thái:** Thiết kế tổng hợp theo các quyết định và hợp đồng đã ghi. Mốc kiểm chứng tra theo task và revision.
> **Phối hợp:** Transfer, Identity, Admin, Common và các owner liên quan theo mục 1.2.

Nguồn chuẩn gồm SRS, Database, System architecture, API contracts, thiết kế chung và OpenAPI. [Kế hoạch task](tasks/README.md) theo dõi công việc, phụ thuộc và tiêu chí. [Chỉ mục module](README.md) dẫn tới các báo cáo.

## 1. Phạm vi & Truy vết Yêu cầu

### 1.1. Trách nhiệm

BR-033/034; FR-041–043; AC-025; NFR-008; DEC-ID-006, DEC-TRF-011 và DEC-GOLIVE-005.

| Nhóm yêu cầu | Thiết kế và tiêu chí cần đối chiếu |
|---|---|
| Phạm vi và owner | §1–2, tác nhân, public API và dữ liệu do module sở hữu |
| Dữ liệu và API | §3–4, ràng buộc, quyền, đầu vào/đầu ra và lỗi |
| Hành trình và khi lỗi | §5–6, transaction, side effect và bảo vệ dữ liệu |
| Điều kiện chấp nhận | §7 và mã đầu việc trong từng task |

### 1.2. Ranh giới và phụ thuộc

| Module / bên phối hợp | Trách nhiệm và hợp đồng |
|---|---|
| Transfer | Truyền outcome và người nhận theo policy; enqueue trong transaction kết quả T2. |
| Identity | Sở hữu challenge, thời hạn, resend và hủy challenge khi gửi lỗi; gọi OTP gateway sau commit. |
| Customer | CustomerDeliveryContact cung cấp contact hiện hành theo purpose/consent, sát thời điểm gửi. |
| Common và Ops | Context, masking, cấu hình, bounded metrics và quan sát lỗi gateway/worker. |

### 1.3. Hiện trạng và phần tái sử dụng

Tái sử dụng contract và primitive Common hiện có. Đặc tả task giữ các chi tiết port, persistence và cấu hình. Các số test và trạng thái candidate thuộc lượt chạy ghi trong từng report; báo cáo tích hợp được dẫn trong README và kế hoạch task.

### 1.4. Quyết định và phạm vi kiểm chứng

T2 lưu kết quả tiền và outbox cùng nhau, commit rồi T3 gọi gateway. Worker claim từng item, commit claim, gửi ngoài transaction rồi cập nhật theo token. OTP gửi sau commit challenge qua gateway riêng. Trong ca step-up đã kiểm, lỗi gửi trả 503 và hủy challenge trước khi tạo transfer.

Khi đối chiếu tiêu chí, đọc cả môi trường và revision. Các hành trình trên web triển khai, diễn tập lỗi và xác nhận owner phải có bằng chứng tương ứng. Những phần lịch sử được ghi theo mốc để tra được lý do thay đổi.

## 2. Thiết kế Class & Hợp đồng Interface

| Thành phần | Trách nhiệm |
|---|---|
| NotificationOutboxPort / NotificationOutboxService | Validate masked facts và ghi việc cần gửi trong transaction caller. |
| OtpGateway | Gửi mã tạm thời sau commit challenge, tách khỏi outcome outbox. |
| NotificationOutboxWorker | Claim ngay trước gửi, lease/fencing, retry và ghi kết quả. |
| NotificationPersistencePort / NotificationDeliveryPort | Tách DB claim/update khỏi gọi gateway ngoài transaction. |

Các module trao đổi qua public API/DTO của provider. Phụ thuộc và transaction của operation tuân theo [Modules contract](../../../docs-common/design/05.%20Modules%20contract.md). Các entity/repository thuộc module sở hữu dữ liệu.

## 3. Chi tiết Bảng Dữ liệu & SQL/Locking

Notification sở hữu banking.notification theo V16/V22. Outbox unique theo transfer/customer/type/channel. Payload đã che dấu; status PENDING/RETRYING/SENT/FAILED/CANCELLED, token/lease và lịch thử lại được lưu bền.

Schema đầy đủ, kiểu và ràng buộc được đối chiếu với [Database design](../../../docs-common/04.%20Database%20design%20%26%20analysis.md). Các phép đếm hoặc đọc projection tuân cùng mốc thời gian và completeness của contract.


### Hợp đồng Giao tiếp Nội bộ & Cấu trúc Bảng `banking.notification`

#### 3.1. Các Public Ports trong `com.simulatedbank.banking.notification.api`

1. **`NotificationOutboxPort`:**
   ```java
   public interface NotificationOutboxPort {
       void enqueueTransferNotificationsInT2(List<TransferNotice> notices);
   }
   ```
   - Chạy bắt buộc bên trong giao dịch `T2` của `transfer` với `@Transactional(propagation = Propagation.MANDATORY)`.
   - Kiểm tra từng `TransferNotice` qua `NotificationPayloadValidator` và chèn vào bảng `banking.notification` ở trạng thái `PENDING`. Tuyệt đối không gọi cổng gửi thông báo bên ngoài trong `T2`.

2. **`OtpGateway` (`DEC-ID-006`):**
   - Cung cấp phương thức gửi mã OTP đồng bộ bên ngoài giao dịch DB (sau khi `identity` đã commit `auth_challenge` ở trạng thái `CREATED`).
   - Mã OTP chỉ được truyền qua mảng `char[]` tạm thời trong bộ nhớ và xóa trắng ngay sau khi gửi; không bao giờ lưu mã OTP bản rõ vào bảng `banking.notification` hoặc ghi ra log.

#### 3.2. Cấu trúc Bảng `banking.notification` (`04` §4.7.3, canonical migrations `V16/V22`, `DEC-TRF-011`)

| Cột | Kiểu & Ràng buộc | Mô tả |
|---|---|---|
| `notification_id` | `BIGINT GENERATED ALWAYS AS IDENTITY PK` | Khóa chính bản ghi thông báo. |
| `customer_id` | `BIGINT NOT NULL FK -> banking.customer` | Khách hàng nhận thông báo. |
| `transfer_id` | `BIGINT NULL FK -> banking.transfer` | Giao dịch chuyển tiền liên quan (nullable). |
| `auth_challenge_id` | `BIGINT NULL FK -> banking.auth_challenge` | Challenge xác thực liên quan (nullable). |
| `notification_type` | `VARCHAR(24) NOT NULL CHECK IN ('TRANSFER_RESULT','OTP_DELIVERY','SECURITY_ALERT')` | Loại thông báo (`NotificationType`). |
| `channel` | `VARCHAR(16) NOT NULL CHECK IN ('IN_APP','EMAIL','SMS')` | Kênh gửi (`NotificationChannel`). |
| `template_code` | `VARCHAR(32) NOT NULL` | Mã mẫu thông báo (không được chứa email/SĐT hay PII). |
| `payload_masked` | `JSONB NOT NULL` | Nội dung thông báo đã che dấu PII. |
| `status` | `VARCHAR(16) NOT NULL CHECK IN ('PENDING','SENT','FAILED','RETRYING','CANCELLED')` | Trạng thái xử lý (`NotificationStatus`, mặc định `PENDING`). |
| `retry_count`, `next_retry_at` | `SMALLINT NOT NULL DEFAULT 0`, `TIMESTAMPTZ` | Số lần đã thử (tối đa **5 lần** theo `DEC-TRF-011`) và thời điểm thử lại tiếp theo. |
| `claim_token`, `locked_until`, `claim_version` | `VARCHAR(64)`, `TIMESTAMPTZ`, `BIGINT` | Token hàng rào (`fencing token`), thời điểm hết hạn lease (`30 giây`) và phiên bản claim. |
| `failure_code`, `sent_at` | `VARCHAR(64)`, `TIMESTAMPTZ` | Mã lỗi nội bộ an toàn (`GATEWAY_TIMEOUT`, `PROVIDER_UNAVAILABLE`, `DELIVERY_EXHAUSTED`) và thời điểm gửi thành công. |
| `correlation_id`, `created_at`, `updated_at` | `VARCHAR(64)`, `TIMESTAMPTZ` | Mã truy vết và các mốc thời gian. |

- **Ràng buộc chống nhân bản thông báo (`DEC-TRF-011`):** `UNIQUE (transfer_id, customer_id, notification_type, channel)`.

---

## 4. Chi tiết Endpoint REST & Xử lý Lỗi

Module cung cấp public ports cho Transfer và Identity. REST lifecycle challenge thuộc Identity, endpoint chuyển tiền thuộc Transfer. Release dùng SMS mô phỏng; enum IN_APP/EMAIL trong schema giữ các giá trị hợp lệ nhưng không chứng minh inbox/email đã được cung cấp.

Payload, nullability, HTTP status và mã lỗi đối chiếu [API contracts](../../../docs-common/07.%20API%20contracts.md) và [OpenAPI](../../../openapi/digital-banking-v1.yaml). Actor đến từ principal đã xác thực. Mã lỗi và Problem dùng hạ tầng Common.


## 5. Luồng Xử lý & Ranh giới Giao dịch

T2 lưu kết quả tiền và outbox cùng nhau, commit rồi T3 gọi gateway. Worker claim từng item, commit claim, gửi ngoài transaction rồi cập nhật theo token. OTP gửi sau commit challenge qua gateway riêng. Trong ca step-up đã kiểm, lỗi gửi trả 503 và hủy challenge trước khi tạo transfer.


### Ngữ nghĩa Gửi Thông báo và Tiến trình Worker `T3` (`NotificationOutboxWorker`)

1. **Bảo vệ ranh giới giao dịch của Worker:**
   - `NotificationOutboxWorker.processBatch` và `deliverItem` kiểm tra đảm bảo luồng gọi hiện tại **không nằm trong bất kỳ giao dịch DB nào đang mở** (ném `IllegalStateException` fail-fast nếu bị gọi nhầm từ trong giao dịch đang giữ khóa).
2. **Pha 1 — Claim ngay trước mỗi lần gửi (`claimBatch` — `Propagation.REQUIRES_NEW`, DEC-GOLIVE-005):**
   - `processBatch` xử lý tối đa `50` bản ghi nhưng mỗi vòng chỉ claim `1` bản ghi đến hạn bằng `FOR UPDATE SKIP LOCKED`, tăng `retry_count`, gán `claim_token` mới cùng `locked_until = clock_timestamp() + 30s` và commit ngay. Không cấp lease/attempt cho các bản ghi đang chờ gateway của bản ghi trước; mỗi vòng có token riêng. Runtime worker dừng khi hết lô hoặc không còn row đến hạn. Bulk repository operation giữ cho contract tests/recovery, không dùng làm local delivery queue.
   - Nếu một bản ghi bị worker crash lặp lại nhiều lần khiến `retry_count > maxAttempts` (`5 lần`), worker chuyển ngay bản ghi đó sang trạng thái kết thúc `FAILED` (`failure_code = 'DELIVERY_EXHAUSTED'`) mà không gọi gateway, ngăn chặn vòng lặp độc hại (`poison pill`).
3. **Pha 2 — Giải mã địa chỉ nhận & Gửi qua Gateway (`Propagation.NOT_SUPPORTED`):**
   - Ngay trước khi gọi gateway, worker gia hạn lease bằng transaction ngắn nếu `claim_token` còn khớp và lease còn hạn theo đồng hồ PostgreSQL. Worker bỏ qua item đã hết hạn hoặc đã bị worker khác claim. Nếu tiến trình gián đoạn sau khi bắt đầu gửi, SMS adapter dùng lại cùng khóa idempotency khi giao lại.
   - Giải mã số điện thoại/email thực tế trong bộ nhớ tạm thời qua `CustomerQuery.resolveNotificationDestination` (`DEC-TRF-011`) và gọi `NotificationDeliveryPort.send` bên ngoài giao dịch DB (không giữ kết nối hay khóa DB trong suốt cuộc gọi mạng).
4. **Pha 3 — Cập nhật kết quả có điều kiện theo `claim_token` (`Propagation.REQUIRES_NEW`):**
   - Câu lệnh `markSent` và `markRetryOrFailed` luôn kèm điều kiện `WHERE notification_id = ? AND claim_token = ?`. Nếu một worker cũ bị treo quá 30 giây và bản ghi đã được worker khác thu hồi lease (`reclaim`), kết quả trễ của worker cũ sẽ cập nhật `0` dòng và không thể ghi đè trạng thái mới.
   - Khi gửi thất bại và chưa chạm ngưỡng tối đa, `NotificationRetryPolicy` tính backoff hàm mũ $2^{\min(\max(0, \text{retryCount}-1), 6)} \times \text{baseBackoff}$; worker cộng jitter 0–999 ms và đặt `status = 'RETRYING'`. Sau khi giao thành công, worker xóa `failure_code` và `next_retry_at` cùng lần cập nhật `SENT`.

#### Quan sát lỗi gửi

- `NOTIFICATION_DELIVERY_FAILED` ghi theo từng lần gửi lỗi. Tra `notification_id`, `attempt` và `correlation_id` theo dòng outbox. `reason_code` cho biết loại lỗi kênh; `failure_code` là mã đề nghị lưu, ví dụ `DELIVERY_EXHAUSTED` ở lần cuối. `outcome` là `RETRYING` hoặc `FAILED` khi ghi thành công, `STALE` nếu claim mất quyền cập nhật, `UNRECORDED` nếu chưa xác nhận được cập nhật. Với `STALE` và `UNRECORDED`, đọc lại outbox để xác định trạng thái hiện tại.
- `OTP_DELIVERY_FAILED` ghi một lần gửi đồng bộ thất bại với ID nội bộ `challenge_id`, `attempt=1` cho thế hệ dispatch hiện tại, `channel`, `reason_code`, `outcome` và trace. `RETRYABLE` phân loại lỗi của cổng gửi. Identity vẫn kiểm lifecycle và fencing khi người dùng yêu cầu gửi lại.
- Đối chiếu `banking_notification_outbox_delivery_total`, `banking_notification_outbox_claimed_total` và `auth_otp_delivery_total`. Counter bắt đầu lại khi tiến trình restart. Khi phân tích một lần gửi cụ thể, dùng event và trạng thái outbox đã lưu. Encoder chỉ cho qua tên event, logger và các trường được liệt kê cùng metadata chuẩn. OTP, contact đầy đủ, payload và nội dung exception bị loại.

---


### Tình huống nghiệp vụ và quyết định liên quan

| Hành trình | Điều kiện và kết quả mong đợi | Vì sao |
|---|---|---|
| Khách cần OTP | Identity lưu yêu cầu xác thực trước khi gửi mã qua SMS. Identity quyết định thời hạn mã và điều kiện gửi lại. | Mỗi mã gắn với một yêu cầu xác thực đã được tiếp nhận. |
| Khách chuyển tiền | Ghi việc cần gửi thông báo cùng kết quả chuyển tiền. Sau khi giao dịch được lưu thành công mới gửi SMS kết quả. | Nếu giao dịch hoàn tác, khách không nhận thông báo thành công cho khoản tiền chưa chuyển. |
| Cổng SMS lỗi sau khi tiền đã chuyển | Giữ kết quả giao dịch, thử lại việc gửi theo chính sách. Tách trạng thái gửi khỏi trạng thái tiền khi tra soát. | Tránh xử lý tiền lần hai khi vấn đề chỉ xảy ra ở khâu giao thông báo. |

OTP phục vụ xác thực trước thao tác cần xác minh; SMS kết quả thông báo về giao dịch sau khi kết quả đã được lưu. Hai loại này không cùng thời điểm và không dùng chung trạng thái tiền.

Nếu việc ghi yêu cầu thông báo bắt buộc vào outbox thất bại trong T2, T2 rollback cùng các thay đổi của transaction đó. Ngược lại, khi T2 đã commit và gateway gửi SMS sau đó thất bại, trạng thái tiền đã commit không tự bị đảo; worker chỉ xử lý lại việc gửi thông báo.

Nếu gateway đã nhận yêu cầu nhưng tiến trình gián đoạn trước khi lưu `SENT`, worker có thể giao lại cùng thông báo với cùng khóa idempotency. Khóa này giúp hạn chế gửi trùng theo khả năng hỗ trợ của gateway, nhưng không bảo đảm tuyệt đối khách chỉ nhận một SMS. Trạng thái gửi và kết quả tiền phải được đối chiếu riêng.

#### Khi cổng SMS gặp lỗi

| Lỗi xảy ra khi nào? | Dữ liệu sau lỗi | Kết quả phía khách hoặc API | Phần được thử lại |
|---|---|---|---|
| Gửi OTP cho bước xác thực bổ sung của lệnh chuyển | Identity đã lưu yêu cầu xác thực (challenge), sau đó hủy yêu cầu do gửi lỗi. Trong ca này chưa có lệnh chuyển hay bản ghi chống xử lý trùng. | API trả HTTP 503. | Gửi lại yêu cầu với cùng khóa chống trùng sẽ nhận challenge mới. Khách xác thực challenge mới trước khi tạo lệnh chuyển. |
| Gửi SMS kết quả sau khi chuyển tiền thành công | Giao dịch, bút toán và yêu cầu gửi trong outbox đã được lưu. | Kết quả chuyển tiền vẫn có hiệu lực. SMS có thể đến muộn hoặc hết lượt thử mà vẫn chưa giao được. | Notification thử gửi lại **cùng thông báo**, giữ nguyên khóa gửi. Khi tra soát, kiểm riêng trạng thái giao SMS và trạng thái tiền. |

[BE-INT-08, ca “Transfer step-up → T2 → T3”](../../workofteam/integration%20modules/BE-INT-08-verification.md) ghi nhận hai thời điểm lỗi và kết quả API, ledger trong môi trường tích hợp.

BR-033/034 quy định SMS mô phỏng cho release đầu và yêu cầu bảo vệ dữ liệu. SRS FR-041–043, AC-025 quy định hành vi cần kiểm. Trong báo cáo BE-NOT-01, dòng **Cô lập lỗi Gateway ở Pha T3** ghi kết quả thực tế khi gửi lỗi.

[Quyền và trách nhiệm giữa các module, §11.3](../../../docs-common/design/05.%20Modules%20contract.md) · [Báo cáo BE-NOT-01](tasks/evidence/BE-NOT-01-verification-report.md) · [Kiểm tích hợp BE-INT-08](../../workofteam/integration%20modules/BE-INT-08-verification.md)

## 6. Sự kiện Kiểm toán, Security & Metrics

OTP và contact đầy đủ chỉ dùng tạm thời khi gửi. Persist/log/outbox dùng allowlist và dữ liệu che dấu. Correlation gắn với intent hoặc challenge, counter có tập nhãn hữu hạn. Gửi có thể trùng/chậm hoặc hết lượt thử; giữ provider key qua giao lại và trạng thái tiền đã commit.


### Quy ước Kích hoạt Simulator (`Explicit Opt-In`)

- `SimulatedNotificationGateway` chỉ được đăng ký khi bật tường minh qua profile `simulator` hoặc thuộc tính `app.notification.simulator.enabled=true` (và khi chưa có bean `NotificationDeliveryPort` thật).
- `NotificationOutboxWorker` được gắn `@ConditionalOnBean(NotificationDeliveryPort.class)`: nếu môi trường chưa cấu hình cổng gửi thông báo, worker sẽ không tự động chạy ngầm.

---

## 7. Kịch bản Kiểm thử Module

| Đầu việc | Tình huống / oracle | Bằng chứng cần mở |
|---|---|---|
| NOT-01.1 | Rollback outbox, unique và payload allowlist | BE-NOT-01 report và JUnit VP-02 |
| NOT-01.2 | Claim race, stale token, hết lease, gateway failure, retry | BE-NOT-01 report; BE-INT-08 |
| NOT-01.3 | OTP lỗi, challenge hủy, retry cùng key | BE-INT-08 ca Transfer step-up → T2 → T3 |

[Danh sách task và report](tasks/README.md) dẫn tới đúng artifact. Kết quả kiểm độc lập, tích hợp PostgreSQL và browser được ghi theo phạm vi riêng.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| 2.0 | 13/12/2026 | Viết lại thiết kế theo phạm vi/truy vết, interface, dữ liệu, endpoint, luồng transaction, bảo mật và kịch bản kiểm thử của mẫu Transfer. |

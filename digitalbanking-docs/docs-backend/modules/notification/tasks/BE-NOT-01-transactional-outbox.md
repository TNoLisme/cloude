# BE-NOT-01 — Đặc tả Transactional Outbox, Tiến trình Gửi Thông báo và Simulator

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-NOTIFICATION-01` (`Task: BE-NOT-01`)
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** OTP, contact Customer và outbox T2/T3 đã ghép; 72 tests là snapshot component lịch sử. Evidence tích hợp: [BE-INT-08](../../../workofteam/integration%20modules/BE-INT-08-verification.md).
> **Owner:** Thịnh · **Reviewer:** Vũ (`transfer`), Đạt (`identity`, `customer`), Phương (`common`)
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/04. Database design & analysis.md]] (§4.7.3), [[digitalbanking-docs/docs-common/design/02. consistency-concurrency.md]] (§5.4, §10.4, Phụ lục A.10, A.13, B.6), [[digitalbanking-docs/docs-common/design/05. Modules contract.md]] (§11.3), [[digitalbanking-docs/docs-backend/modules/common/CURRENT-STATE.md]], [[digitalbanking-docs/docs-backend/modules/common/TKCT.md]], [[DECISIONS.md]] (`DEC-COM-001`, `DEC-ID-006`, `DEC-TRF-011`)

---

**Tình huống nghiệp vụ.** Ví dụ khách đã chuyển tiền thành công nhưng cổng SMS tạm ngắt. Giao dịch vẫn hoàn tất. Hệ thống giữ việc cần gửi và thử lại theo lịch để tránh xử lý tiền lần thứ hai. OTP phục vụ bước xác thực trước giao dịch, nên được gửi riêng sau khi Identity đã lưu yêu cầu xác thực.


## 1. Mục tiêu và phạm vi

Phạm vi GO-LIVE của FR-041 dùng SMS simulated adapter, không bao gồm inbox/email. Các enum kênh trong schema dưới đây không chứng minh các kênh đó đã được cung cấp. OTP gửi đồng bộ sau commit challenge; không đi chung outbox kết quả chuyển tiền.

Thực hiện các yêu cầu `FR-041..043`, `AC-025`, `NFR-008`:
- Ghi nhận yêu cầu thông báo kết quả giao dịch (`TRANSFER_RESULT`) và cảnh báo bảo mật (`SECURITY_ALERT`) với dữ liệu đã được che dấu PII (`payload_masked`) vào bảng hàng đợi `banking.notification` ngay trong giao dịch `T2` (**Transactional Outbox**).
- Thực thi tiến trình gửi thông báo bất đồng bộ ở pha `T3` (`NotificationOutboxWorker`) sau khi `T2` đã commit, sử dụng cơ chế chiếm lô `FOR UPDATE SKIP LOCKED`, quản lý thời hạn thuê (`lease`), fencing token và thử lại theo hàm mũ có giới hạn (`at-least-once delivery`).
- Cung cấp cổng gửi mã OTP đồng bộ sau khi commit (`OtpGateway`) cho module `identity` (`DEC-ID-006`).
- Đảm bảo mọi lỗi hoặc sự cố của cổng gửi thông báo ở pha `T3` không bao giờ làm đảo ngược hay làm thất bại một giao dịch chuyển tiền đã `COMPLETED` (`AC-025`).

---

Phạm vi yêu cầu của task là FR-041–043; AC-025; NFR-008. Thiết kế toàn module nằm ở [design.md](../design.md), thứ tự phụ thuộc và tiêu chí theo dõi tại [kế hoạch task](README.md).

## 2. Nguồn và phụ thuộc

Nguồn cần đối chiếu gồm SRS, Database, API contracts, thiết kế liên quan trong docs-common và OpenAPI. Các mã quyết định cụ thể được giữ trong nguồn tham chiếu đầu tài liệu và phần đặc tả của task. Khi nguồn mâu thuẫn, ghi lại mục bị ảnh hưởng để owner phân xử trước khi thay đổi hành vi.

| Phụ thuộc | Hợp đồng và trách nhiệm |
|---|---|
| Module phối hợp | Identity quản lý lifecycle challenge; Transfer cung cấp outcome và transaction T2; CustomerDeliveryContact cung cấp contact theo purpose/consent; Common cung cấp context. |
| Common | Dùng context, lỗi an toàn, cấu hình và các primitive đã có. |
| QA và owner liên quan | Đối chiếu cùng vector với provider thật và lưu revision/môi trường của từng lượt. |

## 3. Đầu việc và tiêu chí nghiệm thu

Các mã dưới đây là mã truy vết tài liệu bổ sung ngày 13/12/2026. Chúng nhóm lại yêu cầu đã có để đối chiếu; kết quả lịch sử vẫn gắn với tên test trong báo cáo gốc.

| ID | Công việc | Đầu ra và điều kiện nghiệm thu |
|---|---|---|
| NOT-01.1 | Ghi outbox cùng kết quả tiền | Validate masked payload, chèn trong T2, giữ unique transfer/customer/type/channel; lỗi enqueue làm hoàn tác T2, replay không tạo outcome mới. |
| NOT-01.2 | Claim, gửi và thử lại | Claim từng item trước gửi; gateway ngoài transaction; cập nhật có fencing token. Retry có giới hạn, giữ khóa gửi qua các lần giao lại. Lỗi gửi sau commit giữ kết quả tiền. |
| NOT-01.3 | OTP và cấu hình release | Gửi OTP sau commit challenge qua gateway riêng. Identity xử lý hủy/retry challenge. Release dùng SMS simulated, simulator bật tường minh; không lưu OTP bản rõ trong outbox. |

<a id="2-tái-sử-dụng-nền-tảng-common"></a>

## 4. Tái sử dụng Nền tảng `common`

- **Ngữ cảnh truy vết:** Đọc `correlationId` từ `RequestContextHolder` khi xếp hàng trong `T2`, lưu vào cột `notification.correlation_id` và gắn lại vào `RequestContextHolder` trên luồng thực thi của worker `T3`.
- **Che dấu PII:** Kết hợp `PiiMaskingUtils` của `common` với bộ kiểm tra `NotificationPayloadValidator` để đảm bảo cột `payload_masked` chỉ chứa các trường đã che dấu (`reference`, `amount`, `currency`, `maskedAccountNo`, `balanceAfter`), tuyệt đối không chứa số tài khoản đầy đủ, SĐT, email, mật khẩu hay mã OTP.
- **Cấu hình vận hành (`AppProperties.Jobs` — `DEC-TRF-011`):**
  - `outbox-poll-interval-ms = 2000` (chu kỳ quét **2 giây**).
  - `outbox-batch-size = 50` (kích thước lô **50 bản ghi**).
  - `outbox-lease-seconds = 30` (thời hạn thuê **30 giây**).

---

<a id="3-hợp-đồng-giao-tiếp-nội-bộ--cấu-trúc-bảng-bankingnotification"></a>

## 5. Hợp đồng Giao tiếp Nội bộ & Cấu trúc Bảng `banking.notification`

### Các Public Ports trong `com.simulatedbank.banking.notification.api`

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

### Cấu trúc Bảng `banking.notification` (`04` §4.7.3, canonical migrations `V16/V22`, `DEC-TRF-011`)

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

<a id="4-ngữ-nghĩa-gửi-thông-báo-và-tiến-trình-worker-t3-notificationoutboxworker"></a>

## 6. Ngữ nghĩa Gửi Thông báo và Tiến trình Worker `T3` (`NotificationOutboxWorker`)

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

### Quan sát lỗi gửi

- `NOTIFICATION_DELIVERY_FAILED` ghi theo từng lần gửi lỗi. Tra `notification_id`, `attempt` và `correlation_id` theo dòng outbox. `reason_code` cho biết loại lỗi kênh; `failure_code` là mã đề nghị lưu, ví dụ `DELIVERY_EXHAUSTED` ở lần cuối. `outcome` là `RETRYING` hoặc `FAILED` khi ghi thành công, `STALE` nếu claim mất quyền cập nhật, `UNRECORDED` nếu chưa xác nhận được cập nhật. Với `STALE` và `UNRECORDED`, đọc lại outbox để xác định trạng thái hiện tại.
- `OTP_DELIVERY_FAILED` ghi một lần gửi đồng bộ thất bại với ID nội bộ `challenge_id`, `attempt=1` cho thế hệ dispatch hiện tại, `channel`, `reason_code`, `outcome` và trace. `RETRYABLE` phân loại lỗi của cổng gửi. Identity vẫn kiểm lifecycle và fencing khi người dùng yêu cầu gửi lại.
- Đối chiếu `banking_notification_outbox_delivery_total`, `banking_notification_outbox_claimed_total` và `auth_otp_delivery_total`. Counter bắt đầu lại khi tiến trình restart. Khi phân tích một lần gửi cụ thể, dùng event và trạng thái outbox đã lưu. Encoder chỉ cho qua tên event, logger và các trường được liệt kê cùng metadata chuẩn. OTP, contact đầy đủ, payload và nội dung exception bị loại.

---

<a id="5-quy-ước-kích-hoạt-simulator-explicit-opt-in"></a>

## 7. Quy ước Kích hoạt Simulator (`Explicit Opt-In`)

- `SimulatedNotificationGateway` chỉ được đăng ký khi bật tường minh qua profile `simulator` hoặc thuộc tính `app.notification.simulator.enabled=true` (và khi chưa có bean `NotificationDeliveryPort` thật).
- `NotificationOutboxWorker` được gắn `@ConditionalOnBean(NotificationDeliveryPort.class)`: nếu môi trường chưa cấu hình cổng gửi thông báo, worker sẽ không tự động chạy ngầm.

---

<a id="lựa-chọn-kỹ-thuật-và-phép-kiểm-liên-quan"></a>

## 8. Lựa chọn kỹ thuật và phép kiểm liên quan

| Thành phần / Phương thức | Bản chất thao tác | Công nghệ áp dụng | Lý do kỹ thuật | Bài kiểm thử |
|---|---|---|---|---|
| `insert(NotificationItem)`, `findById(long)` (`NotificationJpaRepository`) | CRUD thông thường (chèn thông báo trong `T2` và tra cứu theo PK) | **Spring Data JPA + MapStruct** | Chuyển đổi qua `NotificationMapper` và lưu `NotificationEntity` với `@JdbcTypeCode(SqlTypes.JSON)` cho cột `payload_masked`. | `NotificationTransactionalOutboxIT`, `NotificationJpaRepositoryIT`, `NotificationMapperTest` |
| `claimBatch`, `markSent`, `markRetryOrFailed` (`NotificationJdbcRepository`) | Kiểm soát đồng thời và hàng đợi PostgreSQL | **Native SQL / `JdbcTemplate`** | Cần truy vấn con nguyên tử `FOR UPDATE SKIP LOCKED` kết hợp `UPDATE ... RETURNING` để cấp lease (`claim_token`, `locked_until`) và cập nhật có điều kiện `WHERE notification_id = ? AND claim_token = ?`. | `NotificationTransactionalOutboxIT` |
| `NotificationPersistencePort` & `NotificationDeliveryPort` (`application.port`) | Đảo ngược phụ thuộc (`Dependency Inversion`) | **Hexagonal Outbound Ports** | Tách biệt hoàn toàn tầng `application` khỏi `adapter.out`; lớp cấu hình `NotificationConfiguration` đặt tại gói `notification.configuration`. | `NotificationConfigurationTest`, `ModuleBoundaryArchTest` |

---

## 9. Kế hoạch kiểm thử và bằng chứng

| Đầu việc | Tình huống cần đối chiếu | Oracle |
|---|---|---|
| NOT-01.1 | Ghi outbox cùng kết quả tiền ở luồng thành công, biên và khi lỗi | Validate masked payload, chèn trong T2, giữ unique transfer/customer/type/channel; lỗi enqueue làm hoàn tác T2, replay không tạo outcome mới. |
| NOT-01.2 | Claim, gửi và thử lại ở luồng thành công, biên và khi lỗi | Claim từng item trước gửi; gateway ngoài transaction; cập nhật có fencing token. Retry có giới hạn, giữ khóa gửi qua các lần giao lại. Lỗi gửi sau commit giữ kết quả tiền. |
| NOT-01.3 | OTP và cấu hình release ở luồng thành công, biên và khi lỗi | Gửi OTP sau commit challenge qua gateway riêng. Identity xử lý hủy/retry challenge. Release dùng SMS simulated, simulator bật tường minh; không lưu OTP bản rõ trong outbox. |

Báo cáo và artifact được dẫn tại [bằng chứng của task](evidence/BE-NOT-01-verification-report.md). Test độc lập kiểm contract/mapping và hành vi thành phần. Kiểm transaction, khóa và dữ liệu liên module phải đối chiếu PostgreSQL cùng provider thật. Mỗi lượt ghi lệnh thực tế, revision, môi trường, expected, actual, artifact và giới hạn.

## 10. Phối hợp và điều kiện đóng

Đối chiếu từng tiêu chí mục 3 với báo cáo và artifact được dẫn ở phần kiểm thử và phạm vi provider/môi trường được ghi trong report. Mốc kiểm riêng thành phần, tích hợp và xác nhận người phụ trách được theo dõi riêng trong [kế hoạch](README.md). Trạng thái của một lần kiểm lịch sử được giữ theo phiên bản của lần đó.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.4` | 11–14/11/2026 | Khởi tạo đặc tả Transactional Outbox, cơ chế lease/fencing token và đối chiếu schema `04` §4.7.3. |
| `v1.0` | 18/11/2026 | Chuẩn hóa văn phong tiếng Việt, đồng bộ đầy đủ quyết định `DEC-TRF-011` (`UNIQUE (transfer_id, customer_id, notification_type, channel)`, lease 30s, poll 2s, batch 50, max 5 retries, `resolveNotificationDestination`), `DEC-ID-006` (`OtpGateway`) và chuỗi migration `V10` (`DEC-COM-001`). |

| Ngày | Thay đổi cấu trúc |
|---|---|
| 13/12/2026 | Chuẩn hóa mục tiêu, nguồn/phụ thuộc, đầu việc/AC, đặc tả, kiểm chứng và điều kiện đóng theo cấu trúc task Transfer. Giữ nội dung và kết quả lịch sử. |

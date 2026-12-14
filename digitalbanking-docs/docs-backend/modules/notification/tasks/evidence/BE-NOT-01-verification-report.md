# BE-NOT-01 — Báo cáo Kiểm chứng Transactional Outbox, Delivery & Simulator

> **Dự án:** Digital Banking MVP · **Owner:** Thịnh
> **Mã tài liệu:** `BE-MOD-NOTIFICATION-01-REPORT`
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Đã kiểm chứng thành phần (`Component Verified` — 72 tests Notification + ArchUnit PASS trên PostgreSQL 16 Testcontainers)
> **Đặc tả công việc:** [BE-NOT-01-transactional-outbox.md](../BE-NOT-01-transactional-outbox.md)

---

## 1. Trạng thái và phạm vi

Báo cáo giữ kết quả thành phần tại mốc 18/11/2026. Các dòng chờ tích hợp bên dưới phản ánh thời điểm đó. Đầu việc NOT-01.1–3 được nhóm lại trong task ngày 13/12; tên bài kiểm thử gốc và cặp expected/actual trong ma trận bên dưới dùng để đối chiếu từng tiêu chí.

## 2. Nguồn yêu cầu và tiêu chí nghiệm thu

[Thiết kế module](../../design.md) và [kế hoạch task](../README.md) ghi mã BR/FR/AC, trách nhiệm và đầu ra. Ma trận kiểm chứng ở mục 5 dẫn tới tên test cụ thể. Với các ca transaction liên module, đối chiếu thêm [report tích hợp](../../../../workofteam/integration%20modules/BE-INT-08-verification.md).

## 3. Môi trường và phiên bản nguồn

Môi trường được ghi trong báo cáo gốc là kiểm thử thành phần, PostgreSQL 16 qua Testcontainers và dữ liệu tổng hợp. Các yêu cầu Java/Docker và lệnh được giữ trong mục 5 khi bản gốc có ghi. Bản báo cáo ngày 18/11 chưa gắn một SHA cố định cho toàn bộ kết quả; tra evidence của mốc tích hợp để lấy revision tương ứng. Đợt sắp xếp ngày 13/12 chỉ đọc artifact đã có.

## 4. Quy trình đối chiếu

1. Chọn tiêu chí trong task, tìm dòng kiểm chứng và tên test ở mục 5.
2. Đọc điều kiện và kết quả mong đợi, rồi đối chiếu kết quả thực tế cùng phạm vi môi trường của lượt chạy.
3. Khi cần tái lập, dùng lệnh trong phần kết quả gốc và chuẩn bị dependency của suite. Lưu lượt chạy mới theo revision và môi trường mới.

## 5. Expected, Actual và artifact gốc

### Ma trận Kiểm chứng (`Verification Matrix`)

| Hạng mục kiểm tra | Bài kiểm thử / Thủ tục | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|
| Kiểm tra PII allowlist & tính bất biến của Payload | `NotificationPayloadValidatorTest` (44 tests) | Chặn tuyệt đối số tài khoản chưa che dấu (kể cả có dấu cách/gạch ngang), email, SĐT, mã OTP, cấu trúc lồng và template code chứa PII; bản sao payload bất biến sâu | **44/44 tests PASS** | **Verified** |
| Chính sách thử lại theo hàm mũ (`Exponential Backoff`) | `NotificationRetryPolicyTest` (3 tests) | Tính chính xác $2^{k-1} \times \text{baseBackoff}$ (trần hệ số `64x`, không tràn số) và ánh xạ mã lỗi an toàn (`GATEWAY_TIMEOUT`, `PROVIDER_UNAVAILABLE`, `DELIVERY_EXHAUSTED`) | **3/3 tests PASS** | **Verified** |
| Cấu hình kích hoạt Simulator an toàn (`Explicit Opt-In`) | `NotificationConfigurationTest` (7 tests) | Simulator không tự bật ngầm ở profile mặc định; chỉ đăng ký khi opt-in tường minh; worker chỉ khởi tạo khi có bean `NotificationDeliveryPort` | **7/7 tests PASS** | **Verified** |
| Lưu trữ JPA & MapStruct Mapper | `NotificationJpaRepositoryIT` (3 tests), `NotificationMapperTest` (1 test) | Ánh xạ hai chiều `NotificationEntity` ↔ `NotificationItem`, lưu cột `payload_masked JSONB` qua `@JdbcTypeCode(SqlTypes.JSON)` và kiểm tra cô lập giao dịch | **4/4 tests PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Rollback giao dịch `T2` không để lại thông báo mồ côi | `NotificationTransactionalOutboxIT.testT2RollbackLeavesNoOutboxRows` | Khi giao dịch `T2` bị rollback, bảng `banking.notification` có `0` dòng được lưu | **PASS** trên PostgreSQL 16 Testcontainers (ghi nhận trong báo cáo 18/11) | Xem đối chiếu ngày 12/12 bên dưới. |
| Đua chiếm lô đồng thời (`FOR UPDATE SKIP LOCKED`) | `NotificationTransactionalOutboxIT.testConcurrentBatchClaimSkipLocked` | Hai kết nối DB độc lập gọi `claimBatch` cùng lúc phân chia các dòng không trùng lặp; không xảy ra tranh chấp cùng một thông báo | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Cô lập lỗi Gateway ở Pha `T3` (`AC-025`) | `NotificationTransactionalOutboxIT.testT3WorkerGatewayFailureDoesNotAffectT2` | Khi cổng gửi ở `T3` báo lỗi, trạng thái giao dịch `T2` đã commit giữ nguyên; bản ghi outbox chuyển sang `RETRYING` | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Thu hồi Lease hết hạn & Chặn Stale Worker bằng `claim_token` | `testLeaseExpiryAllowsReclaimByAnotherWorker` & `testStaleWorkerCannotOverwriteAfterLeaseExpired` | Sau khi lease `locked_until` hết hạn, worker mới thu hồi và gửi thành công; worker cũ hoàn tất muộn bị từ chối bởi điều kiện `WHERE claim_token = ?` (`0` dòng cập nhật) | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Chuyển sang `FAILED` khi chạm ngưỡng thử lại tối đa & chống vòng lặp Crash | `retryReachesFailedAtMaxAttempts` & `repeatedCrashReclaimExceedingMaxAttemptsReachesTerminalFailed` | Sau khi vượt quá `maxAttempts`, bản ghi chuyển dứt điểm sang `FAILED` (`DELIVERY_EXHAUSTED`) và không gọi lại gateway | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Chặn gọi Worker bên trong giao dịch đang giữ khóa | `workerRejectsActiveCallerTransaction` & `deliverItemRejectsActiveCallerTransactionHoldingLock` | `processBatch` và `deliverItem` ném `IllegalStateException` ngay lập tức nếu luồng gọi đang mở giao dịch DB, bảo đảm không bao giờ giữ khóa DB qua cuộc gọi mạng | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Kiểm tra ranh giới kiến trúc Hexagonal (`ArchUnit`) | `ModuleBoundaryArchTest` (`notificationApplicationMustNotDependOnOutboundAdapters`) | `NotificationOutboxService` và `NotificationOutboxWorker` chỉ phụ thuộc vào `NotificationPersistencePort` / `NotificationDeliveryPort`, không import `adapter.out` | **PASS** | **Verified** |

---

**Đối chiếu ngày 12/12 đối với dòng rollback T2.** Tại commit `72b00b9d` ngày 18/11, tên method ở bảng trên không khớp source. Method `t2RollbackLeavesZeroNotificationRows` có phần thân nhưng thiếu `@Test`. Riêng ghi nhận PASS ngày 18/11 chưa đủ để xác nhận JUnit đã chạy ca này. Sau khi khôi phục đăng ký test, JUnit của VP-02 ghi nhận thành công ca **1. T2 rollback leaves zero notification rows**. [Phân tích VP-02](../../../../../integration-e2e-audit/evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/run.md) · [JUnit của lượt backend-check-success](../../../../../integration-e2e-audit/evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/backend-check-success/junit/TEST-com.simulatedbank.banking.notification.application.NotificationTransactionalOutboxIT.xml)

### Lệnh Tái lập Kiểm thử

Từ thư mục `digitalbanking-backend/` (yêu cầu Java 21 và Docker cho Testcontainers):

```bash
./gradlew test \
  --tests '*NotificationConfigurationTest' \
  --tests '*NotificationPayloadValidatorTest' \
  --tests '*NotificationRetryPolicyTest' \
  --tests '*NotificationTransactionalOutboxIT' \
  --tests '*NotificationJpaRepositoryIT' \
  --tests '*NotificationMapperTest' \
  --tests '*ModuleBoundaryArchTest'
```

- **Kết quả:** `BUILD SUCCESSFUL` — **72 tests Notification + 10 rules ArchUnit PASS** (55 unit/wiring tests + 17 PostgreSQL 16 Testcontainers integration tests), `0` thất bại, `0` lỗi, `0` bỏ qua.

---

Chi tiết lựa chọn lưu trữ và ánh xạ tới bài kiểm thử nằm trong [task triển khai](../BE-NOT-01-transactional-outbox.md).

### Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.10` | 11–15/11/2026 | Triển khai `NotificationPayloadValidator`, `NotificationRetryPolicy`, `NotificationOutboxService`, `NotificationOutboxWorker` và kiểm thử PostgreSQL Testcontainers. |
| `v0.11`–`v0.14` | 15/11/2026 | Hoàn thiện `NotificationEntity`, `NotificationJpaRepository`, `NotificationMapper`, `NotificationPersistencePort`, `NotificationDeliveryPort` và rule ArchUnit (72 tests Notification PASS). |
| `v1.0` | 18/11/2026 | Chuẩn hóa báo cáo tiếng Việt, loại bỏ đường dẫn máy cá nhân và đồng bộ quyết định `DEC-COM-001`, `DEC-ID-006`, `DEC-TRF-011`. |


## 6. Giới hạn và bàn giao tích hợp

Các số lượng PASS ở đây thuộc snapshot thành phần. Caller thật, quyền HTTP, browser, delivery và dữ liệu tiền chỉ được kết luận khi report tích hợp tương ứng có assertion. [Report tích hợp](../../../../workofteam/integration%20modules/BE-INT-08-verification.md) và [kế hoạch task](../README.md) dẫn đường đọc tiếp. Những ghi nhận lịch sử về tên khóa, migration và chờ ghép giữ nguyên ý nghĩa theo ngày của báo cáo.

## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Bổ sung phạm vi, nguồn/tiêu chí, môi trường/revision, cách đối chiếu và giới hạn theo cấu trúc evidence Transfer. Giữ bảng expected/actual và số liệu gốc. |

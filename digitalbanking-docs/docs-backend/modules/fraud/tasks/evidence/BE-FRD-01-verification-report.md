# BE-FRD-01 — Báo cáo Kiểm chứng Bộ Quy tắc Gian lận & Thẩm định Cờ cảnh báo

> **Dự án:** Digital Banking MVP · **Owner:** Thịnh
> **Mã tài liệu:** `BE-MOD-FRAUD-01-REPORT`
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 18/11/2026
> **Trạng thái:** Đã kiểm chứng thành phần (`Component Verified` — 45 tests Fraud + ArchUnit PASS trên PostgreSQL 16 Testcontainers)
> **Đặc tả công việc:** [BE-FRD-01-rules-and-review.md](../BE-FRD-01-rules-and-review.md)

---

## 1. Trạng thái và phạm vi

Báo cáo giữ kết quả thành phần tại mốc 18/11/2026. Các dòng chờ tích hợp bên dưới phản ánh thời điểm đó. Đầu việc FRD-01.1–3 được nhóm lại trong task ngày 13/12; tên bài kiểm thử gốc và cặp expected/actual trong ma trận bên dưới dùng để đối chiếu từng tiêu chí.

## 2. Nguồn yêu cầu và tiêu chí nghiệm thu

[Thiết kế module](../../design.md) và [kế hoạch task](../README.md) ghi mã BR/FR/AC, trách nhiệm và đầu ra. Ma trận kiểm chứng ở mục 5 dẫn tới tên test cụ thể. Với các ca transaction liên module, đối chiếu thêm [report tích hợp](../../../../workofteam/integration%20modules/BE-INT-07-verification.md).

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
| Đánh giá biên quy tắc (`LARGE_VALUE`, `HIGH_FREQUENCY`) | `FraudRuleEvaluatorTest` (16 tests) | Đánh giá chính xác biên số tiền (`amount >= threshold`), tần suất (`>` và `>=`), khoảng thời gian hiệu lực của phiên bản quy tắc và loại trừ giao dịch phát lại (`isReplay`) | **16/16 tests PASS** | **Verified** |
| Kiểm tra an toàn `matched_value` tại biên lưu trữ | `FraudFlagIT.directInsertFlagRejectsUnsafeMatchedValue` | `FraudJdbcRepository.insertFlag` chặn tuyệt đối số tài khoản chưa che dấu, email, SĐT, cấu trúc lồng không hợp lệ, số âm/NaN/overflow và secret; không chèn dòng lỗi vào DB | **PASS** (12 kịch bản kiểm tra hợp lệ và vi phạm) | **Verified** |
| Máy trạng thái thẩm định & kiểm tra `notes` | `ReviewStateTransitionTest` (10 tests), `ReviewFraudFlagRequestTest` (5 tests) | Ánh xạ đúng `ALLOW/BLOCK/ESCALATE/CLOSE`; cờ đã đóng trả `409 FRAUD_FLAG_ALREADY_CLOSED`; `notes <= 500` ký tự và không chứa PII/secret; tách biệt `trustedReviewerId` khỏi request DTO | **15/15 tests PASS** | **Verified** |
| Lưu trữ JPA, MapStruct & Ràng buộc Unique | `FraudJpaRepositoryIT` (5 tests), `FraudMapperTest` (2 tests), `FraudFlagIT` | Lưu trữ composite key `(rule_code, version)` với `Persistable`, ánh xạ `JSONB` qua `@JdbcTypeCode(SqlTypes.JSON)`, kiểm tra `UNIQUE (transfer_id, rule_code, rule_version)` và rollback theo giao dịch `T2` | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Đua thẩm định đồng thời & Khóa dòng `FOR UPDATE NOWAIT` | `FraudFlagIT.concurrentReviewOneTerminalWinner` & `reviewWhileRowLockedMapsPostgresLockConflict` | Hai nhân viên thẩm định đồng thời trên cùng 1 cờ: duy nhất 1 người thành công, người thứ hai nhận `409 FRAUD_FLAG_ALREADY_CLOSED` (bao gồm ánh xạ lỗi khóa PostgreSQL `55P03`) | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Cô lập lỗi bằng Savepoint trên PostgreSQL | `FraudFlagIT.savepointIsolationRollsBackSubtransaction` | Lỗi DB bên trong subtransaction được rollback về savepoint trong khi giao dịch bao ngoài vẫn tiếp tục và commit bình thường | **PASS** trên PostgreSQL 16 Testcontainers | **Verified** |
| Kiểm tra ranh giới kiến trúc Hexagonal (`ArchUnit`) | `ModuleBoundaryArchTest` (`fraudApplicationMustNotDependOnOutboundAdapters`) | `FraudReviewService` chỉ phụ thuộc vào `FraudPersistencePort` (`application.port`), không import trực tiếp `adapter.out` | **PASS** | **Verified** |
| Ghép nối luồng `T2` của `transfer`, `AuditModuleApi` (`C2`) & REST Controller | Kiểm thử tích hợp liên module | Gọi đánh giá trong `T2`, ghi audit `FRAUD_FLAG_CREATED` / `FRAUD_FLAG_REVIEWED` (`C2`) và kiểm tra quyền `FRAUD_REVIEW` / `FRAUD_READ` trên HTTP | Chờ ghép nối khi hợp nhất nhánh (`V10`) | **Chờ ghép tích hợp** |

---

### Lệnh Tái lập Kiểm thử

Từ thư mục `digitalbanking-backend/` (yêu cầu Java 21 và Docker cho Testcontainers):

```bash
./gradlew test \
  --tests '*FraudRuleEvaluatorTest' \
  --tests '*ReviewStateTransitionTest' \
  --tests '*ReviewFraudFlagRequestTest' \
  --tests '*FraudFlagIT' \
  --tests '*FraudJpaRepositoryIT' \
  --tests '*FraudMapperTest' \
  --tests '*ModuleBoundaryArchTest'
```

- **Kết quả:** `BUILD SUCCESSFUL` — **45 tests Fraud + 10 rules ArchUnit PASS**, `0` thất bại, `0` lỗi, `0` bỏ qua.

---

Chi tiết lựa chọn lưu trữ và ánh xạ tới bài kiểm thử nằm trong [task triển khai](../BE-FRD-01-rules-and-review.md).

### Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.10` | 11–15/11/2026 | Triển khai `FraudRuleEvaluator`, `FraudMatchedValueValidator`, `ReviewStateTransition` và kiểm thử PostgreSQL Testcontainers. |
| `v0.11`–`v0.14` | 15/11/2026 | Hoàn thiện JPA Entities (`FraudRuleConfigEntity`, `FraudFlagEntity`), MapStruct mappers, `FraudPersistencePort` và rule ArchUnit (45 tests Fraud PASS). |
| `v1.0` | 18/11/2026 | Chuẩn hóa báo cáo tiếng Việt, loại bỏ đường dẫn máy cá nhân và đồng bộ quyết định `DEC-COM-001`, `DEC-TRF-007/009`. |


## 6. Giới hạn và bàn giao tích hợp

Các số lượng PASS ở đây thuộc snapshot thành phần. Caller thật, quyền HTTP, browser, delivery và dữ liệu tiền chỉ được kết luận khi report tích hợp tương ứng có assertion. [Report tích hợp](../../../../workofteam/integration%20modules/BE-INT-07-verification.md) và [kế hoạch task](../README.md) dẫn đường đọc tiếp. Những ghi nhận lịch sử về tên khóa, migration và chờ ghép giữ nguyên ý nghĩa theo ngày của báo cáo.

## Change Log

| Ngày | Thay đổi |
|---|---|
| 13/12/2026 | Bổ sung phạm vi, nguồn/tiêu chí, môi trường/revision, cách đối chiếu và giới hạn theo cấu trúc evidence Transfer. Giữ bảng expected/actual và số liệu gốc. |

# BE-FRD-01 — Đặc tả Bộ Quy tắc Gian lận và Thẩm định Cờ cảnh báo (`Fraud Rule Engine & Review`)

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** `BE-MOD-FRAUD-01` (`Task: BE-FRD-01`)
> **Phiên bản:** 1.0
> **Ngày cập nhật:** 12/12/2026
> **Trạng thái:** Component đã ghép T2; REST/review thuộc luồng tích hợp riêng. 45 tests là kết quả lịch sử; xem [README Fraud](../README.md) và [BE-INT-07](../../../workofteam/integration%20modules/BE-INT-07-verification.md).
> **Owner:** Thịnh · **Reviewer:** Vũ (`transfer`, `limit`), Đạt (`identity`, `admin`), Phương (`common`)
> **Nguồn tham chiếu:** [[digitalbanking-docs/docs-common/04. Database design & analysis.md]] (§4.7), [[digitalbanking-docs/docs-common/design/02. consistency-concurrency.md]] (§5.3, §5.6), [[digitalbanking-docs/docs-common/design/03. fraud-detection-rules.md]], [[digitalbanking-docs/docs-common/07. API contracts.md]] (§8.7), [[digitalbanking-docs/openapi/digital-banking-v1.yaml]], [[digitalbanking-docs/docs-backend/modules/common/CURRENT-STATE.md]], [[DECISIONS.md]] (`DEC-COM-001`, `DEC-TRF-007/009`)

---

**Tình huống nghiệp vụ.** Một cờ là hồ sơ cần nhân viên xem xét. Khi lệnh chuyển chạm ngưỡng đã cấu hình, hệ thống lưu giao dịch, quy tắc và phiên bản đã khớp. Operations mở cờ, xem dữ kiện và chọn quyết định. Hệ thống lưu quyết định cùng nhật ký người thực hiện. Trạng thái cờ và trạng thái tiền được theo dõi riêng để một kết luận hậu kiểm không làm thay đổi số dư.


## 1. Mục tiêu và phạm vi

Thực hiện các yêu cầu `FR-044..048`, `AC-026`, `AC-027`:
- Đánh giá quy tắc phát hiện gian lận tất định (`deterministic rule evaluation`) bên trong giao dịch chuyển tiền `T2`.
- Lưu trữ cờ cảnh báo gian lận (`banking.fraud_flag`) gắn với phiên bản quy tắc (`(rule_code, rule_version)`).
- Cung cấp quy trình thẩm định cờ gian lận (`Operator Review Workflow`) cho nhân viên vận hành (`OPERATIONS`).

Module `fraud` sở hữu độc quyền hai bảng `banking.fraud_rule_config` và `banking.fraud_flag`; không trực tiếp sửa trạng thái của `transfer`, `account`, `ledger_entry` hay `limit_usage`. Transfer sở hữu các lệnh đã tiếp nhận (intent) và cung cấp lịch sử qua projection `banking.fraud_transfer_intent_history`. Trong T2, khi Transfer đang giữ khóa theo khách hàng, Fraud đếm các intent đủ điều kiện qua projection này và đánh giá quy tắc. Transfer áp dụng kết quả trước khi ghi nợ và ghi có. [Hợp đồng liên module, §11.2](../../../../docs-common/design/05.%20Modules%20contract.md)

---

Phạm vi yêu cầu của task là FR-044–048; AC-026/027. Thiết kế toàn module nằm ở [design.md](../design.md), thứ tự phụ thuộc và tiêu chí theo dõi tại [kế hoạch task](README.md).

## 2. Nguồn và phụ thuộc

Nguồn cần đối chiếu gồm SRS, Database, API contracts, thiết kế liên quan trong docs-common và OpenAPI. Các mã quyết định cụ thể được giữ trong nguồn tham chiếu đầu tài liệu và phần đặc tả của task. Khi nguồn mâu thuẫn, ghi lại mục bị ảnh hưởng để owner phân xử trước khi thay đổi hành vi.

| Phụ thuộc | Hợp đồng và trách nhiệm |
|---|---|
| Module phối hợp | Transfer cung cấp intent và giữ customer guard; Identity cung cấp principal/quyền; Audit ghi C2 cùng transaction; Admin/Operations sử dụng dịch vụ review. |
| Common | Dùng context, lỗi an toàn, cấu hình và các primitive đã có. |
| QA và owner liên quan | Đối chiếu cùng vector với provider thật và lưu revision/môi trường của từng lượt. |

## 3. Đầu việc và tiêu chí nghiệm thu

Các mã dưới đây là mã truy vết tài liệu bổ sung ngày 13/12/2026. Chúng nhóm lại yêu cầu đã có để đối chiếu; kết quả lịch sử vẫn gắn với tên test trong báo cáo gốc.

| ID | Công việc | Đầu ra và điều kiện nghiệm thu |
|---|---|---|
| FRD-01.1 | Đánh giá và phiên bản quy tắc | Giá trị lớn từ ngưỡng cấu hình; tần suất >5 intent trong (terminalAt−600s, terminalAt]. Replay không tạo intent mới. Cờ giữ rule/version và dữ kiện đã lọc. |
| FRD-01.2 | Lưu dữ liệu và cô lập lỗi | Cờ duy nhất theo transfer/rule/version. Lỗi engine chỉ được tiếp tục sau khi phục hồi savepoint và xác nhận transaction dùng được. Lỗi Audit bắt buộc hoàn tác toàn T2. |
| FRD-01.3 | Tra cứu và thẩm định | Chỉ Operations được ghi quyết định. OPEN/UNDER_REVIEW được xử lý, cờ terminal hoặc đang khóa trả 409. Quyết định và Audit cùng commit; BLOCK hậu kiểm giữ nguyên tiền đã chuyển. |

<a id="2-tái-sử-dụng-nền-tảng-common"></a>

## 4. Tái sử dụng Nền tảng `common`

- **Ngữ cảnh truy vết:** `RequestContextHolder` cung cấp `correlationId` và `requestId`.
- **Xử lý lỗi:** Sử dụng `ErrorCode` (`FRAUD_BLOCKED` `422`, `FRAUD_FLAG_NOT_FOUND` `404`, `FRAUD_FLAG_ALREADY_CLOSED` `409`) và `ProblemWriter` của `common`. Sự kiện `FRAUD_ENGINE_ERROR` là mã sự kiện vận hành nội bộ (`C4`), không phải mã lỗi công khai trả cho client.
- **Bảo vệ PII:** `FraudMatchedValueValidator` cưỡng chế allowlist cho cột `matched_value JSONB` (chỉ cho phép các trường số học/thời gian an toàn `amount`, `count`, `window`) và không bao giờ ghi nội dung ghi chú tự do (`notes`) vào log hay snapshot kiểm toán.
- **Cấu hình & thời gian:** Sử dụng `AppProperties` (`app.fraud.*`, `app.transfer.fraud-eval-timeout-ms = 1000`), `Clock` UTC và `ZoneId` (`Asia/Ho_Chi_Minh`) từ `common`.

---

<a id="3-hợp-đồng-giao-tiếp-nội-bộ--bộ-quy-tắc-chuẩn-dec-trf-009"></a>

## 5. Hợp đồng Giao tiếp Nội bộ & Bộ Quy tắc Chuẩn (`DEC-TRF-009`)

### Hợp đồng Port đánh giá trong `T2`

```java
public interface FraudEvaluation {
    void verifyReady();
    Decision evaluateTransfer(Facts facts);
}
```

`Facts` gồm `transferId`, `customerId`, `sourceId`, `destinationId`, `amount`, `currency`, `terminalAt`, `correlationId`. Bộ đánh giá đếm lịch sử intent qua projection của Transfer.

### Danh mục Quy tắc Gian lận Chuẩn (`DEC-TRF-009`)

| Quy tắc (`rule_type`) | Điều kiện kích hoạt chuẩn | Hành vi trong MVP |
|---|---|---|
| `LARGE_VALUE` | Giá trị giao dịch `amount >= threshold_amount`; mặc định sản phẩm `50.000.000,00 VND` theo DEC-AUDIT-001 ngày 03/12/2026 và SRS §2.13.5. | Mặc định severity HIGH, gắn cờ `fraud_flag (status = 'OPEN')` và tiếp tục. Theo ràng buộc V21, auto-block chỉ được cấu hình cho `UNUSUAL_PATTERN`, không cho `LARGE_VALUE`. |
| `HIGH_FREQUENCY` | Số lượng lệnh chuyển tiền (`transfer` intent đã commit `T1`) của cùng khách hàng trong cửa sổ trượt `window_seconds = 600` giây (10 phút) **lớn hơn `threshold_count = 5`** (tức từ lệnh thứ `6` trở đi trong 10 phút — `DEC-TRF-009`, `04` §4.7.1). Các yêu cầu phát lại (`isReplay = true`) bị loại trừ. | Gắn cờ `fraud_flag (status = 'OPEN')` và tiếp tục xử lý giao dịch. |
| `UNUSUAL_PATTERN` | Quy tắc mở rộng (`Should` trong `FR-047`). | Giữ ở trạng thái tắt mặc định (`disabled`) trong phạm vi MVP. |

V27 cập nhật seed V21 chưa bị sửa sang ngưỡng 50 triệu; giữ rule quản lý và lịch sử cờ. Ngưỡng và giao dịch có hạn mức được duyệt đã được kiểm tại [VP-16](../../../../integration-e2e-audit/evidence/VP-16/2026-12-04-221521-1dd27fa/run.md). Step-up độc lập ở 10 triệu/lệnh hoặc tổng dự kiến ngày >20 triệu.

---

<a id="4-mô-hình-dữ-liệu-ranh-giới-giao-dịch-t2-và-chính-sách-cô-lập-lỗi"></a>

## 6. Mô hình Dữ liệu, Ranh giới Giao dịch `T2` và Chính sách Cô lập Lỗi

### Cấu trúc Bảng theo canonical migrations (`V15`, seed/config `V21`, policy update `V27`)

- **`banking.fraud_rule_config`:**
  - Khóa chính tổ hợp `(rule_code, version)` (`FraudRuleConfigId`), `rule_type IN ('LARGE_VALUE','HIGH_FREQUENCY','UNUSUAL_PATTERN')`, `threshold_amount`, `threshold_count`, `window_seconds`, `severity IN ('LOW','MEDIUM','HIGH','CRITICAL')`, `enabled`, `effective_from`, `effective_to`, `created_by`, `approved_by`, `created_at`.
- **`banking.fraud_flag`:**
  - Khóa chính `flag_id BIGINT IDENTITY`, `transfer_id`, khóa ngoại tổ hợp `(rule_code, rule_version)`, `severity`, `status IN ('OPEN','UNDER_REVIEW','ALLOWED','BLOCKED','CLOSED')`, `matched_value JSONB` (cho phép NULL theo schema), `reviewed_by`, `reviewed_at`, `decision IN ('ALLOW','BLOCK','ESCALATE','CLOSE')`, `notes VARCHAR(500)`, `correlation_id`, `created_at`.
  - Ràng buộc duy nhất: `UNIQUE (transfer_id, rule_code, rule_version)`.

### Thực thi trong `T2`, Savepoint Fail-Open và Kiểm toán `C2` (`DEC-TRF-007`)

1. Bước đánh giá gian lận chạy đồng bộ trong `T2` sau khi đã giữ `Customer Guard`, khóa dòng `transfer`, khóa hai tài khoản (`account_id ASC`) và khóa `limit_usage`, nhưng trước bước ghi nợ/ghi có tài khoản.
2. **Cô lập lỗi có điều kiện:** JDBC savepoint khôi phục các lỗi thuộc diện phục hồi, phát log/metric `FRAUD_ENGINE_ERROR` và trả `ENGINE_ERROR`. Lỗi constraint, contention, cancellation, connection, cấu hình chồng lấn hoặc transaction rollback-only không mặc định bị bỏ qua; xem [thiết kế Fraud §8](../../../../docs-common/design/03.%20fraud-detection-rules.md).
3. **Ghi kiểm toán `C2` cuối giao dịch `T2` (`DEC-TRF-007`):** Đối với các cờ `fraud_flag` hợp lệ được giữ lại sau savepoint, sau khi toàn bộ thay đổi nghiệp vụ của `T2` đã `flush`, `transfer` gọi `AuditModuleApi.recordInTransaction` (`MANDATORY`) tuần tự cho từng sự kiện `FRAUD_FLAG_CREATED` (`C2`) theo `flag_id ASC` trước khi ghi sự kiện `TRANSFER_COMPLETED`/`FAILED` (`C1`). Lỗi ghi audit `C2` bắt buộc fail-closed (rollback toàn bộ `T2`).

---

<a id="5-hợp-đồng-rest-api--thẩm-định-cờ-gian-lận-07-87"></a>

## 7. Hợp đồng REST API & Thẩm định Cờ Gian lận (`07` §8.7)

| Endpoint | Quyền truy cập (`DEC-ID-001`) | Hành vi & Hợp đồng |
|---|---|---|
| `GET /api/v1/fraud-flags` (`API-FRD-01`) | `OPERATIONS` (`FRAUD_REVIEW`), `ADMIN` / `AUDITOR` (`FRAUD_READ`) | Tra cứu danh sách cờ cảnh báo theo `status`, `severity`, `ruleCode`, `reference`, `customerId`, `from`–`to`, phân trang `PageResponse<FraudFlag>`. |
| `POST /api/v1/fraud-flags/{id}/review` (`API-FRD-02`) | Chỉ **`OPERATIONS`** (`FRAUD_REVIEW`) | Body `ReviewFraudFlagRequest` gồm `decision` (bắt buộc: `ALLOW`, `BLOCK`, `ESCALATE`, `CLOSE`) và `notes` (tùy chọn, tối đa 500 ký tự). Khóa dòng `FOR UPDATE NOWAIT`, chuyển trạng thái (`ALLOW -> ALLOWED`, `BLOCK -> BLOCKED`, `ESCALATE -> UNDER_REVIEW`, `CLOSE -> CLOSED`) và ghi audit `FRAUD_FLAG_REVIEWED` (`C2`). Nếu cờ đã ở trạng thái kết thúc hoặc đang bị khóa bởi người duyệt khác, trả về `409 FRAUD_FLAG_ALREADY_CLOSED`. |

---

<a id="lựa-chọn-kỹ-thuật-và-phép-kiểm-liên-quan"></a>

## 8. Lựa chọn kỹ thuật và phép kiểm liên quan

| Thành phần / Phương thức | Bản chất thao tác | Công nghệ áp dụng | Lý do kỹ thuật | Bài kiểm thử |
|---|---|---|---|---|
| `insertRuleConfig`, `findActiveRuleConfigs` (`FraudRuleConfigJpaRepository`) | CRUD cấu hình quy tắc | **Spring Data JPA + MapStruct** | Bảng `fraud_rule_config` dùng composite PK `@IdClass(FraudRuleConfigId.class)` và triển khai `Persistable<FraudRuleConfigId>` kết hợp `saveAndFlush` để giữ ngữ nghĩa `INSERT` nghiêm ngặt; truy vấn `findActiveRules` sắp xếp theo `ruleCode ASC, version DESC`. | `FraudJpaRepositoryIT`, `FraudMapperTest` |
| `insertFlag`, `findFlagById`, `findFlagsByTransferId` (`FraudFlagJpaRepository`) | CRUD cờ gian lận thông thường | **Spring Data JPA + MapStruct** | Sau khi kiểm tra allowlist qua `FraudMatchedValueValidator.validate`, lưu `FraudFlagEntity` với `@JdbcTypeCode(SqlTypes.JSON)` cho cột `matched_value`. | `FraudFlagIT`, `FraudJpaRepositoryIT` |
| `findFlagForUpdateNowait`, `updateReview` (`FraudJdbcRepository`) | Kiểm soát đồng thời đặc thù PostgreSQL | **Native SQL / `JdbcTemplate`** | Thực thi `SELECT ... FOR UPDATE NOWAIT` và `UPDATE ... WHERE flag_id = ? AND status IN ('OPEN', 'UNDER_REVIEW')` để đảm bảo đúng 1 người duyệt thắng cuộc mà không cần thêm cột `version` ngoài thiết kế `04` §4.7.2. | `FraudFlagIT` |
| `FraudPersistencePort` & `FraudReviewService` | Đảo ngược phụ thuộc (`Dependency Inversion`) | **Hexagonal Outbound Port** | `FraudReviewService` (`application`) chỉ phụ thuộc vào `FraudPersistencePort` (`application.port`), được kiểm tra tự động bởi `ModuleBoundaryArchTest`. | `FraudFlagIT`, `ModuleBoundaryArchTest` |

---

## 9. Kế hoạch kiểm thử và bằng chứng

| Đầu việc | Tình huống cần đối chiếu | Oracle |
|---|---|---|
| FRD-01.1 | Đánh giá và phiên bản quy tắc ở luồng thành công, biên và khi lỗi | Giá trị lớn từ ngưỡng cấu hình; tần suất >5 intent trong (terminalAt−600s, terminalAt]. Replay không tạo intent mới. Cờ giữ rule/version và dữ kiện đã lọc. |
| FRD-01.2 | Lưu dữ liệu và cô lập lỗi ở luồng thành công, biên và khi lỗi | Cờ duy nhất theo transfer/rule/version. Lỗi engine chỉ được tiếp tục sau khi phục hồi savepoint và xác nhận transaction dùng được. Lỗi Audit bắt buộc hoàn tác toàn T2. |
| FRD-01.3 | Tra cứu và thẩm định ở luồng thành công, biên và khi lỗi | Chỉ Operations được ghi quyết định. OPEN/UNDER_REVIEW được xử lý, cờ terminal hoặc đang khóa trả 409. Quyết định và Audit cùng commit; BLOCK hậu kiểm giữ nguyên tiền đã chuyển. |

Báo cáo và artifact được dẫn tại [bằng chứng của task](evidence/BE-FRD-01-verification-report.md). Test độc lập kiểm contract/mapping và hành vi thành phần. Kiểm transaction, khóa và dữ liệu liên module phải đối chiếu PostgreSQL cùng provider thật. Mỗi lượt ghi lệnh thực tế, revision, môi trường, expected, actual, artifact và giới hạn.

## 10. Phối hợp và điều kiện đóng

Đối chiếu từng tiêu chí mục 3 với báo cáo và artifact được dẫn ở phần kiểm thử và phạm vi provider/môi trường được ghi trong report. Mốc kiểm riêng thành phần, tích hợp và xác nhận người phụ trách được theo dõi riêng trong [kế hoạch](README.md). Trạng thái của một lần kiểm lịch sử được giữ theo phiên bản của lần đó.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| `v0.1`–`v0.4` | 11–14/11/2026 | Khởi tạo đặc tả rule engine, review workflow và đối chiếu schema `04` §4.7 / OpenAPI. |
| `v1.0` | 18/11/2026 | Chuẩn hóa văn phong tiếng Việt, đồng bộ ngưỡng `HIGH_FREQUENCY` (`> 5` lệnh trong `600s` theo `DEC-TRF-009`), thứ tự ghi audit `C2` (`DEC-TRF-007`) và chuỗi migration `V10` (`DEC-COM-001`). |

| Ngày | Thay đổi cấu trúc |
|---|---|
| 13/12/2026 | Chuẩn hóa mục tiêu, nguồn/phụ thuộc, đầu việc/AC, đặc tả, kiểm chứng và điều kiện đóng theo cấu trúc task Transfer. Giữ nội dung và kết quả lịch sử. |

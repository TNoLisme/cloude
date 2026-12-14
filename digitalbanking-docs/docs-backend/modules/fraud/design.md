# Module `fraud` — Thiết kế chi tiết

> **Dự án:** Digital Banking MVP
> **Mã tài liệu:** BE-MOD-FRAUD-DESIGN
> **Phiên bản / ngày:** 2.0 / 13/12/2026
> **Owner:** Thịnh
> **Trạng thái:** Thiết kế tổng hợp theo các quyết định và hợp đồng đã ghi. Mốc kiểm chứng tra theo task và revision.
> **Phối hợp:** Transfer, Identity, Admin, Common và các owner liên quan theo mục 1.2.

Nguồn chuẩn gồm SRS, Database, System architecture, API contracts, thiết kế chung và OpenAPI. [Kế hoạch task](tasks/README.md) theo dõi công việc, phụ thuộc và tiêu chí. [Chỉ mục module](README.md) dẫn tới các báo cáo.

## 1. Phạm vi & Truy vết Yêu cầu

### 1.1. Trách nhiệm

BR-035–037, FR-044–048, AC-026/027; Extension Advisory theo DEC-AI-04/05 và DESIGN-ADV-07.

| Nhóm yêu cầu | Thiết kế và tiêu chí cần đối chiếu |
|---|---|
| Phạm vi và owner | §1–2, tác nhân, public API và dữ liệu do module sở hữu |
| Dữ liệu và API | §3–4, ràng buộc, quyền, đầu vào/đầu ra và lỗi |
| Hành trình và khi lỗi | §5–6, transaction, side effect và bảo vệ dữ liệu |
| Điều kiện chấp nhận | §7 và mã đầu việc trong từng task |

### 1.2. Ranh giới và phụ thuộc

| Module / bên phối hợp | Trách nhiệm và hợp đồng |
|---|---|
| Transfer | Sở hữu intent và projection lịch sử; gọi đánh giá T2 dưới guard và áp dụng kết quả trước tiền. Kiểm quyền và tổng hợp dữ kiện nháp trước gọi Advisory. |
| Identity và Admin | Cấp principal/quyền. Operations thẩm định cờ; Admin/Auditor đọc theo quyền. |
| Audit | C2 tạo cờ ở pha cuối T2; C2 review cùng transaction quyết định. Common cung cấp context/lỗi/thời gian. |
| FE và SystemOne | FE hiển thị kết quả đúng nháp. Provider nhận aggregate được phép và trả điểm theo contract. |

### 1.3. Hiện trạng và phần tái sử dụng

Tái sử dụng contract và primitive Common hiện có. Đặc tả task giữ các chi tiết port, persistence và cấu hình. Các số test và trạng thái candidate thuộc lượt chạy ghi trong từng report; báo cáo tích hợp được dẫn trong README và kế hoạch task.

### 1.4. Quyết định và phạm vi kiểm chứng

T2 đánh giá sau account/limit locks và trước ghi nợ/ghi có. Rule mặc định tạo cờ rồi tiếp tục. ALLOW có thể có cờ. Operations hậu kiểm trên cờ, BLOCK hậu kiểm giữ nguyên giao dịch đã hoàn tất. Advisory diễn ra khi nhập nháp, không giữ transaction DB lúc gọi SystemOne.

Khi đối chiếu tiêu chí, đọc cả môi trường và revision. Các hành trình trên web triển khai, diễn tập lỗi và xác nhận owner phải có bằng chứng tương ứng. Những phần lịch sử được ghi theo mốc để tra được lý do thay đổi.

## 2. Thiết kế Class & Hợp đồng Interface

| Thành phần | Trách nhiệm |
|---|---|
| FraudEvaluation / JdbcFraudEvaluation | Đọc facts/projection, chọn rule có hiệu lực và đánh giá trong T2. |
| FraudReviewService / FraudPersistencePort | Điều phối khóa cờ, chuyển trạng thái và ghi audit quyết định. |
| PreTransferAdvisory | Public API cho đánh giá nháp theo capability, rule và provider. |
| Transfer-owned projections | Cấp facts read-only theo ownership, window và completeness; giữ hướng phụ thuộc theo hợp đồng. |

Các module trao đổi qua public API/DTO của provider. Phụ thuộc và transaction của operation tuân theo [Modules contract](../../../docs-common/design/05.%20Modules%20contract.md). Các entity/repository thuộc module sở hữu dữ liệu.

## 3. Chi tiết Bảng Dữ liệu & SQL/Locking

Fraud sở hữu fraud_rule_config và fraud_flag. Advisory có cấu hình, policy và trace V34–V40. V39 cung cấp projection Transfer-owned transfer_advisory_reference cho truy vấn liên kết; quyền DML bị thu hồi.

Schema đầy đủ, kiểu và ràng buộc được đối chiếu với [Database design](../../../docs-common/04.%20Database%20design%20%26%20analysis.md). Các phép đếm hoặc đọc projection tuân cùng mốc thời gian và completeness của contract.


### Mô hình Dữ liệu, Ranh giới Giao dịch `T2` và Chính sách Cô lập Lỗi

#### 4.1. Cấu trúc Bảng theo canonical migrations (`V15`, seed/config `V21`, policy update `V27`)

- **`banking.fraud_rule_config`:**
  - Khóa chính tổ hợp `(rule_code, version)` (`FraudRuleConfigId`), `rule_type IN ('LARGE_VALUE','HIGH_FREQUENCY','UNUSUAL_PATTERN')`, `threshold_amount`, `threshold_count`, `window_seconds`, `severity IN ('LOW','MEDIUM','HIGH','CRITICAL')`, `enabled`, `effective_from`, `effective_to`, `created_by`, `approved_by`, `created_at`.
- **`banking.fraud_flag`:**
  - Khóa chính `flag_id BIGINT IDENTITY`, `transfer_id`, khóa ngoại tổ hợp `(rule_code, rule_version)`, `severity`, `status IN ('OPEN','UNDER_REVIEW','ALLOWED','BLOCKED','CLOSED')`, `matched_value JSONB` (cho phép NULL theo schema), `reviewed_by`, `reviewed_at`, `decision IN ('ALLOW','BLOCK','ESCALATE','CLOSE')`, `notes VARCHAR(500)`, `correlation_id`, `created_at`.
  - Ràng buộc duy nhất: `UNIQUE (transfer_id, rule_code, rule_version)`.

#### 4.2. Thực thi trong `T2`, Savepoint Fail-Open và Kiểm toán `C2` (`DEC-TRF-007`)

1. Bước đánh giá gian lận chạy đồng bộ trong `T2` sau khi đã giữ `Customer Guard`, khóa dòng `transfer`, khóa hai tài khoản (`account_id ASC`) và khóa `limit_usage`, nhưng trước bước ghi nợ/ghi có tài khoản.
2. **Cô lập lỗi có điều kiện:** JDBC savepoint khôi phục các lỗi thuộc diện phục hồi, phát log/metric `FRAUD_ENGINE_ERROR` và trả `ENGINE_ERROR`. Lỗi constraint, contention, cancellation, connection, cấu hình chồng lấn hoặc transaction rollback-only không mặc định bị bỏ qua; xem [thiết kế Fraud §8](../../../docs-common/design/03.%20fraud-detection-rules.md).
3. **Ghi kiểm toán `C2` cuối giao dịch `T2` (`DEC-TRF-007`):** Đối với các cờ `fraud_flag` hợp lệ được giữ lại sau savepoint, sau khi toàn bộ thay đổi nghiệp vụ của `T2` đã `flush`, `transfer` gọi `AuditModuleApi.recordInTransaction` (`MANDATORY`) tuần tự cho từng sự kiện `FRAUD_FLAG_CREATED` (`C2`) theo `flag_id ASC` trước khi ghi sự kiện `TRANSFER_COMPLETED`/`FAILED` (`C1`). Lỗi ghi audit `C2` bắt buộc fail-closed (rollback toàn bộ `T2`).

---

## 4. Chi tiết Endpoint REST & Xử lý Lỗi

GET /api/v1/fraud-flags và POST /api/v1/fraud-flags/{id}/review theo API §8.7. POST /api/v1/transfer-risk-assessment theo API §8.3.3. Staff đọc trace với FRAUD_READ/FRAUD_REVIEW, customer nhận response nháp theo capability.

Payload, nullability, HTTP status và mã lỗi đối chiếu [API contracts](../../../docs-common/07.%20API%20contracts.md) và [OpenAPI](../../../openapi/digital-banking-v1.yaml). Actor đến từ principal đã xác thực. Mã lỗi và Problem dùng hạ tầng Common.


### Hợp đồng REST API & Thẩm định Cờ Gian lận (`07` §8.7)

| Endpoint | Quyền truy cập (`DEC-ID-001`) | Hành vi & Hợp đồng |
|---|---|---|
| `GET /api/v1/fraud-flags` (`API-FRD-01`) | `OPERATIONS` (`FRAUD_REVIEW`), `ADMIN` / `AUDITOR` (`FRAUD_READ`) | Tra cứu danh sách cờ cảnh báo theo `status`, `severity`, `ruleCode`, `reference`, `customerId`, `from`–`to`, phân trang `PageResponse<FraudFlag>`. |
| `POST /api/v1/fraud-flags/{id}/review` (`API-FRD-02`) | Chỉ **`OPERATIONS`** (`FRAUD_REVIEW`) | Body `ReviewFraudFlagRequest` gồm `decision` (bắt buộc: `ALLOW`, `BLOCK`, `ESCALATE`, `CLOSE`) và `notes` (tùy chọn, tối đa 500 ký tự). Khóa dòng `FOR UPDATE NOWAIT`, chuyển trạng thái (`ALLOW -> ALLOWED`, `BLOCK -> BLOCKED`, `ESCALATE -> UNDER_REVIEW`, `CLOSE -> CLOSED`) và ghi audit `FRAUD_FLAG_REVIEWED` (`C2`). Nếu cờ đã ở trạng thái kết thúc hoặc đang bị khóa bởi người duyệt khác, trả về `409 FRAUD_FLAG_ALREADY_CLOSED`. |

---

### Contract và tương thích

- OpenAPI1.9.0; endpoint vẫn `POST /api/v1/transfer-risk-assessment`.
- FE hiện gửi `X-Advisory-Capability: scenarios-v4` và `includeClassifier=true`.
- Response khách v4 đúng sáu trường: `status`, `warningLevel`, `reasons`, `correlationId`, `caseCode`, `questionCode`. `decisionSource`/score/threshold/model thuộc staff trace, không thuộc response khách.
- Baseline/v1/v2/v3 giữ semantics riêng. V2/v3 chỉ cho SystemOne bổ sung recommendation vào warning rule; v3 thêm burst không case/question. Không dùng response/validator v4 cho client cũ.
- V4 là JSON cuối, không streaming rule sớm. Rời review/đổi nháp phải abort hoặc bỏ kết quả cũ.

Nguồn ngữ nghĩa: [API contracts](../../../docs-common/07.%20API%20contracts.md), [design advisory](../../../docs-common/design/06.%20transfer-advisory.md), [OpenAPI](../../../openapi/digital-banking-v1.yaml).

## 5. Luồng Xử lý & Ranh giới Giao dịch

T2 đánh giá sau account/limit locks và trước ghi nợ/ghi có. Rule mặc định tạo cờ rồi tiếp tục. ALLOW có thể có cờ. Operations hậu kiểm trên cờ, BLOCK hậu kiểm giữ nguyên giao dịch đã hoàn tất. Advisory diễn ra khi nhập nháp, không giữ transaction DB lúc gọi SystemOne.


### Hợp đồng Giao tiếp Nội bộ & Bộ Quy tắc Chuẩn (`DEC-TRF-009`)

#### 3.1. Hợp đồng Port đánh giá trong `T2`

```java
public interface FraudEvaluation {
    void verifyReady();
    Decision evaluateTransfer(Facts facts);
}
```

`Facts` gồm `transferId`, `customerId`, `sourceId`, `destinationId`, `amount`, `currency`, `terminalAt`, `correlationId`. Bộ đánh giá đếm lịch sử intent qua projection của Transfer.

#### 3.2. Danh mục Quy tắc Gian lận Chuẩn (`DEC-TRF-009`)

| Quy tắc (`rule_type`) | Điều kiện kích hoạt chuẩn | Hành vi trong MVP |
|---|---|---|
| `LARGE_VALUE` | Giá trị giao dịch `amount >= threshold_amount`; mặc định sản phẩm `50.000.000,00 VND` theo DEC-AUDIT-001 ngày 03/12/2026 và SRS §2.13.5. | Mặc định severity HIGH, gắn cờ `fraud_flag (status = 'OPEN')` và tiếp tục. Theo ràng buộc V21, auto-block chỉ được cấu hình cho `UNUSUAL_PATTERN`, không cho `LARGE_VALUE`. |
| `HIGH_FREQUENCY` | Số lượng lệnh chuyển tiền (`transfer` intent đã commit `T1`) của cùng khách hàng trong cửa sổ trượt `window_seconds = 600` giây (10 phút) **lớn hơn `threshold_count = 5`** (tức từ lệnh thứ `6` trở đi trong 10 phút — `DEC-TRF-009`, `04` §4.7.1). Các yêu cầu phát lại (`isReplay = true`) bị loại trừ. | Gắn cờ `fraud_flag (status = 'OPEN')` và tiếp tục xử lý giao dịch. |
| `UNUSUAL_PATTERN` | Quy tắc mở rộng (`Should` trong `FR-047`). | Giữ ở trạng thái tắt mặc định (`disabled`) trong phạm vi MVP. |

V27 cập nhật seed V21 chưa bị sửa sang ngưỡng 50 triệu; giữ rule quản lý và lịch sử cờ. Ngưỡng và giao dịch có hạn mức được duyệt đã được kiểm tại [VP-16](../../../integration-e2e-audit/evidence/VP-16/2026-12-04-221521-1dd27fa/run.md). Step-up độc lập ở 10 triệu/lệnh hoặc tổng dự kiến ngày >20 triệu.

---

### Kiến trúc và dữ liệu

Transfer kiểm actor/ownership nguồn, resolve đích rồi lấy projections read-only tại cùng mốc T. Fraud public API `PreTransferAdvisory` sở hữu đánh giá scenario/provider; caller Transfer không phụ thuộc Fraud domain/config trực tiếp. Rule ưu tiên C5→C2→C3→C4→C1; burst toàn customer được xét theo capability. Không giữ DB transaction trong lúc gọi provider.

Provider nhận aggregate nguồn/đích, purpose tự khai, cùng chủ đã xác minh, case/reasons và pair/incoming/customer-wide facts. Không gửi tên, account/customer ID, số tài khoản, description, OTP/key hoặc raw history. C5 incoming facts nói về tiền vào tài khoản nguồn, khác recipient incoming của tài khoản đích.

| Nơi sử dụng | Dữ kiện và mục đích |
|---|---|
| Transfer và rule advisory trong backend | Xác minh quyền với tài khoản nguồn, xác định đích và tính các dữ kiện lịch sử theo phạm vi, thời gian và độ đầy đủ của từng rule. |
| SystemOne | Nhận dữ kiện đã tổng hợp, kết quả rule, case/reasons và các facts được phép; không nhận lịch sử giao dịch thô hoặc thông tin định danh liệt kê ở trên. |
| Fraud khi xử lý lệnh | Nhận facts của intent và dùng projection lịch sử intent để đánh giá rule Fraud trong T2. Đây là luồng khác với advisory khi khách đang xem nháp. |

Trong luồng được mô tả, cờ Fraud, quyết định review và bản ghi Audit cũ không được xác định là đầu vào trực tiếp của lần đánh giá SystemOne. Staff có quyền có thể tra trace advisory đã lưu; không suy ra màn hình review cờ luôn hiển thị trace. Trace được ghi best-effort nên không có trace không chứng minh khách chưa chuyển tiền.

Các case advisory được xét theo thứ tự C5 → C2 → C3 → C4 → C1 → burst và chỉ chọn tối đa một case; ví dụ nếu dữ kiện đồng thời thỏa C3 và C4, C3 được chọn trước. Kết quả hiển thị cuối vẫn phụ thuộc điểm provider hợp lệ hoặc rule fallback. Burst advisory có điều kiện và tập đếm riêng, không đồng nhất với rule HIGH_FREQUENCY đếm intent trong Fraud.

Version hiện tại: provider feature `internal-advisory-v4`, prompt `internal-advisory-v5`, scenario facts `scenario-facts-v2`, recipient activity `recipient-activity-v1`, rule policy `scenarios-qa-v1`. Các version độc lập, không gộp làm một.

#### Hoạt động người nhận

Phạm vi chỉ tài khoản đích R, không phải toàn bộ tài khoản cùng chủ. Chỉ COMPLETED/VND theo completed_at; không đếm ledger legs.

- W0=[T-24h,T).
- Wi=[T-(i+1)×24h,T-i×24h), i=1..30: tối đa31ngày lookback, không trùng W0.
- Current: external incoming/outgoing count, amount, distinct counterparty customers; same-owner incoming/outgoing counts tách riêng.
- Một cửa sổ nền chỉ hợp lệ khi biết opened_at và opened_at<=start(Wi). Cửa sổ đầy đủ không có activity vẫn giữ0.
- Có ít nhất7full windows: tính4median bằng BigDecimal và4ratio current/median, HALF_UP6decimal. Median0=>ratio null; thiếu nền=>median/ratio null.
- Không rõ owner/query lỗi=>unknown/completeness false, không ép0. Thiếu recipient activity không được xóa kết quả rule có sẵn.
- Không suy rằng khoản tiền vừa nhận chính là khoản đã chuyển tiếp; không thêm rule/case riêng từ dữ liệu này.

Snapshot tương ứng được lưu trong trace/admin. Khách không được xem lịch sử chi tiết của bên nhận.

### Timeout, cấu hình và vận hành

| Lớp | Giá trị hiện hành | Giới hạn |
|---|---|---|
| Provider |4s| min(configured timeout, budget còn lại) |
| Assessment backend |4500ms| Trừ query/enrichment/config/setup/reserve; không là hard deadline mọi pool wait |
| FE |5000ms| Abort/bỏ stale result; nếu không có response thì neutral fallback |
| Model fallback | Chung deadline | Không có thêm4s mỗi model |
| Capacity |2/instance, không chờ semaphore| Quá tải có thể UNAVAILABLE; chưa là load/SLA proof |

Spring Boot không tự đọc .env. Backend trực tiếp cần environment/property rõ ràng; Compose phải truyền biến vào service. QA scripts dùng credentials DPAPI/whitelist theo nguồn hiện có; không in .env hoặc container secret. Timeout override cần recreate đúng backend image, không chỉ restart mù quáng.

Không áp chuỗi mới lên DB QA cũ có Flyway history khác. Audit V1–V33 giữ nguyên; advisory V34–V38; V39 hiện là `transfer_advisory_reference` (read-only projection, revoke DML), V40 thêm dual threshold và trace columns. V32/worker binding trong run07/12 chỉ là lịch sử, không phải cơ chế hiện hành.


### Tình huống nghiệp vụ và quyết định liên quan

#### Khách đang nhập nháp

Khách có thể dừng lại kiểm tra người nhận trước khi xác nhận. Advisory chỉ đánh giá dữ kiện của bản nháp hiện tại. Khách có thể sửa, bỏ nháp hoặc tiếp tục. Xác nhận và OTP vẫn theo luồng Transfer. Bảng dưới mô tả kết quả khách nhìn thấy và nguồn quyết định lưu trong vết đánh giá.


Bộ rule C1–C5 và customer-wide burst cung cấp kết quả/facts cho SystemOne. Bộ rule không tự huấn luyện mô hình và không dùng thang điểm rule hoặc weighted fusion.

| Điều kiện | Kết quả khách hàng | Decision source trong trace |
|---|---|---|
| Provider SUCCESS, score >= red threshold | WARNING / RED | PROVIDER |
| Provider SUCCESS, yellow <= score < red | WARNING / YELLOW | PROVIDER |
| Provider SUCCESS, score < yellow | NO_WARNING / NONE; bỏ case/câu hỏi cảnh báo cũ | PROVIDER |
| Provider không có kết quả hợp lệ, rule WARNING | WARNING / YELLOW theo rule | RULE |
| Provider không có kết quả hợp lệ, rule NO_WARNING | NO_WARNING / NONE | RULE |
| Rule thiếu dữ liệu hoặc không khả dụng và không có provider hợp lệ | Giữ INSUFFICIENT_HISTORY hoặc UNAVAILABLE, level NONE | NONE |

**Quyết định và đánh đổi.** Theo DEC-AI-04, khách nhận một mức cảnh báo cho mỗi bản nháp. Khi SystemOne trả điểm hợp lệ, mức cuối dựa trên điểm đó. Ví dụ, nếu quy tắc phát hiện dấu hiệu bất thường nhưng điểm dưới 0,70, khách sẽ không thấy lời nhắc của quy tắc. Ngược lại, điểm cao có thể làm xuất hiện cảnh báo chung ngay cả khi chưa có tình huống C1–C5 tương ứng. Khi dịch vụ thiếu điểm hợp lệ, hệ thống vẫn có thể nhắc khách dựa trên quy tắc. [Quyết định DEC-AI-04](../../../../DECISIONS.md#dec-ai-04--provider-led-two-tier-warning-với-rule-input--fallback-08122026)

Cấu hình QA v2 dùng ngưỡng vàng 0,70 và đỏ 0,90. Các ca biên với dịch vụ chấm điểm mô phỏng kiểm việc chọn màu và xử lý lỗi. Muốn kết luận cách chọn này giảm cảnh báo nhầm hoặc đo nguy cơ bỏ sót, cần đối chiếu với dữ liệu có nhãn độc lập. Hai ngưỡng hiện tại chưa được hiệu chuẩn. [Báo cáo tích hợp, kết quả theo tình huống](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md#kết-quả-theo-case)

Hệ thống đọc ngưỡng theo phiên bản và thời điểm hiệu lực của cấu hình. Khi cấu hình thiếu, chồng lấn hoặc sai, hệ thống không tự dùng ngưỡng 0. Với nháp thiếu trung vị lịch sử tài khoản nguồn hoặc có kết quả quy tắc UNAVAILABLE, hệ thống bỏ qua bước gọi SystemOne.

C2/C5 tối đa một câu hỏi khi cảnh báo tương ứng được hiển thị. Đáp án chỉ ở FE, không gửi provider/audit/hash. Khách không thấy score, model, timeout hoặc nguồn fallback. Confirm không bị assessment khóa; advisory không quyết định OTP/limit/settlement/ledger.


#### Hệ thống đã tiếp nhận lệnh

Khách nhập thông tin chuyển tiền và thực hiện xác thực bổ sung nếu được yêu cầu. Chỉ sau khi kiểm tra cần thiết và T1 commit, hệ thống mới có intent `PENDING`; bản nháp hoặc response yêu cầu OTP tự nó không tạo intent cho request đó. T2 gọi Fraud đồng bộ sau các bước khóa cần thiết và trước ghi nợ, ghi có. Sau đó T2 tiếp tục xử lý hoặc từ chối, và commit kết quả `COMPLETED` hoặc `FAILED`; nếu T2 rollback thì intent có thể vẫn `PENDING` tại thời điểm đó.

Rule tần suất mặc định đếm intent đã commit T1 của cùng khách trong cửa sổ trượt 600 giây, gồm intent hiện tại và các trạng thái đủ điều kiện theo contract. Đủ năm intent vẫn chưa vượt ngưỡng; intent thứ sáu có thể tạo cờ kể cả khi từng khoản đều nhỏ. Đây là cửa sổ trượt, không reset theo từng khối 10 phút cố định. Ngưỡng 5 là cấu hình nghiệp vụ của đồ án, không phải kết quả chứng minh tối ưu so với 2 hoặc 3; ngưỡng thấp hơn có thể tạo nhiều cờ cho hành vi bình thường, ngưỡng cao hơn có thể bỏ qua một số hành vi đáng ngờ. LARGE_VALUE và HIGH_FREQUENCY có thể cùng tạo cờ khi cùng thỏa điều kiện.

Với cùng actor, key và payload, yêu cầu đã hoàn tất được phát lại kết quả cũ, không tạo intent mới; yêu cầu đang xử lý trả `409 IDEMPOTENCY_IN_PROGRESS`. Một key mới có thể tạo intent mới: không phải mọi lần bấm lại đều tự được nhận diện là cùng lệnh. Cờ lưu phiên bản rule để Operations truy vết điều kiện tạo cờ.

Fraud trả `ALLOW`, `BLOCK` hoặc `ENGINE_ERROR` cho Transfer. `ALLOW` vẫn có thể đi kèm cờ `OPEN`; rule chặn tự động phụ thuộc cấu hình hợp lệ. Lỗi engine chỉ được bỏ qua khi savepoint khôi phục an toàn; lỗi transaction hoặc audit bắt buộc không được mặc định bỏ qua và có thể làm rollback T2.

#### Nhân viên xử lý cờ

Operations xem dữ kiện và chọn quyết định trên cờ. Quyết định, người thực hiện và nhật ký Audit được lưu cùng transaction; Audit ghi dấu vết chứ không tự quyết định thay nhân viên.

| Quyết định | Trạng thái cờ và ý nghĩa |
|---|---|
| `ALLOW` | `ALLOWED`: ghi nhận nhân viên cho phép sau xem xét; không phải bảo đảm tuyệt đối giao dịch an toàn. |
| `BLOCK` | `BLOCKED`: ghi nhận quyết định chặn trên cờ; không tự khóa tài khoản, thu hồi tiền hoặc đảo giao dịch đã hoàn tất. |
| `ESCALATE` | `UNDER_REVIEW`: ghi nhận cần tiếp tục xem xét; không mặc định đã tự phân công cho một người cụ thể. |
| `CLOSE` | `CLOSED`: kết thúc xử lý cờ; không tự chứng minh giao dịch hợp lệ hay đã hoàn tiền. |

Các quyết định giúp theo dõi kết quả xem xét và truy vết trách nhiệm. Phân công nhân sự, phong tỏa tài khoản hoặc xử lý tiền sau hậu kiểm là nghiệp vụ riêng ngoài phạm vi quyết định trạng thái cờ hiện tại.

| Tiêu chí | Nguồn quy định | Nơi đối chiếu kết quả |
|---|---|---|
| 4, 5, 6 intent cho lần lượt 0, 0, 1 cờ tần suất | [Thiết kế Fraud §6.3](../../../docs-common/design/03.%20fraud-detection-rules.md), SRS FR-044–048 | [BE-INT-07, dòng INT07-01](../../workofteam/integration%20modules/BE-INT-07-verification.md) |
| Operations thẩm định theo trạng thái cờ và ghi audit | [Thiết kế Fraud §7](../../../docs-common/design/03.%20fraud-detection-rules.md) | [VP-17, kiểm luồng review](../../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md) |
| Nháp C1–C5, burst và các mức cảnh báo | [Ma trận Advisory](../../../docs-common/design/07.%20transfer-advisory-scenarios-acceptance.md) | [Báo cáo ngày 09/12, bảng theo case và môi trường](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md) |

## 6. Sự kiện Kiểm toán, Security & Metrics

Giữ dữ kiện matched_value theo allowlist. C2 tạo cờ được Transfer ghi theo flag ID tăng trước C1 kết quả tiền. Lỗi engine chỉ tiếp tục khi savepoint phục hồi an toàn; lỗi C1/C2 làm rollback T2. Trace Advisory best-effort có quyền đọc riêng và không thay audit bắt buộc.


### Trace, RBAC và giới hạn

Trace lưu kết quả rule/provider, facts/completeness, policy/threshold versions, model/prompt, timing, warning level và decision source. App không có API sửa đánh giá.

Transfer lưu advisory draft metadata tại T1; staff query resolve liên kết qua Transfer-owned read-only projection và exact binding. Không dùng lại worker link/update/bảng binding cũ. Trace enqueue vẫn best-effort; thiếu trace/link không chứng minh khách chưa chuyển tiền. Related passes chỉ là các record đã lưu, không bảo đảm đúng hai lượt.

Staff cần FRAUD_READ/FRAUD_REVIEW; customer bị403. Retention/purge, production rollout và owner review chưa tự được đóng bởi quyền triển khai QA.

## 7. Kịch bản Kiểm thử Module

| Đầu việc | Tình huống / oracle | Bằng chứng cần mở |
|---|---|---|
| FRD-01.1 | 4/5/6 intent, biên thời gian, replay, rule version | BE-INT-07 INT07-01 |
| FRD-01.2 | Savepoint engine, Audit C2/C1 lỗi | BE-INT-07 INT07-04 |
| FRD-01.3 | BLOCK/review, quyền, terminal và tiền trước/sau | VP-17 |
| AI-05.1–3 | C1–C5/burst, điểm biên và fallback, stale nháp và trace | Chỉ mục Advisory và báo cáo 09/12 |

[Danh sách task và report](tasks/README.md) dẫn tới đúng artifact. Kết quả kiểm độc lập, tích hợp PostgreSQL và browser được ghi theo phạm vi riêng.

## Change Log

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| 2.0 | 13/12/2026 | Viết lại thiết kế theo phạm vi/truy vết, interface, dữ liệu, endpoint, luồng transaction, bảo mật và kịch bản kiểm thử của mẫu Transfer. |

# BE-AI-05 — Transfer Advisory: thiết kế hiện hành và mức kiểm chứng

> **Dự án / mã:** Digital Banking MVP / BE-AI-05
> **Phiên bản / ngày:** 2.0 draft / 09/12/2026
> **Trạng thái:** Thiết kế Advisory v4 theo DEC-AI-04/05. Phạm vi kiểm chứng được ghi trong chỉ mục bằng chứng BE-AI.
> **Owner / reviewer:** Fraud/Transfer theo phân công dự án; review chuyên môn chưa hoàn tất

Ngày cập nhật: 12/12/2026 (đối chiếu docs). Phạm vi Extension QA, không phải nghiệm thu production. Mốc run-01…06 dùng HEAD `6503c165` + working tree chưa commit; report tích hợp 09/12 có revision riêng. Không suy source/runtime hiện tại từ HEAD lịch sử. Quyết định ngữ nghĩa: DEC-AI-04/05.

Nguồn ngữ nghĩa chung là [DESIGN-ADV-06](../../../../docs-common/design/06.%20transfer-advisory.md) và [API §8.3.3.4](../../../../docs-common/07.%20API%20contracts.md#8334-capability-scenarios-v4--provider-led-level-và-rule-fallback). Tài liệu này mô tả hiện thực backend và mức kiểm chứng; đọc [chỉ mục evidence](evidence/BE-AI-verification-index.md) cho lịch sử, revision và kết quả từng lượt. [BE-AI-07](../demo/BE-AI-07-cases-and-demo.md) giải thích từng case/công thức/copy và cách tạo phiên demo. Không dùng mô tả v2/v3 hoặc DB QA cũ để kết luận trạng thái v4.

Quy tắc chọn mức cảnh báo và ý nghĩa với khách nằm trong [thiết kế nghiệp vụ](../design.md). Các lượt kiểm và giới hạn môi trường nằm trong [chỉ mục bằng chứng](evidence/BE-AI-verification-index.md).


## 1. Mục tiêu và phạm vi

Cảnh báo nháp Rule và SystemOne. Chỉ đọc lịch sử được phép theo mốc thời gian thống nhất, phân biệt thiếu dữ liệu với giá trị 0. Rule C1–C5 và burst theo đúng phiên bản chính sách.

Phạm vi yêu cầu của task là Extension theo DEC-AI-04/05; ma trận DESIGN-ADV-07. Thiết kế toàn module nằm ở [design.md](../design.md), thứ tự phụ thuộc và tiêu chí theo dõi tại [kế hoạch task](README.md).

## 2. Nguồn và phụ thuộc

Nguồn cần đối chiếu gồm SRS, Database, API contracts, thiết kế liên quan trong docs-common và OpenAPI. Các mã quyết định cụ thể được giữ trong nguồn tham chiếu đầu tài liệu và phần đặc tả của task. Khi nguồn mâu thuẫn, ghi lại mục bị ảnh hưởng để owner phân xử trước khi thay đổi hành vi.

| Phụ thuộc | Hợp đồng và trách nhiệm |
|---|---|
| Module phối hợp | Transfer kiểm quyền/ownership và cung cấp projection; Fraud đánh giá; FE hiển thị theo capability; SystemOne nhận aggregate; staff đọc trace theo quyền. |
| Common | Dùng context, lỗi an toàn, cấu hình và các primitive đã có. |
| QA và owner liên quan | Đối chiếu cùng vector với provider thật và lưu revision/môi trường của từng lượt. |

## 3. Đầu việc và tiêu chí nghiệm thu

Các mã dưới đây là mã truy vết tài liệu bổ sung ngày 13/12/2026. Chúng nhóm lại yêu cầu đã có để đối chiếu; kết quả lịch sử vẫn gắn với tên test trong báo cáo gốc.

| ID | Công việc | Đầu ra và điều kiện nghiệm thu |
|---|---|---|
| AI-05.1 | Dữ kiện và kết quả rule | Chỉ đọc lịch sử được phép theo mốc thời gian thống nhất, phân biệt thiếu dữ liệu với giá trị 0. Rule C1–C5 và burst theo đúng phiên bản chính sách. |
| AI-05.2 | Kết hợp provider và tương thích | Điểm hợp lệ chọn NONE/YELLOW/RED theo cấu hình. Thiếu điểm hợp lệ dùng kết quả rule. Thiếu điều kiện gọi phải bỏ provider. Response v4 và client cũ giữ contract riêng. |
| AI-05.3 | Giải thích và bảo vệ dữ liệu | Customer chỉ nhận sáu trường v4. Trace best-effort, staff đọc theo quyền. Đổi nháp phải bỏ kết quả cũ; Confirm và OTP hoạt động theo Transfer. |

<a id="contract-và-tương-thích"></a>

## 4. Contract và tương thích

- OpenAPI1.9.0; endpoint vẫn `POST /api/v1/transfer-risk-assessment`.
- FE hiện gửi `X-Advisory-Capability: scenarios-v4` và `includeClassifier=true`.
- Response khách v4 đúng sáu trường: `status`, `warningLevel`, `reasons`, `correlationId`, `caseCode`, `questionCode`. `decisionSource`/score/threshold/model thuộc staff trace, không thuộc response khách.
- Baseline/v1/v2/v3 giữ semantics riêng. V2/v3 chỉ cho SystemOne bổ sung recommendation vào warning rule; v3 thêm burst không case/question. Không dùng response/validator v4 cho client cũ.
- V4 là JSON cuối, không streaming rule sớm. Rời review/đổi nháp phải abort hoặc bỏ kết quả cũ.

Nguồn ngữ nghĩa: [API contracts](../../../../docs-common/07.%20API%20contracts.md), [design advisory](../../../../docs-common/design/06.%20transfer-advisory.md), [OpenAPI](../../../../openapi/digital-banking-v1.yaml).

<a id="kiến-trúc-và-dữ-liệu"></a>

## 5. Kiến trúc và dữ liệu

Transfer kiểm actor/ownership nguồn, resolve đích rồi lấy projections read-only tại cùng mốc T. Fraud public API `PreTransferAdvisory` sở hữu đánh giá scenario/provider; caller Transfer không phụ thuộc Fraud domain/config trực tiếp. Rule ưu tiên C5→C2→C3→C4→C1; burst toàn customer được xét theo capability. Không giữ DB transaction trong lúc gọi provider.

Provider nhận aggregate nguồn/đích, purpose tự khai, cùng chủ đã xác minh, case/reasons và pair/incoming/customer-wide facts. Không gửi tên, account/customer ID, số tài khoản, description, OTP/key hoặc raw history. C5 incoming facts nói về tiền vào tài khoản nguồn, khác recipient incoming của tài khoản đích.

Version hiện tại: provider feature `internal-advisory-v4`, prompt `internal-advisory-v5`, scenario facts `scenario-facts-v2`, recipient activity `recipient-activity-v1`, rule policy `scenarios-qa-v1`. Các version độc lập, không gộp làm một.

### Hoạt động người nhận

Phạm vi chỉ tài khoản đích R, không phải toàn bộ tài khoản cùng chủ. Chỉ COMPLETED/VND theo completed_at; không đếm ledger legs.

- W0=[T-24h,T).
- Wi=[T-(i+1)×24h,T-i×24h), i=1..30: tối đa31ngày lookback, không trùng W0.
- Current: external incoming/outgoing count, amount, distinct counterparty customers; same-owner incoming/outgoing counts tách riêng.
- Một cửa sổ nền chỉ hợp lệ khi biết opened_at và opened_at<=start(Wi). Cửa sổ đầy đủ không có activity vẫn giữ0.
- Có ít nhất7full windows: tính4median bằng BigDecimal và4ratio current/median, HALF_UP6decimal. Median0=>ratio null; thiếu nền=>median/ratio null.
- Không rõ owner/query lỗi=>unknown/completeness false, không ép0. Thiếu recipient activity không được xóa kết quả rule có sẵn.
- Không suy rằng khoản tiền vừa nhận chính là khoản đã chuyển tiếp; không thêm rule/case riêng từ dữ liệu này.

Snapshot tương ứng được lưu trong trace/admin. Khách không được xem lịch sử chi tiết của bên nhận.

<a id="timeout-cấu-hình-và-vận-hành"></a>

## 6. Timeout, cấu hình và vận hành

| Lớp | Giá trị hiện hành | Giới hạn |
|---|---|---|
| Provider |4s| min(configured timeout, budget còn lại) |
| Assessment backend |4500ms| Trừ query/enrichment/config/setup/reserve; không là hard deadline mọi pool wait |
| FE |5000ms| Abort/bỏ stale result; nếu không có response thì neutral fallback |
| Model fallback | Chung deadline | Không có thêm4s mỗi model |
| Capacity |2/instance, không chờ semaphore| Quá tải có thể UNAVAILABLE; chưa là load/SLA proof |

Spring Boot không tự đọc .env. Backend trực tiếp cần environment/property rõ ràng; Compose phải truyền biến vào service. QA scripts dùng credentials DPAPI/whitelist theo nguồn hiện có; không in .env hoặc container secret. Timeout override cần recreate đúng backend image, không chỉ restart mù quáng.

Không áp chuỗi mới lên DB QA cũ có Flyway history khác. Audit V1–V33 giữ nguyên; advisory V34–V38; V39 hiện là `transfer_advisory_reference` (read-only projection, revoke DML), V40 thêm dual threshold và trace columns. V32/worker binding trong run07/12 chỉ là lịch sử, không phải cơ chế hiện hành.

<a id="trace-rbac-và-giới-hạn"></a>

## 7. Trace, RBAC và giới hạn

Trace lưu kết quả rule/provider, facts/completeness, policy/threshold versions, model/prompt, timing, warning level và decision source. App không có API sửa đánh giá.

Transfer lưu advisory draft metadata tại T1; staff query resolve liên kết qua Transfer-owned read-only projection và exact binding. Không dùng lại worker link/update/bảng binding cũ. Trace enqueue vẫn best-effort; thiếu trace/link không chứng minh khách chưa chuyển tiền. Related passes chỉ là các record đã lưu, không bảo đảm đúng hai lượt.

Staff cần FRAUD_READ/FRAUD_REVIEW; customer bị403. Retention/purge, production rollout và owner review chưa tự được đóng bởi quyền triển khai QA.

## 8. Kế hoạch kiểm thử và bằng chứng

| Đầu việc | Tình huống cần đối chiếu | Oracle |
|---|---|---|
| AI-05.1 | Dữ kiện và kết quả rule ở luồng thành công, biên và khi lỗi | Chỉ đọc lịch sử được phép theo mốc thời gian thống nhất, phân biệt thiếu dữ liệu với giá trị 0. Rule C1–C5 và burst theo đúng phiên bản chính sách. |
| AI-05.2 | Kết hợp provider và tương thích ở luồng thành công, biên và khi lỗi | Điểm hợp lệ chọn NONE/YELLOW/RED theo cấu hình. Thiếu điểm hợp lệ dùng kết quả rule. Thiếu điều kiện gọi phải bỏ provider. Response v4 và client cũ giữ contract riêng. |
| AI-05.3 | Giải thích và bảo vệ dữ liệu ở luồng thành công, biên và khi lỗi | Customer chỉ nhận sáu trường v4. Trace best-effort, staff đọc theo quyền. Đổi nháp phải bỏ kết quả cũ; Confirm và OTP hoạt động theo Transfer. |

Báo cáo và artifact được dẫn tại [bằng chứng của task](evidence/BE-AI-verification-index.md). Test độc lập kiểm contract/mapping và hành vi thành phần. Kiểm transaction, khóa và dữ liệu liên module phải đối chiếu PostgreSQL cùng provider thật. Mỗi lượt ghi lệnh thực tế, revision, môi trường, expected, actual, artifact và giới hạn.

## 9. Phối hợp và điều kiện đóng

Đối chiếu từng tiêu chí mục 3 với báo cáo và artifact được dẫn ở phần kiểm thử và phạm vi provider/môi trường được ghi trong report. Mốc kiểm riêng thành phần, tích hợp và xác nhận người phụ trách được theo dõi riêng trong [kế hoạch](README.md). Trạng thái của một lần kiểm lịch sử được giữ theo phiên bản của lần đó.

## Change Log



| Ngày | Thay đổi cấu trúc |
|---|---|
| 13/12/2026 | Chuẩn hóa mục tiêu, nguồn/phụ thuộc, đầu việc/AC, đặc tả, kiểm chứng và điều kiện đóng theo cấu trúc task Transfer. Giữ nội dung và kết quả lịch sử. |

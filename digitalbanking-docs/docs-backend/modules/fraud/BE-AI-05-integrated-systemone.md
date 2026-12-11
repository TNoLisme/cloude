# BE-AI-05 — Transfer Advisory: thiết kế hiện hành và mức kiểm chứng

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

> **Dự án / mã:** Digital Banking MVP / BE-AI-05
> **Phiên bản / ngày:** 2.0 draft / 09/12/2026
> **Trạng thái:** Draft — chờ review; checks ngoài E2E đạt không thay nghiệm thu task cha
> **Owner / reviewer:** Fraud/Transfer theo phân công dự án; review chuyên môn chưa hoàn tất

Ngày cập nhật: 09/12/2026. Phạm vi Extension QA, không phải nghiệm thu production. Source: HEAD `6503c165` + working tree chưa commit; HEAD không đại diện toàn bộ source đã kiểm. Quyết định hiện hành: DEC-AI-04/05.

Nguồn ngữ nghĩa chung là [DESIGN-ADV-06](../../../docs-common/design/06.%20transfer-advisory.md) và [API §8.3.3.4](../../../docs-common/07.%20API%20contracts.md#8334-capability-scenarios-v4--provider-led-level-và-rule-fallback). Tài liệu này mô tả hiện thực backend và mức kiểm chứng; đọc [chỉ mục evidence](BE-AI-verification-index.md) cho lịch sử, revision và kết quả từng lượt. [BE-AI-07](BE-AI-07-cases-and-demo.md) giải thích từng case/công thức/copy và cách tạo phiên demo. Không dùng mô tả v2/v3 hoặc DB QA cũ để kết luận trạng thái v4.

## 1. Quyết định cảnh báo hiện tại

Rule C1–C5 và customer-wide burst cung cấp kết quả/facts cho SystemOne. Không có ML/training, thang điểm rule hoặc weighted fusion.

| Điều kiện | Kết quả khách hàng | Decision source trong trace |
|---|---|---|
| Provider SUCCESS, score >= red threshold | WARNING / RED | PROVIDER |
| Provider SUCCESS, yellow <= score < red | WARNING / YELLOW | PROVIDER |
| Provider SUCCESS, score < yellow | NO_WARNING / NONE; bỏ case/câu hỏi cảnh báo cũ | PROVIDER |
| Provider không có kết quả hợp lệ, rule WARNING | WARNING / YELLOW theo rule | RULE |
| Provider không có kết quả hợp lệ, rule NO_WARNING | NO_WARNING / NONE | RULE |
| Rule thiếu dữ liệu hoặc không khả dụng và không có provider hợp lệ | Giữ INSUFFICIENT_HISTORY hoặc UNAVAILABLE, level NONE | NONE |

Ngưỡng seed V40/config v2 là yellow0.700/red0.900, đọc từ `banking.advisory_config` theo version/effective time. Đây là tham số QA chưa hiệu chuẩn, không phải xác suất gian lận. Thiếu/overlap/invalid config không được thành ngưỡng0. Source hiện bỏ provider khi thiếu median nguồn hoặc rule UNAVAILABLE; không hứa SystemOne đánh giá được mọi nháp.

SystemOne có thể cảnh báo dù rule chưa chọn case; khi không có case thì dùng banner chung, không tự bịa C1–C5. Rule WARNING có thể bị thay bằng NO_WARNING khi provider SUCCESS dưới yellow; chỉ fallback rule nếu không có kết quả provider hợp lệ. Semantics này thay thế monotone OR/cross-check của các capability cũ.

C2/C5 tối đa một câu hỏi khi cảnh báo tương ứng được hiển thị. Đáp án chỉ ở FE, không gửi provider/audit/hash. Khách không thấy score, model, timeout hoặc nguồn fallback. Confirm không bị assessment khóa; advisory không quyết định OTP/limit/settlement/ledger.

## 2. Contract và tương thích

- OpenAPI1.9.0; endpoint vẫn `POST /api/v1/transfer-risk-assessment`.
- FE hiện gửi `X-Advisory-Capability: scenarios-v4` và `includeClassifier=true`.
- Response khách v4 đúng sáu trường: `status`, `warningLevel`, `reasons`, `correlationId`, `caseCode`, `questionCode`. `decisionSource`/score/threshold/model thuộc staff trace, không thuộc response khách.
- Baseline/v1/v2/v3 giữ semantics riêng. V2/v3 chỉ cho SystemOne bổ sung recommendation vào warning rule; v3 thêm burst không case/question. Không dùng response/validator v4 cho client cũ.
- V4 là JSON cuối, không streaming rule sớm. Rời review/đổi nháp phải abort hoặc bỏ kết quả cũ.

Nguồn ngữ nghĩa: [API contracts](../../../docs-common/07.%20API%20contracts.md), [design advisory](../../../docs-common/design/06.%20transfer-advisory.md), [OpenAPI](../../../openapi/digital-banking-v1.yaml).

## 3. Kiến trúc và dữ liệu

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

## 4. Timeout, cấu hình và vận hành

| Lớp | Giá trị hiện hành | Giới hạn |
|---|---|---|
| Provider |4s| min(configured timeout, budget còn lại) |
| Assessment backend |4500ms| Trừ query/enrichment/config/setup/reserve; không là hard deadline mọi pool wait |
| FE |5000ms| Abort/bỏ stale result; nếu không có response thì neutral fallback |
| Model fallback | Chung deadline | Không có thêm4s mỗi model |
| Capacity |2/instance, không chờ semaphore| Quá tải có thể UNAVAILABLE; chưa là load/SLA proof |

Spring Boot không tự đọc .env. Backend trực tiếp cần environment/property rõ ràng; Compose phải truyền biến vào service. QA scripts dùng credentials DPAPI/whitelist theo nguồn hiện có; không in .env hoặc container secret. Timeout override cần recreate đúng backend image, không chỉ restart mù quáng.

Không áp chuỗi mới lên DB QA cũ có Flyway history khác. Audit V1–V33 giữ nguyên; advisory V34–V38; V39 hiện là `transfer_advisory_reference` (read-only projection, revoke DML), V40 thêm dual threshold và trace columns. V32/worker binding trong run07/12 chỉ là lịch sử, không phải cơ chế hiện hành.

## 5. Trace, RBAC và giới hạn

Trace lưu kết quả rule/provider, facts/completeness, policy/threshold versions, model/prompt, timing, warning level và decision source. App không có API sửa đánh giá.

Transfer lưu advisory draft metadata tại T1; staff query resolve liên kết qua Transfer-owned read-only projection và exact binding. Không dùng lại worker link/update/bảng binding cũ. Trace enqueue vẫn best-effort; thiếu trace/link không chứng minh khách chưa chuyển tiền. Related passes chỉ là các record đã lưu, không bảo đảm đúng hai lượt.

Staff cần FRAUD_READ/FRAUD_REVIEW; customer bị403. Retention/purge, production rollout và owner review chưa tự được đóng bởi quyền triển khai QA.

## 6. Bằng chứng theo lượt chạy

Mốc checks ngoài E2E mới nhất là [run-06](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md): FE cuối 338 pass/2 live skip, các gate build/static và BE targeted đạt, combined live sau selector pass, demo DB mới kiểm C1/burst/C3/C4. Không phải kết quả browser. Các snapshot run-01…04 dưới đây được giữ theo revision để đối chiếu, không gọi run-04 là runtime active hiện tại.

[Run-04 API/FE](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-04-api-fe-integration.md) ghi:

- QA image `advisory-scenarios-qa-history-6503c165`, digest `sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca`, DB `advisory_scenarios_qa_20261209`, V39/V40 đã áp.
- 3combined assessment SUCCESS với score0.1303/0.1285/0.1242, đều NONE/PROVIDER.
- 2rule-only: C1 YELLOW và negative NONE; customer403, balance không đổi.
- 2FE combined lượt đầu qua customer/schema/trace/403 nhưng fail selector staff. Sau sửa, staff read-only rerun assessment3 pass; không phải combined end-to-end rerun mới.
- FE regression21/21 và checks mục tiêu đạt; không submit transfer.

Đây là kết quả tại mốc run-04, không phải health/source parity được kiểm lại khi đọc tài liệu. Metadata PostgreSQL có StartedAt thay đổi ngoài thao tác agent; run-04 ghi giới hạn cụ thể.

[Run-03 timeout sync](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-03-timeout-sync.md): binding/default/override tests, FE16/16 và hosted adapter SUCCESS3096ms tại4s. Lượt này còn dùng image/DB cũ trước deploy V40.

[Run-02 diagnosis](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-02-hosted-diagnosis.md): hai hosted request HTTP200/score hợp lệ. Lượt FAILED cũ chỉ có OptionalDouble rỗng nên nguyên nhân chưa xác định, không thể kết luận timeout.

Các test/gates v4 và recipient activity nằm trong [run-01](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-01.md). Không cộng các lượt/suite chồng nhau thành số test độc nhất.

## 7. Acceptance còn mở

User ngày 09/12 yêu cầu bàn giao code/docs/demo để commit cho người khác audit, để lại E2E. [Run-06](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md) bổ sung kết quả mới: test HTTP provider cục bộ qua adapter/Fraud/controller/JSON/trace, tests PostgreSQL và combined live FE→BE→staff sau sửa selector; demo seed mới kiểm C1/burst/C3/C4. Các mức chứng minh này không thay thế browser hoặc money-flow E2E. Không còn xem run-04 là lượt mới nhất.

Mốc bàn giao ngoài E2E: checks FE cuối 338 pass/2 live skip, lint/type/API/format/build đạt; BE targeted và demo wrapper đạt. Code/docs/demo sẵn sàng để review/stage/commit cho audit. Full FE có lượt fail timeout trước đó khi chạy đồng thời; đã giữ lịch sử và rerun cuối đạt, không tăng timeout để che lỗi. Runtime active là DB demo từ manifest, không mặc định DB run-04.

| Gate | Còn thiếu |
|---|---|
| Provider levels | Local HTTP adapter→Fraud→controller/trace và FE component đã kiểm; browser/full bank HTTP tại biên thuộc E2E còn lại, không ép điểm hosted |
| Provider failure | Local HTTP timeout/HTTP_ERROR/invalid qua adapter→controller đã kiểm; deployed failure injection/full journey còn cho E2E |
| Combined live | Rerun sau selector đã PASS trong run-06; vẫn không phải native browser |
| Browser | Native cookie/CORS, pending confirm, stale/back/reset, staff route và các case phù hợp |
| Money flow | Giao dịch mới/OTP nếu cần, trace reference, history, replay/conflict và ledger/audit trên revision này |
| Performance | Assessment/recipient queries/new transfer/replay có đối chứng, không gọi vài mẫu là p95/SLA |
| Demo | Script phiên mới/seed chính thức và C1/burst/C3/C4 đã kiểm; C2/C5 transfer journey cần người kiểm chạy E2E theo guide |
| Release | Threshold chưa hiệu chuẩn; privacy/retention/owner/production review chưa nghiệm thu |

Không tự tạo fixture bằng cách sửa timestamp/balance hoặc hạ threshold. Không đưa thông tin kỹ thuật provider lên FE khách. Không coi scope source/test đã đạt là toàn task hoàn thành.

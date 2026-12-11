# BE-AI-03 — Triển khai advisory Rule + SystemOne và hồ sơ review

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

> 05/12/2026 · baseline b514ffe + working tree chưa commit · trạng thái Implemented, chưa nghiệm thu.
> User yêu cầu hoàn thiện hồ sơ common/backend để chuẩn bị commit/PR. Không tự stage, commit, push hoặc merge.
> [Nguồn nghiệp vụ hiện hành](../../../docs-common/design/06.%20transfer-advisory.md) · [Verification](BE-AI-03-verification-report.md)

## 1. Mục tiêu và quyết định

Hoàn thiện cảnh báo trước xác nhận chuyển tiền nội bộ, kết hợp rule và SystemOne, có trace staff để giải thích vì sao cảnh báo. Bảo vệ ca người gửi bị lừa tự chuyển tiền, bao gồm khoản thử nhỏ rồi đổi tài khoản nhận và tăng tổng tiền/nhịp trong thời gian ngắn. Hành vi này là chỉ dấu, không phải nhãn gian lận xác nhận.

| Quyết định | Căn cứ và tác động |
|---|---|
| Chỉ rule + SystemOne | User bỏ ML/training; không cần pretrained weights hoặc dataset cho runtime |
| Rule trước, SystemOne nhận thêm kết quả rule | Hai lượt FE, OR, không hạ cảnh báo; không coi nguồn độc lập |
| Dữ liệu hai phía | User cho dùng dữ liệu user; backend chỉ gửi aggregate/enum tối thiểu |
| Purpose lưu cùng transfer | User chọn hiển thị review/history; V36, hash/OTP/replay được cập nhật |
| Velocity cùng đích 24h | Tổng tiền đạt 3×median hoặc projected count đạt6; cần đủ nền nguồn |
| Burst toàn customer10 phút | User duyệt bộ khởi điểm; count vượt nền nhịp và tổng >=3×median nguồn, từ lượt2 |
| Advisory Extension | Giữ CON-010 của MVP; xác nhận chính thức PO/BA/Security còn mở |
| Staff trace chỉ đọc | Theo yêu cầu user và bàn giao agent run-09; tách fraud_flag |

Các thí nghiệm ML, Qwen/Ollama, score prompt cũ hoặc ba mức HIGH/MEDIUM/LOW trong BE-AI-01/02 không mô tả runtime đích hiện hành.

## 2. Phân pha và đầu ra

| Pha | Công việc và đầu ra | Trạng thái / điều kiện đóng |
|---|---|---|
| P0 — Khảo sát | Đối chiếu BRD CON-010, fraud T2, dữ liệu và nhãn; loại ML khỏi runtime | Quyết định user đã có; không công bố precision/FPR |
| P1 — Rule advisory | Endpoint riêng, ownership, aggregate nguồn, rule/response bốn status, FE panel | Đã có source/tests; browser acceptance còn mở |
| P2 — SystemOne | Client budget/fallback/validation, OR, threshold DB có version V34 | Đã nối; hosted smoke ở run-08/09, chưa load test |
| P3 — Feature và purpose | Account age/same-owner, sender/receiver24h, burst10m, policy V37, purpose V36 xuyên transfer | Đã triển khai; review ngưỡng và mục đích tự khai còn cần owner |
| P4 — Trace và staff | V38 ghi nền, V39 ghép reference terminal khi staff đọc, màn /staff/advisory | Test riêng cho thứ tự ghi và phản hồi khi bảng trace khóa |
| P5 — Hồ sơ và regression | Common design, mapping quyết định/cases, verification, sửa test schema cũ | Lượt này thực hiện; xem kết quả riêng |
| P6 — Review và phát hành | Review owner, browser thật, latency/load, retention/provider, CI theo commit | Chưa đóng; không coi tài liệu này là sign-off |

## 3. Kiến trúc và ownership

```mermaid
flowchart TD
    FE[FE review, hai lượt cùng draft] --> HTTP[TransferRiskAssessmentController]
    HTTP --> APP[TransferRiskAssessment orchestration]
    APP --> AQ[AccountQuery: ownership, đích, ngày mở]
    APP --> TH[TransactionHistory: aggregate Transfer-owned]
    APP --> DS[PreTransferAdvisoryService]
    DS --> RULE[PreTransferRuleScorer]
    DS --> SYS[SystemOneAdvisoryClient]
    RULE --> CFG[AdvisoryThresholdQuery: policy/threshold]
    APP --> TRACE[AdvisoryAssessmentTracePort]
    TRACE --> JDBC[JdbcAdvisoryAssessmentRepository]
    STAFF[Staff GET / read UI] --> QUERY[AdvisoryAssessmentQuery]
    QUERY --> JDBC
    TRF[TransferPreflightCandidate sau settlement] --> TRACE
```

| Owner / contract | Trách nhiệm |
|---|---|
| AccountQuery | assertOwnership, resolve/find account, customerId, trạng thái và projection ngày mở |
| TransactionHistory | Transfer sở hữu SQL, sample/window và aggregate; Fraud không đọc trực tiếp bảng transfer để tính feature |
| Fraud domain | Rule, OR và client SystemOne; không sửa số dư/ledger |
| AdvisoryThresholdQuery | Đọc rule policy và classifier threshold/version đang hiệu lực |
| PreTransferAdvisory / AdvisoryAssessmentTracePort | Public Fraud API cho đánh giá và ghi trace nền |
| AdvisoryAssessmentQuery | Read model staff, explanation/masking/filter/pagination |
| Transfer create | Purpose trong payload/hash/persistence; advisoryDraftId là metadata liên kết sau commit |
| FE | Hiện rule sớm, bỏ kết quả nháp cũ, mục đích trên review/history và màn staff |

Đây là orchestration hiện có trong transfercandidate/web, không đổi tên/move module chỉ để phục vụ tài liệu. Cross-module chuẩn được nối vào design/05.

## 4. Code và dữ liệu bị tác động

Đường dẫn tương đối dưới digitalbanking-backend/src/main, trừ FE/OpenAPI.

| Thành phần | Tệp/nhóm chính | Ý nghĩa thay đổi |
|---|---|---|
| HTTP/config | transfercandidate/web/TransferRiskAssessment*, TransferAdvisoryConfiguration | Route conditional, validation/quyền, budget/capacity và wiring |
| Domain | banking/fraud/domain/PreTransferRuleScorer, PreTransferAdvisoryService, AdvisoryClassifier, SystemOneAdvisoryClient | Policy rule, OR, status và provider outcome |
| SQL | banking/transfer/adapter/out/persistence/JdbcTransactionHistory | Median/sample và velocity hai phía; query timeout |
| Account | banking/account/api/AccountQuery và provider | Projection ngày mở qua contract |
| Config | banking/fraud/api/AdvisoryThresholdQuery, JdbcAdvisoryThresholdQuery | Version thực tế cho rule và classifier |
| Purpose | TransferPurpose, TransferRequestHash, các adapter create/settlement/history | Default UNKNOWN, hash tương thích, OTP/idempotency bind purpose khai báo |
| Trace | AdvisoryAssessmentTracePort, JdbcAdvisoryAssessmentRepository, AdvisoryAssessmentQuery/Controller | Lưu best-effort và đọc staff |
| Link | TransferPreflightCandidate, TransferCreateOrchestrator/adapters | Thử gán transfer ref sau settlement khi khớp nháp |
| FE | M5TransferPage, PreTransferAdvisoryPanel, transfer-api, history detail, AdvisoryAssessmentTracePanel, feature-policy | Tương quan draft, purpose, panel và quyền route |
| Contract | digitalbanking-docs/openapi/digital-banking-v1.yaml và generated openapi.d.ts | OpenAPI1.5.0, API-TRF-04/FRD-03/04 |

| Migration | Mục đích | Review nâng cấp |
|---|---|---|
| V34 | advisory_config, threshold SYSTEM_ONE_NOUL v1=0.400 | Version/effective dates, seed actor dùng principal V21; không sửa checksum DB đã apply |
| V35 | Partial COMPLETED indexes | Kế hoạch query và write cost dưới tải thực |
| V36 | transfer.purpose_category, default UNKNOWN, bất biến | Backfill/tương thích dữ liệu cũ và hash legacy |
| V37 | advisory_rule_config v1=3×/5/6/2 | Cửa sổ cố định theo feature version, policy thiếu/chồng |
| V38 | advisory_assessment + index/privilege | INSERT/SELECT và UPDATE riêng cột link; retention và queue loss |

Không rollback chức năng bằng cách xóa dữ liệu giao dịch hoặc DROP migration. Tắt route/classifier qua cờ; purpose đã lưu vẫn đọc được. Bảng trace là best-effort, không thay audit bắt buộc.

## 5. Contract và chính sách lỗi

API customer chỉ nhận thông tin nháp, purposeCategory, includeClassifier, draftId. Auth CUSTOMER/TRANSFER_CREATE, cookie/CSRF và ownership trước khi đọc aggregate. API không tạo transfer/ledger/OTP nhưng hiện ghi trace riêng; “read-only” chỉ đúng với dữ liệu tiền.

Kết quả WARNING/NO_WARNING/INSUFFICIENT_HISTORY/UNAVAILABLE và năm reason theo common design/06. Config rule không đọc được trả UNAVAILABLE. Config classifier không có/lỗi chạy rule-only. Provider timeout/HTTP/invalid output không tạo score=0. Startup fail khi cấu hình SystemOne enabled nhưng thiếu bắt buộc.

Trace enqueue thất bại ghi metric dropped/failed. Giao dịch trả kết quả sau settlement mà không gọi kho trace. Nhân viên đọc liên kết xác định với projection V39.

## 6. Tiêu chí cục bộ để review Extension

Các ID sau phục vụ hồ sơ này, không tự thay FR/AC trong SRS.

| AC | Kết quả cần bảo vệ |
|---|---|
| ADV-AC01 | Ownership/quyền/CSRF/validation được backend áp trước dữ liệu customer |
| ADV-AC02 | Rule và boundary đúng common design/06 §3–4, không cộng nháp hai lần |
| ADV-AC03 | OR đơn điệu; SystemOne lỗi/vắng không xóa cảnh báo, không gán score0 |
| ADV-AC04 | FE hiện rule trước, không chặn confirm, hủy kết quả nháp cũ |
| ADV-AC05 | Purpose tùy chọn, lưu/readback/hash/OTP/replay đúng, UNKNOWN tương thích |
| ADV-AC06 | Trace giữ đúng feature/policy/provider status/version và score NULL khi lỗi |
| ADV-AC07 | Link xác định đúng customer/nháp/tiền/purpose, không gán nháp bỏ dở |
| ADV-AC08 | Staff GET đúng RBAC, masking, filter/detail/race; không có mutation |
| ADV-AC09 | Latency/fail-open dưới tải, queue loss và trace completeness có giới hạn rõ |
| ADV-AC10 | Docs/schema/source/evidence cùng revision, browser và review trước nghiệm thu |

## 7. Review còn mở và kết luận

### Cập nhật bàn giao sau run-10

Theo yêu cầu tiếp theo của người dùng, toàn bộ thư mục `digitalbanking-backend/ml/` (hai script nghiên cứu và hai test Python) đã được xóa khỏi working tree. Không thay đổi rule hay client SystemOne trong lượt xóa này. Vì vậy các lệnh Python ở tài liệu nghiên cứu BE-AI-01 là lịch sử, không thể chạy lại từ source hiện tại. Báo cáo verification run-10 là kết quả kế thừa trước thay đổi này, không phải kiểm chứng source revision mới; cần chạy lại các gate trên commit dự kiến trước PR.

Một gateway SystemOne do người dùng triển khai bên ngoài repo đã qua smoke test synthetic: model cho phép 200, đường dẫn và model bị chặn 403, token sai 401. Đây không chứng minh gateway đủ an toàn hoặc sẵn sàng xử lý dữ liệu thật. Ranh giới secret, giới hạn abuse và các bước Security/Ops review được ghi trong [cấu hình triển khai](../../deployment/configuration.md#431-gateway-systemone-cho-qa).

Xem báo cáo verification để phân biệt review gốc với lượt sửa ADV-REV-01/02. Partial unique chỉ chặn các version mở, trace early return chưa đầy đủ và timer chưa phản ánh toàn request.

| Vai trò review | Cần đánh giá | Trạng thái |
|---|---|---|
| BA/Risk/PO | Scope Extension, ca dương/nhãn, ngưỡng/cảnh báo nhầm, câu chữ cho khách | User duyệt triển khai; chưa có sign-off chuyên môn |
| Account/Transfer | Aggregate scope, same-owner, purpose/hash/OTP/replay, link sau commit | Chờ review thay đổi |
| Fraud/Backend | Policy/version, OR, provider fallback, queue/race/time budget | Có inspection và test, còn finding |
| Security/Privacy | Payload hai phía, provider ngoài, RBAC/log/retention | User cho data; review chuyên môn chưa đóng |
| FE/QA | UI review/history/staff, browser thật, accessibility và lỗi mạng | Component/API evidence có; browser hiện còn thiếu |
| Ops | Threshold rollout/disable, timeout/capacity/pool/metrics/retention | Chưa load/rollout review |

Có thể dùng bộ hồ sơ để review PR dạng draft sau khi người dùng yêu cầu tạo PR. Chưa đủ căn cứ tự tuyên bố merge-ready hoặc task cha Hoàn thành.

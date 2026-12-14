# FE-06 — Tra soát vận hành và cảnh báo rủi ro

> Trong bản FE-REL-V1-AUDIT-14, Auditor đọc customer masked theo exact ID, BE quyết định quyền trên từng request. Xem [bàn giao](../management/26-audit-be-v14-compatibility.md).

> M4 v1 ngày 27/11/2026: khu vực staff đã nối GET customer/accounts exact ID và GET fraud list; Auditor chỉ đọc account, fraud detail lấy item list, phone search/review mutation khóa. QA browser và dữ liệu có flag đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].


| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-06 |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

> **Advisory staff v4: Draft — chờ review.** Baseline/staff audit không thay review trace/privacy/E2E của Extension. Chi tiết ở mục Truy vết Advisory phía dưới; [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md|run-06]].

> M4 v1 ngày 27/11/2026: khu vực staff đã nối GET customer/accounts exact ID và GET fraud list; Auditor chỉ đọc account, fraud detail lấy item list, phone search/review mutation khóa. QA browser và dữ liệu có flag đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

## 1. Mục tiêu và phạm vi

Staff đọc customer/account và giao dịch trong scope, xem fraud flags và ghi quyết định review khi được quyền. UI ghi rõ đây là dấu hiệu cần rà soát và quyết định review. Tác động BLOCK lên giao dịch/khách hàng phải theo ngữ nghĩa BE đã chốt.

## 2. Nguồn và phụ thuộc

Yêu cầu tại [[digitalbanking-docs/docs-common/03. SRS.md]], API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

FR-039–040/044–049, UC-010, AC-023–024/026–027. Contract 07 §8.2/8.7; [[digitalbanking-docs/docs-backend/modules/_overview/02-customer.md]], [[digitalbanking-docs/docs-backend/modules/_overview/03-account.md]], [[digitalbanking-docs/docs-backend/modules/_overview/08-fraud.md]], [[digitalbanking-docs/docs-backend/modules/_overview/09-notification.md]] và [[digitalbanking-docs/docs-common/design/03. fraud-detection-rules.md]].

[[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-PAGE-01 — Filter và phân trang]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-02 — CSRF và quyền]].

## 3. Màn hình và điều hướng

OPS-CUSTOMER, OPS-FRAUD và link STAFF-TX. Read theo permission matrix, review flag theo 07 hiện dành OPERATIONS. Admin/Auditor đọc flags theo quyền nguồn. Tìm customer/user theo GAP-03, tra cứu theo ID đã có API.

### Design UI của màn hình

- [[digitalbanking-docs/docs-frontend/design/screens/OPS-CUSTOMER.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/OPS-CREATE-CUSTOMER.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/OPS-FRAUD.md]].

Trạng thái đã có code và các vùng chờ cập nhật được ghi trong từng file. Quy tắc cập nhật tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 4. Luồng người dùng

1. Nhận customerId từ nguồn được phép, gọi getAdminCustomer/getAdminCustomerAccounts.
2. Xem account masked và link history FE-04.
3. listFraudFlags theo filter, hiển thị severity/rule/version/status/reference/time.
4. Mở chi tiết từ item đang có, vì baseline chưa có get flag detail operation riêng. Reload danh sách theo filter để đồng bộ.
5. Người có quyền chọn decision ALLOW/BLOCK/ESCALATE/CLOSE và notes, đọc xác nhận.
6. reviewFraudFlag, hiển thị flag cập nhật, refetch list, giữ correlation.
7. Link reference tới getTransfer/FE-04 theo quyền để đối chiếu trạng thái tiền.

## 5. Trạng thái giao diện

Customer loading/not-found/forbidden. Flags list loading/empty/filter-empty/error và trạng thái OPEN/UNDER_REVIEW/ALLOWED/BLOCKED/CLOSED. Review submitting hoặc conflict làm refresh. Quyền chỉ đọc giữ đầy đủ thông tin và action được phép.

## 6. Thành phần và dữ liệu

CustomerReadPanel dùng lại AccountDetail của FE-02 theo public interface, FraudFilter/Table/DetailDrawer/ReviewDialog. Query theo user/scope/filter, drawer giữ selected flagId và DTO mới nhất. MatchedValue chỉ render field allowlist để bảo vệ dữ liệu nội bộ.

## 7. Tương tác API

| operationId | Method / path |
|---|---|
| getAdminCustomer | GET /admin/customers/{customerId} |
| getAdminCustomerAccounts | GET /admin/customers/{customerId}/accounts |
| listFraudFlags | GET /fraud-flags |
| reviewFraudFlag | POST /fraud-flags/{id}/review |
| getTransfer | GET /transfers/{reference} |

FraudReviewRequest gồm decision enum và notes tối đa 500. Filter status/severity/ruleCode/reference/customerId/from/to/page/size/sort theo YAML.

## 8. Validation và thông báo

ID/ref/time/filter theo shared. Notes có giới hạn, decision thuộc enum và quyền hiện tại. Label quyết định cần BA review tác động thực tế, đặc biệt BLOCK sau khi tiền đã hoàn tất. Error mapping tập trung, 409 refetch flag rồi yêu cầu người dùng xem trạng thái mới.

## 9. Trường hợp đặc biệt

Hai người review đồng thời dựa response server, giữ conflict rõ ràng. Lỗi mạng lúc review refetch trước gửi lại. Rule mới/unknown enum có fallback và khóa action chưa hỗ trợ. Flag late-arriving có thể xuất hiện sau khi transfer đã hoàn tất, trạng thái tiền được tra riêng.

## 10. Tiêu chí nghiệm thu

FET-10 chứng minh staff read theo scope, masking, fraud filter/page và review decision, 403 cho read-only role gọi write, 409 concurrent review. Report BE xác minh audit decision và chính sách fraud/fail-open theo AC-026/027. FET-14 cho bảng mobile.

### M6 v1 — Fraud Review ngày 29/11/2026

DEC-INT-026 chốt phạm vi FR-048 của GAP-07/11. `/staff/risk` dùng `listFraudFlags` và `reviewFraudFlag` v1. Operations thấy thẩm định trên cờ `OPEN`/`UNDER_REVIEW`. Quyền trên từng request do BE kiểm (`ROLE_OPERATIONS` và `FRAUD_REVIEW` khi ghi). Admin/Auditor đọc theo quyền được cấp. Modal xác nhận hiển thị flagId, reference, tác động quyết định và ghi chú nội bộ tối đa 500 ký tự. `BLOCK` đổi trạng thái cờ sang `BLOCKED`, giữ nguyên giao dịch, số dư và bút toán.

FE hiển thị decision/reviewer/time trả từ BE. Khi xung đột hoặc chưa biết kết quả, client GET lại theo reference và chọn đúng flagId, không tự gửi lại POST. Nếu chưa biết kết quả và cờ vẫn có thể review, FE giữ khóa gửi lại trong workspace hiện tại. Lỗi 403 xóa cache staff theo chính sách phiên và dừng thao tác ghi trong workspace. User approval cho UI cuối và kiểm chứng ghi vào [M6 run-03](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-03.md).

Chrome đã kiểm ALLOW, ESCALATE, CLOSE và đối chiếu 409 khi API QA đã đóng cờ trước thao tác xác nhận của UI. BLOCK đã kiểm tại M7. [M6 run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md).

## 11. Liên kết triển khai

FE-06-01 và FE-06-02 tại [[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]]. Nội dung thực hiện gồm customer/account scope và fraud review theo endpoint hiện hành. Evidence ghi scope/role/flag reference và FET-10.

## 12. Vấn đề cần chốt

GAP-01 với tạo khách, seed/block/unblock legacy cần phân loại lại theo common/backend `dev2`; GAP-03 riêng cho phone search và nguồn targetUserId. GAP-07 role matrix, GAP-11 Fraud Option B. Ngữ nghĩa quyết định review phải được đối chiếu với 07 và thiết kế fraud trước review UI. Bản trình chốt GAP hiện hành: [[digitalbanking-docs/docs-frontend/management/08-common-dev2-gap-final-review.md]].

### FE-06-01-MOCK ngày 20/11/2026

Người phụ trách FE chốt tìm khách hàng theo số điện thoại, nhưng cho phép dựng phần đọc bằng `customerId` fixture trước. Preview staff độc lập chỉ gọi `getAdminCustomer`/`getAdminCustomerAccounts` v2 Draft FE/mock; ô số điện thoại hiển thị chờ contract và nút tra cứu bị khóa. Không dùng lookup phone/email, seed/block/unblock của source cũ làm nghiệp vụ đích. GAP-03/07 và FET-10/API thật còn mở. Câu hỏi BE/BA/Security tại [[digitalbanking-docs/docs-frontend/management/06-gap03-phone-search-handoff.md]]; kết quả lần chạy tại [[digitalbanking-docs/docs-frontend/evidence/FE-06-01-MOCK/2026-11-20-797d9bc/run-01.md]].

### FE-06-02-MOCK ngày 20/11/2026

Người phụ trách FE chốt preview staff fraud độc lập, chỉ đọc danh sách và chi tiết từ item `listFraudFlags`; ALLOW/BLOCK/ESCALATE/CLOSE bị khóa, chưa nối transfer. Không có GET detail theo flagId trong YAML; `matchedValue` object tự do không render. Fixture LARGE_VALUE/HIGH_FREQUENCY là dữ liệu tổng hợp để xem UI, không xác nhận rule/threshold hay tác động BLOCK. GAP-07/11, review mutation, FET-10 và API thật còn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-06-02-MOCK/2026-11-20-ec8d548/run-01.md]].

### GAP-07 — lát đọc theo ID ngày 21/11/2026

Người phụ trách FE yêu cầu ưu tiên `docs-common` và kết quả `dev2`, rồi thực hiện phần GAP-07 đã rõ. Theo `07` §3.4–3.6/DEC-INT-008/BE-INT-03, `OPERATIONS` và `ADMIN` có `CUSTOMER_READ`/`ACCOUNT_READ`; `AUDITOR` chỉ có `ACCOUNT_READ`, nên hồ sơ customer bị từ chối còn danh sách/chi tiết tài khoản được đọc trong phạm vi single-bank MVP. Policy FE cho lát đọc nằm ở `src/shared/auth/feature-policy.ts`; preview staff vẫn độc lập với auth, chưa thể hiện quyền động của session thật. Tìm theo điện thoại tiếp tục chờ GAP-03; fraud decision/GAP-11 và quyền đầy đủ/GAP-07 tiếp tục mở. Bằng chứng [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-GAP07/2026-11-21-b0d695e/run-01.md]].

### P1 — Staff tra cứu / 03/12/2026

VP-14 nối hai điểm tra cứu chỉ đọc: chi tiết account từ danh sách exact-ID và giao dịch theo reference từ menu staff. Auditor có quyền account và transfer, giữ giới hạn profile theo DEC-INT-008. GAP-03 và quyền profile còn theo VP-23. [Phiếu VP-14](../../integration-e2e-audit/evidence/VP-14/2026-12-04-215431-428562b/run.md).

## VP-17 ngày 04/12/2026

VP-17 nối Operations review ALLOW/BLOCK/ESCALATE/CLOSE qua API v1. Admin/Auditor đọc. Khi 409 hoặc mất response, đọc lại theo reference/rule trước khi tiếp tục. BLOCK chỉ áp lên cờ và không đảo giao dịch. Modal giữ notes trong bộ nhớ, API không hiển thị notes. [Phiếu VP-17](../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md).


## GO-LIVE — 05/12/2026

GO-LIVE / DEC-GOLIVE-002: v1 staff profile exact-ID đã mở cho AUDITOR theo SRS và V31; account read giữ nguyên. FE không suy authority từ dữ liệu nhập. Single-bank masked scope, không full PII; phone/name search không nằm trong release đầu. Đây là policy hiện hành thay các đoạn lịch sử chờ GAP-03/07; kết quả browser/API mới ở FE-GOLIVE.
### Truy vết Advisory Rule + SystemOne (OpenAPI 1.9.0, scenarios-v4)

- Route `/staff/advisory` trong `V1StaffWorkspace` hiển thị màn **Truy vết advisory Rule + SystemOne** (`AdvisoryAssessmentTracePanel`), tách biệt hoàn toàn với màn **Cờ rủi ro** (`GET /fraud-flags`) của luồng fraud giao dịch.
- Chỉ đọc (`read-only`): gọi `GET /api/v1/admin/advisory-assessments` (`listAdvisoryAssessments`) và `GET /api/v1/admin/advisory-assessments/{id}` (`getAdvisoryAssessment`). Backend enforce quyền `FRAUD_READ` (`ADMIN`, `AUDITOR`) và `FRAUD_REVIEW` (`OPERATIONS`); `CUSTOMER` bị `403`.
- FE scenarios-v4 gọi một lượt `COMBINED`; `RULE_ONLY` vẫn dùng cho probe/client tương thích. Không mặc định mỗi nháp có hai lượt. Trace best-effort hiển thị rule/final status, warningLevel/decisionSource, outcome/score, policy/config/model/prompt versions, pair/incoming/customer-wide và recipient-activity-v1/completeness, timing và reference qua projection V39. Provider điểm thấp có thể làm final NONE dù rule WARNING; score cao có thể generic warning không case/question. Không sửa điểm hoặc điều khiển tiền. Chưa liên kết không chứng minh chưa chuyển tiền.

### PR #21 ngày 08/12/2026

Route /staff/advisory được giữ khi khôi phục phiên staff. Có thể mở trực tiếp hoặc tải lại trang và lọc trace theo mã giao dịch. Backend thực thi phạm vi quyền và masking như trước. [Phiếu kiểm](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-93f0a5c/run-01.md).

Danh sách account của customer trong shell v1 có link account detail `/staff/accounts/:accountId`. Menu Tra cứu tài khoản cho phép nhập exact Account ID với cùng quyền ACCOUNT_READ; màn chi tiết hiển thị masked number, customerId/status, trạng thái account, số dư khả dụng/sổ cái, createdAt/updatedAt/asOf và link Lịch sử tài khoản với accountId filter. Auditor không gọi customer profile. Thông tin tra soát giao dịch theo FE-04 và [run-01](../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md). GAP-03 phone search tiếp tục mở.
## Ghép MVP FE–BE ngày 08/12/2026

Dùng StaffLookup mới cho list/filter/page/detail và tra theo reference. Chi tiết account giữ AccountStatusProposal của audit. Staff giữ role proposal, legal hold, fraud review, audit, advisory trace và maintenance. /staff/roles được giữ qua bootstrap. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].

Route /staff/advisory được giữ khi khôi phục phiên staff. Có thể mở trực tiếp hoặc tải lại trang và lọc trace theo mã giao dịch. Backend thực thi phạm vi quyền và masking như trước. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-93f0a5c/run-01.md|Phiếu kiểm]].


## UI staff — 10/12/2026

Thiết kế lại card/form/button/icon theo yêu cầu người dùng, chỉ trình bày. Hành vi nghiệp vụ và contract không đổi. Shared và screen design ghi phạm vi; [phiếu thực thi](../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md). Chờ review UI.

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Cờ rủi ro dùng tên loại quy tắc, mức độ và trạng thái thẩm định bằng tiếng Việt. Lịch sử đánh giá trước khi chuyển tiền thể hiện riêng kết luận, số tiền, tài khoản đã che, thời gian, phương pháp và phản hồi SystemOne. Không có cảnh báo, chưa đủ lịch sử và không thể đánh giá là ba kết quả khác nhau. Nhãn tra cứu khách hàng và tài khoản dùng tiếng Việt. [Phiếu kiểm tra](../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

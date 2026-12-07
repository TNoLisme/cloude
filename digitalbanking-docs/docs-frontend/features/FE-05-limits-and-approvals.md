# FE-05 — Hạn mức và quy trình phê duyệt

> M4 v1 ngày 27/11/2026: staff Operations/Admin đã có route list/detail approval chỉ đọc qua GET v1; UI chỉ render metadata có schema, không render payload/result và không gửi quyết định. Browser/detail có dữ liệu còn đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-05 |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

## 1. Mục tiêu và phạm vi

Customer xem hạn mức giao dịch/ngày và phần còn lại. Staff có quyền tạo limit change. Checker khác maker duyệt/từ chối qua cơ chế approval dùng lại cho FE-08. UI phân biệt yêu cầu được tạo, được duyệt và đã áp dụng.

## 2. Nguồn và phụ thuộc

Yêu cầu tại [[digitalbanking-docs/docs-common/03. SRS.md]], API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

FR-031–033/035/051, UC-011, AC-017/019/028. Contract 07 §8.5/8.8 và [[05-limit-and-admin-approval]].

[[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-02 — CSRF và quyền]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-03 — Challenge và step-up dùng chung]], [[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-RETRY-01 — Retry và kết quả chưa rõ]].

## 3. Màn hình và điều hướng

CUST-LIMITS, STAFF-LIMIT, STAFF-APPROVAL. Customer đọc self, limit maker theo permission và approval theo loại request. CHECKER là privilege bổ sung. Route detail dùng approvalId.

### Design UI của màn hình

- [[digitalbanking-docs/docs-frontend/design/screens/CUST-LIMITS.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/STAFF-LIMIT.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/STAFF-APPROVAL-LIST.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/STAFF-APPROVAL-DETAIL.md]].

Trạng thái đã có code và các vùng chờ cập nhật được ghi trong từng file. Quy tắc cập nhật tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 4. Luồng người dùng

1. Customer gọi getLimits, hiển thị items theo CUSTOMER/ACCOUNT, effective limits và usageDate/asOf.
2. Maker chọn customer/account scope, nhập perTransactionLimit/dailyLimit/effectiveFrom/reason và review.
3. createLimitChange nhận approval PENDING, step-up nếu 428 theo binding được chốt.
4. Staff mở listApprovals/getApproval, đọc payload đích và maker.
5. Checker đủ quyền và khác maker chọn APPROVE/REJECT, review tác động rồi submit approveLimitChange.
6. 428 dùng shared step-up, retry request/decision đã khóa với X-Step-Up-Challenge.
7. Refetch approval và limit, hiển thị APPLIED khi server xác nhận applied. Quyền giữ nguyên qua mỗi request server.

## 5. Trạng thái giao diện

Limit loading/empty/error, form editing/submitting/challenge. Approval hiển thị PENDING, APPROVED, REJECTED, APPLIED, CANCELLED từ server. Các trạng thái chưa đủ điều kiện hành động hiển thị read-only và lý do. 409 stale/conflict refetch detail.

## 6. Thành phần và dữ liệu

LimitSummary, LimitChangeForm, ApprovalList, ApprovalDetail, DecisionDialog. Approval public API nhận requestType và operation phù hợp. FE-08 dùng lại phần list/detail/challenge/decision, giữ payload nghiệp vụ role riêng. Query keys gồm scope/requestType/approvalId.

## 7. Tương tác API

| operationId | Method / path | Ghi chú |
|---|---|---|
| getLimits | GET /limits | Customer self, accountId tùy chọn. ID ngoài sở hữu trả 403, ID không tồn tại trả 404 `ACCOUNT_NOT_FOUND`. |
| createLimitChange | POST /admin/limits | LimitChangeRequest |
| approveLimitChange | POST /admin/limits/{id}/approve | id là approvalId LIMIT_CHANGE |
| listApprovals | GET /admin/approvals | Filter/page theo YAML |
| getApproval | GET /admin/approvals/{approvalId} | Payload/result |
| verifyStepUp | POST /auth/step-up/verify | SENSITIVE_ACTION |

LimitChangeRequest bắt buộc customerId/perTransactionLimit/dailyLimit, accountId tùy chọn. Currency và effectiveFrom theo schema. LimitApprovalRequest có decision APPROVE/REJECT và decisionNote tối đa 500.

## 8. Validation và thông báo

Money theo API-DATA-01, các giới hạn chính sách phải lấy từ contract/BE đã chốt. Form kiểm tra quan hệ giá trị theo rule nguồn, server quyết định hạn mức hợp lệ. Hiển thị usedToday/remainingDaily do server trả, tách nullable effective limits khỏi 0.

## 9. Trường hợp đặc biệt

Maker mở tab checker vẫn bị server từ chối tự duyệt. Hai checker đồng thời xử lý 409 bằng refetch. Đổi decision/payload cần challenge hợp lệ mới. Mất mạng khi tạo approval tra list trước gửi lại theo GAP-08. Sau approval APPLIED invalidate limits và session capability nếu có tác động.

## 10. Tiêu chí nghiệm thu

FET-09 chứng minh customer chỉ xem self, tạo PENDING, checker khác maker, APPROVE/REJECT, step-up, stale request và trạng thái applied. Gắn evidence backend một lần áp dụng và audit nhạy cảm cho AC-017/019/028. FET-13 kiểm tra direct URL và CSRF.

## 11. Liên kết triển khai

FE-05-01 và FE-05-02 trong tracker. Cơ chế approval là public interface dùng lại tại FE-08. Evidence mới gắn FET-09 và AC-028.

Ngày 26/11/2026, người phụ trách FE duyệt UI mock hạn mức customer cho lát M3. Shell customer v1 đã nối GET `/api/v1/limits` với `accountId` tùy chọn qua adapter riêng; phần maker/checker/approval không thuộc lát này. Adapter/component, QA HTTP 200/403 và Chrome browser/reload đã đạt; review PR và merge giữ riêng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M3/2026-11-26-edd5889/run-01.md]].

FE-05-01-MOCK ngày 19/11/2026 chỉ hiện `getLimits` cho CUSTOMER với fixture tổng hợp. Đây là demo đọc self, chưa chứng minh ownership BE hoặc FET-09 đầy đủ; maker/checker và mutation vẫn chờ GAP-07/08. [[digitalbanking-docs/docs-frontend/evidence/FE-05-01-MOCK/2026-11-19-b9ba604/run-01.md]].

FE-05-02-MOCK mở phần list/detail chỉ đọc ngày 19/11/2026. User chốt preview staff độc lập, chỉ metadata có schema, ẩn `payload/result` và khóa duyệt/từ chối. Client/UI/MSW theo phạm vi này đã qua gate mock và browser list/detail ngày 20/11, đang chờ review UI; không coi quyền staff là đã chốt. [[digitalbanking-docs/docs-frontend/evidence/FE-05-02-MOCK/2026-11-19-65bd72f/run-01.md]].

## 12. Vấn đề cần chốt

GAP-07 về quyền/checker, GAP-08 về binding khi create và retry approval, GAP-11 về phạm vi milestone. DEC-AUDIT-002 đã chốt trần 50M/lệnh, 100M/ngày và mặc định CUSTOMER 5M/20M. API proposal/APPROVE trả `422 LIMIT_OUT_OF_POLICY` khi vượt trần, `503 SERVICE_UNAVAILABLE` khi policy thiếu hoặc cấu hình sai. REJECT và đọc hạn mức có hiệu lực tiếp tục theo hợp đồng. Tích hợp UI maker–checker theo VP-13.

VP-13 đã đối chiếu GET approval v1 với UC-011 và §§7.2.14/8.8.4. FE chỉ đọc metadata đã duyệt. Payload hiện trả phẳng nên checker còn cần contract current/proposed cùng cách xác định quyền ghi. Lát QA có thể chuẩn bị approval qua API hiện có. [Phiếu VP-13](../../integration-e2e-audit/evidence/VP-13/2026-12-04-210822-4dd6c11/run.md).

Ngày 04/12/2026 VP-13 đã nối ghi hạn mức trên v1. Maker xác định customer exact-ID và chọn CUSTOMER hoặc account có trong kết quả GET đã được phép, nhập số tiền/lý do/mốc hiệu lực rồi review OTP. Checker xem current/proposed ở approval LIMIT_CHANGE PENDING, cần CHECKER và phải khác maker; BE gate per-request theo scope và authority thật. Mỗi intent giữ key/body trong bộ nhớ, chỉ retry thủ công sau lỗi chưa xác định; 409 stale yêu cầu tải lại. Chrome maker/checker, customer cutover và audit PostgreSQL đã kiểm trên fixture. [FET-09](../../integration-e2e-audit/evidence/VP-13/2026-12-04-212756-4dd6c11/run.md).


## Cập nhật FINAL — 05/12/2026

FINAL v1: MaintenancePanel hiển thị preview/apply batch default5M/20M và customer activation; server recent MFA + permissions quyết định. Approval list/detail/filter thêm RETENTION_HOLD/DATA_SCOPE, checker UI qua RetentionDecision và shared ApprovalActionDialog/OTP. Không tự áp dụng policy ở browser.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].


## GO-LIVE / Account status maker-checker

Account detail staff Operations/Admin mở đề xuất trạng thái và mã lý do allowlist, qua shared ApprovalActionDialog (OTP/key/replay/unknown-outcome giữ semantics). Proposal ACCOUNT_STATUS_CHANGE hiển thị trong list/filter/detail; detail kiểm target khớp payload, checker độc lập mới có nút duyệt/từ chối. Server quyết định permission/version/balance; CLOSED không mở lại. Không dùng form gọi mutation trực tiếp ngoài approval hoặc QA flag. FE schema status enum ACTIVE/LOCKED/CLOSED, lỗi/refetch không dùng stale detail để hiện mutation. Full6 gate285/285, browser và full freeze chờ gate cuối.

# FE-05 — Hạn mức và quy trình phê duyệt

> Trong bản FE-REL-V1-AUDIT-14, xử lý account đã chọn không còn hợp lệ khi đọc hạn mức. Approval v1 đọc thêm metadata Account Status và Retention Hold. Form ghi hiện có hỗ trợ Limit/Role qua OTP. Xem [bàn giao](../management/26-audit-be-v14-compatibility.md).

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
| getLimits | GET /limits | Customer self, optional account scope theo YAML |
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

Chỉ đạo cuối 03/12/2026 cho phép tích hợp thật ngay, UI sẽ chốt tổng thể sau. Staff menu “Tạo và duyệt thay đổi” mở `/staff/maker-checker` dùng phiên/CSRF v1 thật. Không dùng actor fixture của preview. GET payload đọc nullable optional fields từ BE, vẫn strict POST và allowlist/target check. HTTP QA đã đạt role 4 operation + limit apply/reject/replay; browser critical flow và review/merge giữ mở. [Run-03](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md). Nội dung “host API chưa mở write” bên dưới giữ lịch sử run-02.

Chốt tiếp 03/12/2026: người điều hành đồng ý cả 5 phương án P2, mở preview v1 `/?makerCheckerPreview=v1`. Maker limit Operations/Admin; checker có CHECKER đúng loại, khác maker. Form/review, proposal PENDING, shared step-up, approve/reject nhận APPLIED/REJECTED từ response. Payload review chỉ chọn field khai báo theo loại và kiểm target mapping; thiếu/sai thì khóa quyết định. Retry thủ công 3 lần/15 phút, giữ key/body memory, không persist credential. Guard Web Locks + localStorage chỉ lưu `pending`; lỗi/unknown/reload phải đọc lại rồi xác nhận đối chiếu, danh sách rỗng không là bằng chứng chưa gửi. Host API thật chưa mở write. [Run-02](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md). Các đoạn chờ chốt dưới đây là lịch sử trước quyết định mới; FET-09/12/13 tích hợp vẫn mở.

P2 ngày 03/12/2026: v1 detail đã bổ sung checker/decidedAt/appliedAt/decisionNote và nút GET cập nhật trạng thái; dữ liệu null/missing không suy diễn. Mutation chưa mở: [readiness và câu hỏi P2](../management/22-p2-maker-checker-readiness.md), [evidence](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-01.md). Common 07 §5.6 đã có server idempotency/binding; phần cần chốt là policy FE admin và các mâu thuẫn nguồn, không phải thiếu toàn bộ contract BE. FET-09/12 đầy đủ tiếp tục mở.

GAP-07 về quyền/checker, GAP-08 về binding khi create và retry approval, GAP-11 về phạm vi milestone. Policy max/default đang đề xuất ở 07 được chốt bởi BA/BE.
## Ghép MVP FE–BE ngày 08/12/2026

Workspace hỗ trợ route maker-checker của FE cùng các thao tác status/hold/role/limit từ audit. Parser v1 nhận đủ loại phê duyệt, v2 preview giữ reader riêng. ApprovalActionDialog dùng option stepUpChallengeId của transport để gửi header proof đã kiểm. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].


## FE-CUSTOMER-UI-REFINE — 10/12/2026

Customer LimitsView hiển thị hai box hiệu lực/cấu hình cạnh nhau trên desktop, stack dưới900px. Hiệu lực bỏ usageDate/asOf khỏi hiển thị; response/schema giữ nguyên. Cấu hình CUSTOMER/ACCOUNT và null effective values giữ đủ; không thay maker/checker hoặc policy. [Phiếu chạy](../evidence/FE-CUSTOMER-UI-REFINE/2026-12-10-8e7429e/run-01.md). Chờ review UI, không đóng task cha/integration.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.


## UI staff — 10/12/2026

Thiết kế lại card/form/button/icon theo yêu cầu người dùng, chỉ trình bày. Hành vi nghiệp vụ và contract không đổi. Shared và screen design ghi phạm vi; [phiếu thực thi](../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md). Chờ review UI.


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

Phân vùng tạo, theo dõi và duyệt độc lập trên giao diện v1. Lọc theo makerId của phiên hoặc trạng thái PENDING của listApprovals, kiểm tra từng dòng trên trang hiện tại và kiểm tra lại chi tiết trước khi cho thao tác. Không suy diễn số lượng toàn bộ yêu cầu đủ điều kiện từ tổng trang server. GET và quyết định vẫn do server kiểm soát. [Phiếu và ảnh](../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md). Chờ người dùng review UI.

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Danh sách phê duyệt và đối chiếu dùng chung nhãn loại yêu cầu, người tạo và trạng thái. “Đã duyệt” và “Đã áp dụng” có ý nghĩa riêng. Giữ mã gốc khi lọc và gửi quyết định. [Phiếu kiểm tra](../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Bộ chọn tài khoản của chính chủ trong Hạn mức v1 mặc định che toàn bộ chữ số. Nút mắt thay nhãn hiển thị theo dữ liệu chính chủ sẵn có, không đổi truy vấn hạn mức. [Phiếu kiểm tra](../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

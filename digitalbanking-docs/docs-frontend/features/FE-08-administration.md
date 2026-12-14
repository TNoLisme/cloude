# FE-08 — Quản trị vai trò và đặc quyền

> Cập nhật UI12/12/2026: form v1 `/staff/roles` chia ba nhóm nhân viên/nội dung thay đổi/lý do, tăng khoảng cách, có tóm tắt bên cạnh và footer xem lại riêng; mobile xếp dọc. Chỉ trình bày, không đổi API/permission/validation/approval controller. Chờ review UI theo [phiếu FE-08-01-ROLE-LAYOUT](../evidence/FE-08-01-ROLE-LAYOUT/2026-12-12-31798035/run-01.md), [design hiện hành](../design/screens/ADMIN-ROLES.md).

> Trong bản FE-REL-V1-AUDIT-14, maker chọn nhân viên đích từ staff directory phân trang theo cursor, theo quyền BE và luồng review hiện có. Xem [bàn giao](../management/26-audit-be-v14-compatibility.md).

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-08 |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

## 1. Mục tiêu và phạm vi

Admin tạo yêu cầu assign/revoke role hoặc grant/revoke CHECKER privilege. Checker có quyền tương ứng và khác maker duyệt thay đổi ROLE_CHANGE qua shared approval FE-05. Quản trị định nghĩa role/permission, tạo user và tìm user cần contract riêng theo GAP-03/10.

## 2. Nguồn và phụ thuộc

Yêu cầu tại [[digitalbanking-docs/docs-common/03. SRS.md]], API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

FR-035/040/050–052, UC-013, AC-019/024/028–029. Contract 07 §8.8 và [[05-limit-and-admin-approval]].

[[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-02 — CSRF và quyền]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-03 — Challenge và step-up dùng chung]].

## 3. Màn hình và điều hướng

ADMIN-ROLES và STAFF-APPROVAL theo requestType ROLE_CHANGE. Route/action yêu cầu ROLE_MANAGE theo matrix đã chốt. Checker cần CHECKER và khác maker. Selection targetUserId từ nguồn được duyệt theo GAP-03.

### Design UI của màn hình

- [[digitalbanking-docs/docs-frontend/design/screens/ADMIN-ROLES.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/STAFF-APPROVAL-LIST.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/STAFF-APPROVAL-DETAIL.md]].

Trạng thái đã có code và các vùng chờ cập nhật được ghi trong từng file. Quy tắc cập nhật tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 4. Luồng người dùng

1. Chọn targetUserId, operation và roleCode/privilegeCode theo schema.
2. Nhập reason, review tác động và tạo createRoleChange.
3. Xử lý 428 SENSITIVE_ACTION qua controller FE-01, binding theo GAP-08.
4. Nhận approval PENDING, link shared detail FE-05.
5. Checker đọc payload/maker/target, chọn APPROVE/REJECT với note và step-up khi yêu cầu.
6. approveRoleChange trả approval, refetch đến trạng thái server xác nhận.
7. Khi APPLIED, cập nhật dữ liệu đích/capability theo contract. Những request bị đổi quyền vẫn chịu 403 server và UI refetch session.

## 5. Trạng thái giao diện

Form editing/validation/submitting/challenge, approval list/detail theo FE-05. Stale quyền hoặc self-approve có lý do từ chối. APPLIED, APPROVED và PENDING có nhãn khác nhau. Thay đổi quyền giữa phiên có thông báo và điều hướng về vùng được phép.

## 6. Thành phần và dữ liệu

RoleChangeForm có discriminated schema theo operation. Shared ApprovalList/Detail/DecisionDialog nhập public interface FE-05. Query key tách ROLE_CHANGE với LIMIT_CHANGE. Role/privilege enum từ generated types, matrix capability tập trung.

## 7. Tương tác API

| operationId | Method / path |
|---|---|
| createRoleChange | POST /admin/roles |
| approveRoleChange | POST /admin/roles/{id}/approve |
| listApprovals | GET /admin/approvals |
| getApproval | GET /admin/approvals/{approvalId} |
| verifyStepUp | POST /auth/step-up/verify |

Operation ASSIGN_ROLE/REVOKE_ROLE dùng roleCode, GRANT_PRIVILEGE/REVOKE_PRIVILEGE dùng privilegeCode, targetUserId string. Approve path id là approvalId ROLE_CHANGE. Reason/note theo giới hạn YAML.

## 8. Validation và thông báo

Target ID/schema, operation/enum hợp lệ, required field theo nhánh request. Review rõ target, quyền thêm/bớt và reason. Mọi POST dùng CSRF và challenge header theo contract. Lỗi 403/409/428 theo shared flow. Self-approve được xử lý cả UI và server.

## 9. Trường hợp đặc biệt

Cùng target có nhiều request cần đọc state server. Double submit khóa request, mất mạng khi tạo approval tra list trước retry theo GAP-08. Checker thay decision cần challenge binding phù hợp. Khi quyền phiên hiện tại bị thu hồi cần getSession/403 handling và clear scoped cache.

## 10. Tiêu chí nghiệm thu

FET-12 chứng minh 4 operation, maker/checker tách người, 428 verify/retry, APPROVE/REJECT, stale/concurrent decision và APPLIED. FET-13 cho direct URL/CSRF/capability đổi. BE audit evidence cho AC-019/028, dữ liệu allowlist cho AC-029.

## 11. Liên kết triển khai

FE-08-01 trong tracker, phụ thuộc FE-05-02. FE-08-01 bổ sung form role/privilege và áp dụng policy dùng chung với FE-FND-02. Kết quả triển khai mới theo FET-12.

## 12. Vấn đề cần chốt

Chỉ đạo cuối 03/12/2026: tích hợp API thật trước, UI chốt tổng thể sau. `/staff/maker-checker` dùng actor/CSRF phiên thật; QA targetUserId lấy từ login `qa-maker`, không dùng4002 fixture. Smoke bốn role/privilege operations apply/replay đạt, role AUDITOR và CHECKER thêm cho target QA được thu hồi bằng cặp operation ngược. [Run-03](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md); browser critical flow, UI acceptance và merge chưa đóng.

Chốt tiếp 03/12/2026: người điều hành đồng ý cả 5 phương án P2. Preview v1 mới dùng shared workspace/controller FE-05: Admin nhập exact targetUserId từ QA (gợi ý tổng hợp 4002), chọn 4 operation và review trước gửi. Maker khác target; checker ADMIN + CHECKER khác maker và target. Không tạo API lookup hoặc xác nhận danh tính từ ID. Host API thật chưa mở write, production lookup và owner review giữ mở. Preview v2 §13 giữ nguyên. [Run-02](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md).

P2 ngày 03/12/2026: [readiness](../management/22-p2-maker-checker-readiness.md) phân biệt server idempotency/binding đã có với lựa chọn FE chưa chốt về nguồn targetUserId, action policy và retry/reload. Chưa mở role proposal/decision hoặc handler POST; metadata approval dùng chung bổ sung theo FE-05. Không đóng FET-12 từ phần đọc.

GAP-03 tìm target user, GAP-07 matrix và session capability, GAP-08 binding/retry admin. Định nghĩa role/permission và quản trị user đầy đủ thuộc OI-API-10/18 cần BA/BE chốt trước mở rộng.

## 13. FE-08-01-MOCK — bản xem ngày 21/11/2026

Preview độc lập `/admin/roles?rolePreview=v2` trình bày bốn operation của `RoleChangeRequest`, chỉ chọn `RoleCode` khi assign/revoke role và chỉ hiện `CHECKER` khi grant/revoke privilege. `targetUserId=4002` là fixture tổng hợp, không phải kết quả tìm user hoặc xác nhận user đủ điều kiện. Lý do tối đa 500 ký tự; bước review không gửi dữ liệu. Danh sách yêu cầu `ROLE_CHANGE` chỉ đọc từ `listApprovals` v2 mock và liên kết tới preview FE-05-02; không render payload/result tự do.

Không có handler POST `createRoleChange`, `approveRoleChange` hay step-up cho task con này. Nút tạo yêu cầu khóa cho đến khi GAP-03/07/08 và version runtime được chốt, rồi kiểm chứng FET-12/13 trên BE thật. Bản xem chưa phải UI cuối và không thay tiêu chí của FE-08-01.

## VP-15 ngày 04/12/2026

QA v1 dùng cờ VITE_QA_ROLE_EXACT_ID trên dev để nhập ID tổng hợp, xem lại payload discriminated và xác thực OTP trước proposal. Chi tiết ROLE_CHANGE hiển thị allowlist và chỉ mở quyết định ở ADMIN CHECKER khác maker/target. Frontend không tự gán quyền; server revoke phiên theo contract. Nguồn chọn target production thuộc VP-23. [Phiếu VP-15](../../integration-e2e-audit/evidence/VP-15/2026-12-04-220832-4a52adf/run.md).


## Cập nhật FINAL — 05/12/2026

FINAL v1: Admin có Vận hành dữ liệu, đề nghị PLACE/RELEASE legal hold, reason/scope allowlist, shared idempotency/OTP dialog; checker khác maker duyệt ở detail. Hiển thị hold ACTIVE và chặn CTA archive, server recheck dưới lock. Policy giữ nguồn/không purge được hiển thị rõ; không có raw-PIN setup trong actual v1 route.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].


## GO-LIVE — 05/12/2026

GO-LIVE / DEC-GOLIVE-002: /staff/roles mở ở production v1 cho Admin, không cần VITE_QA_ROLE_EXACT_ID. Target là native select từ GET /admin/users, không nhập tùy ý: keyset20, về đầu/tiếp theo, clear lựa chọn khi đổi trang, loading/error khóa submit, không self/CUSTOMER. Hiển thị ID/roles/CHECKER, không PII. Shared OTP/idempotency/maker-checker giữ nguyên; snapshot stale vẫn do server kiểm version. Không mở v2 preview writes.


## UI staff — 10/12/2026

Thiết kế lại card/form/button/icon theo yêu cầu người dùng, chỉ trình bày. Hành vi nghiệp vụ và contract không đổi. Shared và screen design ghi phạm vi; [phiếu thực thi](../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md). Chờ review UI.


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

Hiện vai trò và CHECKER độc lập. Yêu cầu đổi quyền chỉ có thể duyệt bởi Admin có CHECKER, đúng trạng thái và khác người tạo lẫn đích. FE giải thích điều kiện chưa đạt ngay tại chi tiết và giữ kiểm tra nội dung trước khi cho duyệt. [Phiếu và ảnh](../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md). Chờ người dùng review UI.

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Hiển thị tên vai trò, thao tác cấp hoặc thu hồi và đặc quyền phê duyệt bằng tiếng Việt ở bộ chọn, bước xem lại và chi tiết. Không thay đổi quyền của phiên hay điều kiện người duyệt độc lập. [Phiếu kiểm tra](../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

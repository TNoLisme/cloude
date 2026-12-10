# Hạn mức, vai trò và phê duyệt

Nguồn [BRD](<../../docs-common/02. BRD.md>) BP-005/007, BRL-008/012/032, [SRS](<../../docs-common/03. SRS.md>) UC-011/013, FR-031–033/050/051, AC-017/019/028, [API contracts](<../../docs-common/07. API contracts.md>) §5.6, §6.5, §8.5/8.8, [Security](<../../docs-common/design/04. security.md>) §5.3, [FE-05](../../docs-frontend/features/FE-05-limits-and-approvals.md), [FE-08](../../docs-frontend/features/FE-08-administration.md), [màn staff limit](../../docs-frontend/design/screens/STAFF-LIMIT.md) và [màn role](../../docs-frontend/design/screens/ADMIN-ROLES.md).

Chuẩn bị maker, checker khác người đủ permission/privilege theo loại yêu cầu, target QA và tài khoản để kiểm hậu điều kiện. Đối chiếu [bàn giao M6](../../docs-frontend/management/19-m5-open-items-m6-handoff.md) và GAP-03/07/08. Kiểm chức năng bắt buộc theo SRS kể cả khi FE chỉ có preview. Nếu contract đã đủ thì ghi thiếu entry/action FE tương ứng. Ca phụ thuộc ngữ cảnh/nguồn định danh chưa chốt ghi Blocked riêng và tiếp tục ca BE hợp đồng rõ trong QA.

## E2E-ADM-01

**Cấu hình hạn mức có kiểm soát.** Operation `createLimitChange`, `approveLimitChange`, `getApproval`, `getLimits`, `verifyStepUp`.

**Lượt kiểm sau DEC-AUDIT-002 (03/12/2026):** dùng trần MVP inclusive **50.000.000,00 VND/lệnh, 100.000.000,00 VND/ngày** và CUSTOMER default đã provision **5M/20M**. Đây là kỳ vọng mới để chạy lại, không sửa kết quả evidence 29/11. Ghi cấu hình thực tế; proposal/APPROVE thiếu hoặc sai trần phải 503, vượt một trần 0,01 VND phải 422 `LIMIT_OUT_OF_POLICY`, đúng trần được phép xét các điều kiện khác. Có ca policy bị hạ giữa proposal/APPROVE, approve phải kiểm lại; REJECT vẫn dùng được. Sau approve/cutover kiểm transfer và usage ở cả CUSTOMER/ACCOUNT, không tự cấp trần hoặc reset counter. Mốc OTP vẫn `>=10M`/`>20M`, độc lập với limit; số dư và policy khác vẫn có thể từ chối transfer dù nằm trong trần.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Maker chọn target/scope được phép, nhập giá trị và lý do, xác thực theo policy rồi gửi. Tạo yêu cầu chờ duyệt và audit, hạn mức khách hàng chưa đổi. | Ảnh form/review và chi tiết chờ duyệt, báo cáo approval/limit trước duyệt |
| B | Checker khác người mở chi tiết, step-up đúng binding rồi approve. Yêu cầu áp dụng, kiểm hạn mức ở đúng scope và đúng mốc effective/cutover. Chạy ca reject riêng, hạn mức giữ nguyên. | Ảnh màn quyết định và kết quả, quan sát hạn mức khách hàng, audit và config |
| C | Ca giá trị ngoài chính sách, thiếu quyền, maker tự duyệt, đổi nội dung sau challenge, replay/xung đột/stale theo API. Cùng intent không áp dụng hai lần và không có thay đổi ngoài scope. | Ảnh lỗi đại diện, Problem codes và hậu điều kiện BE |

## E2E-ADM-02

**Cấp hoặc thu role/privilege.** Operation `createRoleChange`, `approveRoleChange`, `getApproval`, `getSession`, `verifyStepUp`. Dùng target synthetic có định danh từ nguồn được chốt và tài khoản tách biệt cho từng kịch bản.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Admin Maker tạo đề xuất gán/thu role hoặc cấp/thu CHECKER với lý do và step-up theo contract. Target giữ quyền cũ trong lúc chờ duyệt. | Ảnh đề xuất và trạng thái chờ, session/permissions trước duyệt và audit |
| B | Admin Checker khác maker approve, đối chiếu `APPLIED`, thay đổi thực tế ở target và hành vi của phiên cũ/phiên đọc mới theo policy. Chạy một yêu cầu reject và kiểm quyền giữ nguyên. | Ảnh kết quả và target mở/không mở được hành động theo quyền, báo cáo identity/audit |
| C | Kiểm sai quyền, self-approve, target hoặc đề xuất stale, challenge không khớp, và replay theo vectors. Đối chiếu các dạng thay đổi role/privilege đã chốt và ghi dạng nào chưa có đường trên FE. | Ảnh lỗi đại diện, kết quả theo loại thay đổi và hậu điều kiện |

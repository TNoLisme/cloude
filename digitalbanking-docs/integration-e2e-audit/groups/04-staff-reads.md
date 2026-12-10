# Tra cứu vận hành theo quyền

Nguồn [BRD](<../../docs-common/02. BRD.md>) BP-004, BR-007/038, [SRS](<../../docs-common/03. SRS.md>) UC-004/008/009/010/012, AC-024/027, [API contracts](<../../docs-common/07. API contracts.md>) §3.5–3.6 và §8.2/8.4/8.8, [Security](<../../docs-common/design/04. security.md>) §5, [FE-06](../../docs-frontend/features/FE-06-operations-and-fraud.md), [FE-05](../../docs-frontend/features/FE-05-limits-and-approvals.md), [tra cứu khách hàng](../../docs-frontend/design/screens/OPS-CUSTOMER.md) và [chi tiết duyệt](../../docs-frontend/design/screens/STAFF-APPROVAL-DETAIL.md). Đối chiếu [bàn giao M4 BE](../../docs-frontend/management/12-m4-be-handoff.md), [M4 Security](../../docs-frontend/management/13-m4-security-handoff.md) và GAP-07. Ghi riêng điểm khác quyền Auditor giữa SRS và bàn giao, cùng owner cần đồng bộ.

## E2E-OPS-01

**Tra cứu chính xác theo ID hoặc reference.** Dùng Operations, Admin, Auditor, Customer và hồ sơ/giao dịch QA có scope. Operation `getAdminCustomer`, `getAdminCustomerAccounts`, `getAccount`, `listTransactions`, `getTransaction`, `getTransfer` theo phạm vi nào yêu cầu UI/API.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Vào workspace bằng từng role, tra customer ID, danh sách/chi tiết tài khoản và giao dịch theo scope và entry được chốt. So khớp data, trạng thái, reference và masking. Với operation có API và thiếu entry UI đã được yêu cầu, ghi thiếu FE theo nguồn. | Ảnh kết quả theo role, request/status/field được phép |
| B | Chạy ma trận role trên các GET cần kiểm. So sánh role được phép, role bị từ chối, bản ghi thiếu và sai phạm vi. Mở URL trực tiếp sau OTP với Auditor và tài khoản không có quyền. | Ảnh workspace hoặc màn từ chối, ma trận API, audit denial nếu yêu cầu |
| C | Đổi actor trong cùng browser và quay lại URL cũ. Scope và menu/action tương ứng, cache của phiên trước không xuất hiện. | Ảnh trước/sau đổi phiên, tóm tắt network |

## E2E-OPS-02

**Đọc yêu cầu phê duyệt.** Chuẩn bị request limit/role của các maker khác nhau và checker với quyền theo loại. Operation `listApprovals`, `getApproval`.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Mở danh sách đã có dữ liệu, lọc và mở một chi tiết của mỗi loại theo scope. Kiểm type, maker, trạng thái, thời điểm, payload kết quả phù hợp schema và dữ liệu trên UI. | Ảnh danh sách và hai loại chi tiết có dữ liệu, response đã lọc |
| B | Dùng maker khác và checker khác loại, đổi filter hoặc mở trực tiếp reference ngoài scope. Chỉ thấy dữ liệu trong quyền theo §8.8.5, bộ lọc không mở rộng scope, chi tiết ngoài scope trả lỗi đúng contract. | Ảnh empty/lỗi, ma trận actor/type/scope và API result |

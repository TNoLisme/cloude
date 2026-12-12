# Phiếu chạy FE-08-RBAC-REVIEW / run-01

## 1. Định danh và đầu vào

- Ngày/người: 13/12/2026 Asia/Bangkok / Codex.
- Task: đánh giá mức phù hợp role theo câu hỏi trong chat, liên quan FE-08/05/07 và GAP-07.
- SHA nền: 317980356c22004fb369ea2d8fad19ae276eeab7. Working tree dirty có sẵn từ các task trước; không sửa code.
- BE: cùng checkout; không gọi API hoặc chạy runtime. Contract v1 hiện hành1.10.0.
- Mức chứng minh: chỉ đọc source/docs, không phải test runtime.
- Nguồn: FE README/tracker FE-08-01; FE-08/FE-07; design ADMIN-ROLES; standards auth/UI/testing và lifecycle/template đã đọc trong chat; common07 §3.4–3.5/8.8; security §4.5.3; OpenAPI RoleChangeRequest và directory đọc ở task trước.

## 2. Kiểm tra sẵn sàng

Người dùng hỏi: “như vậy theo như dự án hiện tại thì nó đã phù hợp chưa hay cần chỉnh sửa gì để phù hợp với role”. Cho phép đánh giá/đề xuất, chưa phải chốt thay đổi policy. Không tự nâng yêu cầu thành tách role đăng nhập hoặc cấm các role kết hợp. Không có quyết định nghiệp vụ mới để ghi DECISIONS.

## 3. Đối chiếu source và kịch bản

- Common07 xác định CHECKER là privilege, maker khác checker theo approval, Auditor có đọc/export, Admin/Operations có AUDIT_READ. Vì vậy chung shell/menu đọc audit không đồng nghĩa mang role Auditor.
- FE model.ts canMake/canDecide: ADMIN tạo role changes, OPERATIONS/ADMIN tạo limit changes; quyết định thêm CHECKER, PENDING, khác maker và khác target cho role changes.
- V1StaffWorkspace.tsx: mayApprovals chỉ Operations/Admin; mayProposeRole chỉ Admin; audit cho ba role staff. Header hiện chỉ ghi Khu vực nhân viên; menu Tạo và duyệt thay đổi gộp chức năng.
- feature-policy.ts và AuditSearch.tsx: export audit hiển thị theo AUDITOR.
- BE AdminAuthorization.java lấy actor từ trusted principal, kiểm authority/privilege; ApprovalRequest.java và IdentityRoleCommandService.java kiểm maker/checker/target khác nhau cho role changes.
- Chưa xác minh toàn bộ endpoint/security chain hoặc vận hành deployment; không tuyên bố hệ thống đã nghiệm thu RBAC từ source review này.

## 4. Đối chiếu hoàn thành

| Hạng mục | Expected | Actual | Mức/kết quả |
|---|---|---|---|
| Mô hình role/privilege | Theo common07 | Các gate đã đọc phù hợp với mô hình maker/checker theo từng request | Source review |
| Auditor | Không được tạo/duyệt chỉ nhờ AUDITOR | Không mở approvals/role form cho AUDITOR-only; export audit có gate riêng | Source review |
| UX nhận biết vai trò | Người dùng phân biệt trách nhiệm | Header chung, menu gộp; cần làm rõ | Đề xuất, chưa triển khai |
| Runtime/negative tests | Chặn self-approve/cross-role/URL | Không chạy trong lượt hỏi đáp này | Chưa chạy |

Lệnh thật: rg/Get-Content đọc các nguồn trên, git status --short, git rev-parse HEAD; không chạy tests do không đổi executable code.

## 5. Tài liệu và review

Phiếu/tracker lưu kết quả đánh giá; không thay feature/design/contract vì chưa có implementation hoặc quyết định mới. Đề xuất: hiển thị roles/CHECKER, tách vùng tạo/theo dõi và vùng duyệt theo quyền; Auditor ưu tiên tác vụ đọc/audit/export; thông báo lý do không được duyệt. Mọi phần lọc danh sách phải giữ server scope hiện hành, không ngầm bổ sung API hoặc nới quyền. Đây là đề xuất FE, chưa được người dùng duyệt.

## 6. Kết quả

Mô hình hiện tại phù hợp đặc tả MVP ở các điểm đã đọc. Nên chỉnh UX để người dùng nhận biết quyền/trách nhiệm, không cần đổi sang ba loại phiên. Nếu muốn cấm một người vừa maker vừa checker ở mọi request, hoặc cấm kết hợp Auditor với vai trò ghi, đó là thay đổi policy cần chốt trong nguồn chung với owner phù hợp. Không commit/push/merge, không đóng GAP/task cha.

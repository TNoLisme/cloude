# STAFF-APPROVAL-DETAIL — Chi tiết và quyết định phê duyệt

> Trong bản FE-REL-V1-AUDIT-14, loại mới hiển thị metadata. Thao tác duyệt Limit/Role dùng OTP và giữ đối chiếu/guard hiện có.

> M4 v1 ngày 27/11/2026: route `/staff/approvals/{approvalId}` đã nối GET v1 và chỉ hiển thị metadata có schema; `payload/result` không render, nút quyết định khóa. Browser/detail có dữ liệu đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | STAFF-APPROVAL-DETAIL |
| Trạng thái UI | Preview mock metadata chỉ đọc — chưa chốt thiết kế cuối |
| Route đích | /staff/approvals/:approvalId (đề xuất) |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]], [[digitalbanking-docs/docs-frontend/features/FE-08-administration.md]] |
| Task thực hiện | FE-05-02, FE-08-01 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

FE-05-02-MOCK dùng `getApproval` v2 Draft FE/mock. Theo chốt người phụ trách FE 19/11/2026, preview staff độc lập chỉ hiển thị metadata có schema; `payload/result` object tự do không render. GAP-07/08 vẫn mở.

## 2. Bố cục và thứ tự vùng

Chi tiết hiển thị ID, loại, đối tượng, trạng thái, maker/checker, thời điểm và correlation ID từ response. Nút phê duyệt/từ chối vô hiệu hóa; không gọi POST hoặc verify step-up.

## 3. Component và cấu hình

## 4. Style và kích thước

## 5. Trạng thái và tương tác

Loading/403/404/lỗi chung không lộ raw Problem hoặc payload; có quay về danh sách và thử lại.

## 6. Responsive

## 7. Accessibility và nội dung

## 8. Cập nhật khi triển khai

## 9. Nhật ký

03/12/2026 run-03: quyết định thật mở trong workspace `/staff/maker-checker`, actor/CSRF từ session; `/staff/approvals/:id` giữ màn đọc metadata hiện hữu. UI chốt tổng thể sau theo chỉ đạo mới. [Evidence](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md).

03/12/2026 — P2 preview v1 riêng bổ sung review payload theo allowlist request fields, kiểm target mapping, không render version/arbitrary JSON. Checker đủ điều kiện xem quyết định APPROVE/REJECT/note rồi review lần nữa. Khóa body trong step-up/unknown; 409 refetch; 403 xóa dữ liệu/khóa workspace. Không suy ra APPLIED từ APPROVED. Chờ duyệt UI; host API thật vẫn chỉ đọc. [Run-02](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-02.md).

03/12/2026 — P2: v1 detail bổ sung maker/checker kèm userId, decidedAt, appliedAt và decisionNote từ response schema. Null/missing hiển thị “—”; APPLIED/APPROVED giữ đúng status server. Nút “Cập nhật trạng thái” gọi lại GET exact approvalId, khóa trong lúc fetch; metadata cũ không hiển thị khi refetch lỗi, gồm 403. Không render payload/result hoặc mở mutation. Chưa kiểm API/browser hoặc duyệt UI; [evidence](../../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-01.md), [câu hỏi mutation](../../management/22-p2-maker-checker-readiness.md).

19/11/2026: bản demo đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-05-02-MOCK/2026-11-19-65bd72f/run-01.md]].

## FE-FND-03-UIUX — 04/12/2026

Navigation staff vẫn chỉ mở theo policy, active đúng mục khi xem detail; theme/focus theo shared. Không thay quyết định, quyền, idempotency hoặc step-up. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Approval detail kế thừa shell/card/control/type mới; giữ trường quyết định/checker/applied status, OTP/review/maker khác checker và retry guards nguồn. Không suy ra reviewer đã duyệt từ visual refresh. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.

## Ghép MVP FE–BE ngày 08/12/2026

Người dùng yêu cầu merge vào nhánh tích hợp trong chat 08/12/2026. Bản ghép dùng FE frontend@01ec3d1b và BE audit-E2E@016a0a74, OpenAPI 1.5.0/Flyway V39. Giao diện customer Banking Essential có mục đích chuyển tiền và panel advisory, giữ mã nháp cùng intent. Staff dùng các thao tác account status, legal hold, role, limit, fraud, audit và maintenance từ bản audit, bổ sung route maker-checker của FE. Shell áp dụng theme mới. API v1 tiếp tục cookie/CSRF và quyền server, preview MSW theo cờ dev/test. Toolchain Node22/pnpm10.34.9; CI thêm nhánh codex/fe-be-v1-integration. Kết quả kiểm chứng và trạng thái merge tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].

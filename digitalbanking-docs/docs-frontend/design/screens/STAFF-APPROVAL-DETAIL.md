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

Giữ các thao tác LIMIT_CHANGE, ROLE_CHANGE, ACCOUNT_STATUS_CHANGE và RETENTION_HOLD đã audit, cùng kiểm tra target, maker/checker và trạng thái server. Route /staff/maker-checker của FE được đưa vào cùng workspace. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].


## FE-MONEY-INTEGER-UI — 10/12/2026

Các giá trị dùng formatter Money chung bỏ ,00 khi phần lẻ bằng0; giữ nguyên phần lẻ thực khác0 theo chốt người dùng trong chat. Không làm tròn/cắt, không đổi dữ liệu/schema/API. Shared design/standards và [phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md) ghi chi tiết.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

## Control quay lại — 12/12/2026

Control quay lại trong source/preview của màn kế thừa BackButton/BackLink có ArrowLeftOutlined, nền xanh nhạt, min44px, hover/focus/disabled và chữ wrap theo [shared navigation](../shared/02-layouts-and-navigation.md). Giữ destination/callback/flow/permissions hiện có; không đổi API. [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

Màn chi tiết và vùng đối chiếu dùng decisionBlockReason để giải thích trạng thái đã xử lý, người tạo đề xuất, người đích khi thay đổi quyền, thiếu CHECKER hoặc vai trò không phù hợp. Kiểm tra nội dung chi tiết trước khi bật hành động. Nút bị khóa của luồng hạn mức và vai trò liên kết giải thích bằng aria-describedby. Trở về danh sách giữ phạm vi đã chọn khi còn cùng phiên và component. [Phiếu và ảnh](../../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md). Chờ người dùng review UI.

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Hiển thị tên đối tượng, thao tác, vai trò và trạng thái bằng tiếng Việt. Giữ nguyên mã truy vết, người tạo, người duyệt và các mốc thời gian thực có. [Phiếu kiểm tra](../../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

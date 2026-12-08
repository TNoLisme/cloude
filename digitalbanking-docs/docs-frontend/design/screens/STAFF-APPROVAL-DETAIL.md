# STAFF-APPROVAL-DETAIL — Chi tiết và quyết định phê duyệt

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

19/11/2026: bản demo đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-05-02-MOCK/2026-11-19-65bd72f/run-01.md]].

- 04/12/2026, VP-13. V1 dùng Panel và Descriptions hiện có để bổ sung người xử lý, thời điểm quyết định và thời điểm áp dụng khi API có giá trị. Giữ nút duyệt/từ chối khóa và chỉ render metadata được phép. [Phiếu và ảnh](../../../integration-e2e-audit/evidence/VP-13/2026-12-04-210822-4dd6c11/run.md).

- VP-13 FET-09 v1. Chi tiết LIMIT_CHANGE dùng Panel và Descriptions để hiển thị phạm vi, current/proposed, thời điểm và người xử lý. Hai hành động xuất hiện khi approval PENDING, snapshot đủ, checker khác maker. Modal giữ request trong lúc xác minh OTP. Sau đó tải lại trạng thái server. [Ảnh và kiểm chứng](../../../integration-e2e-audit/evidence/VP-13/2026-12-04-212756-4dd6c11/run.md).

## VP-14 ngày 04/12/2026

VP-14 kiểm lại metadata cho LIMIT_CHANGE và ROLE_CHANGE theo scope đọc. Hành động quyết định của LIMIT_CHANGE thuộc VP-13, ROLE_CHANGE thuộc VP-15. [Phiếu VP-14](../../../integration-e2e-audit/evidence/VP-14/2026-12-04-215431-428562b/run.md).

## VP-15 ngày 04/12/2026

ROLE_CHANGE v1 thêm allowlist target/operation/role hoặc CHECKER. Checker hợp lệ có thể duyệt/từ chối khi PENDING; modal OTP giữ cùng ý định và tải trạng thái từ server sau khi ghi. [Phiếu VP-15](../../../integration-e2e-audit/evidence/VP-15/2026-12-04-220832-4a52adf/run.md).


## Cập nhật FINAL — 05/12/2026

FINAL thêm RETENTION_HOLD, hiển thị operation/holdId/scope/reasonCode, Admin+CHECKER khác maker mới có nút duyệt/từ chối. Shared ApprovalActionDialog ràng buộc OTP và idempotency; server403/409 vẫn là nguồn quyết định.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].


## GO-LIVE / Account status

Staff account detail có AccountStatusProposal: chọn trạng thái khác hiện tại, mã lý do bounded, cảnh báo closure chỉ khi số dư0 và không thể mở lại; review trước shared OTP dialog. Account đã CLOSED chỉ thông báo terminal. Approval list/filter thêm ACCOUNT_STATUS_CHANGE; AccountStatusDecision hiển thị accountId/previousStatus→status/reasonCode, kiểm targetId khớp payload và role/checker/maker/status trước nút duyệt/từ chối. Route /staff/accounts/:id và /staff/approvals/:id giữ nguyên; không thêm screen hoặc quyền client. Async/error/focus theo ApprovalActionDialog hiện hữu.


Review tạo AccountStatus dùng title “Xác nhận đề xuất trạng thái”, không dùng title legal hold; regression trong AccountStatusActions.test. Focus outline theo DEC-GOLIVE-009/shared foundations.


GO-LIVE focus lifecycle: shared ApprovalActionDialog capture opener khi mount và restore sau unmount nếu node còn connected/enabled; không lấy focus khỏi dialog khác, cho phép return vào parent modal. Conditional parent unmount từng bỏ qua Ant Design afterClose nên focus về body; native và RTL đã tái hiện lỗi. Route/user change không focus node đã bị loại khỏi DOM.

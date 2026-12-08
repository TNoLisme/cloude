# STAFF-TX — Tra soát giao dịch nhân viên

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.1 / 03/12/2026 |
| Trạng thái | Có UI v1 — chờ review và browser/API thật |
| Screen ID | STAFF-TX |
| Route | /staff/transactions và /staff/transactions/:reference |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-04-transaction-history.md]] |
| Task | FE-04-01-STAFF-LOOKUP (P1), thuộc FE-04-01; liên quan FE-06-01 |
| Source | Working tree trên c1092cc; src/features/staff/v1/StaffLookup.tsx, StaffLookup.module.css, staff-lookup-api.ts; chưa commit |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

SRS UC-009/FR-027–030/039–040; common 07 §3.4–3.6/8.4; OpenAPI v1.3.0 listTransactions/getTransaction. Operations/Admin/Auditor đọc theo scope server. Không có thao tác ghi; không mở phone search/GAP-03. Không coi baseline khung tài liệu 09/11 là phê duyệt UI mới.

## 2. Bố cục và thứ tự vùng

Shell staff hiện hành → Heading Tra soát giao dịch → Panel Tra cứu theo mã → bộ lọc khi ở list / link về danh sách khi ở detail → trạng thái tải/lỗi → danh sách và phân trang hoặc Descriptions chi tiết.

## 3. Component và cấu hình

Form reference và nút Xem giao dịch chỉ bật khi hợp lệ. Form lọc có label Customer ID, Account ID, from inclusive/to exclusive (ISO có múi giờ), minAmount/maxAmount (Money 2 chữ số), status và direction. Direction cần accountId. Lọc reset page 0; Xóa bộ lọc về mặc định. Page size 20; không gửi sort, server dùng thứ tự mặc định. URL chứa allowlist filter an toàn; back/reload phục hồi.

Danh sách dạng ul/li, mỗi dòng reference link, amount/currency, status, direction, counterparty masked và createdAt; header phụ asOf. Trang trước/sau theo page.first/last; page vượt total được sửa về trang cuối. Chi tiết có reference, Money, trạng thái/chiều bằng chữ, source/destination masked và link account detail, counterparty, nội dung, createdAt/completedAt/failedAt, correlation. Không render raw failureMessage/Problem detail/fraud object.

## 4. Style và kích thước

StaffLookup.module.css: form flex wrap/gap12, input/select min-height38/border1/radius6; item grid/gap6/padding16px và border-bottom; paging flex wrap/gap12; text dài wrap. Descriptions một cột. Dùng Panel/Heading và shell hiện hành.

## 5. Trạng thái và tương tác

Pending có role=status và spinner; filter/reference/ID lỗi chặn GET; empty có thông báo Không có giao dịch phù hợp. Error network có nút thử lại; 403/404 thông báo an toàn và link về list, không render dữ liệu cũ khi query lỗi. Button/form khóa khi ending. Query key prefix staff-v1 và user/roles/filter/reference; không lưu vào browser storage. Shared client callback của host xử lý hết phiên/403, cancel và xóa cache.

## 6. Responsive

<=767px các label full-width, paging space-between, dòng nội dung overflow-wrap:anywhere. Browser 360/768/1440 chưa kiểm trong lượt này.

## 7. Accessibility và nội dung

Label bọc input/select; form submit bằng Enter; link điều hướng native. Pending role=status, lỗi role=alert. Focus/zoom/screen reader thực tế còn kiểm browser.

## 8. Cập nhật khi triển khai

[Phiếu chạy và checks](../../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md). Review UI, API/browser critical flow và FET-13/14 còn mở; không merge/push.

## 9. Nhật ký

03/12/2026: bổ sung UI v1 tra soát theo filter/reference, account detail và liên kết; kiểm chứng FE qua MSW, chi tiết kết quả theo phiếu.

## FE-FND-03-UIUX — 04/12/2026

Shell staff có active navigation cho list/detail và skip link; StaffLookup CSS dùng token chung, giữ query và quyền hiện hành. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

V1 staff transaction read kế thừa shell trắng, table/control/card/font và focus scoped. Policy user/session/filters/exact lookup/read-only và endpoint hiện có không đổi. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.
## Ghép MVP FE–BE ngày 08/12/2026

Staff tra cứu bằng bộ lọc/page hoặc reference qua StaffLookup mới. Account detail giữ dữ liệu masked và thao tác đề xuất trạng thái của audit theo quyền. API read và mutation tiếp tục được tách theo thao tác người dùng. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].

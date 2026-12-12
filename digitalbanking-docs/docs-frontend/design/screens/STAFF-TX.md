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


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

## FE-04-01-TX-READABILITY — 12/12/2026

TransactionAmount (src/shared/ui) dùng formatter Money chính xác hiện có, CREDIT → +/token success xanh #237a52; DEBIT → −/token error đỏ #b53a3a. INTERNAL/enum không biết giữ trung tính không dấu, vì không được tự chọn góc nhìn khác API. Dấu hỗ trợ phân biệt ngoài màu. Áp các số tiền theo direction response ở history customer list/detail/recent, home v1 và staff list/detail. Số dư, hạn mức, review và receipt không có direction không suy diễn thành dòng tiền đã ghi nhận. Không đổi amount/payload/BE/precision/timezone. Back controls theo shared navigation, chờ review UI; [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Nhãn trường customerId và accountId lần lượt là “Mã khách hàng” và “Mã tài khoản”. Giữ nguyên điều kiện nhập của từng bộ lọc. [Phiếu kiểm tra](../../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

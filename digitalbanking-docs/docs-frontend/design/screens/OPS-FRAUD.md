# OPS-FRAUD — Cờ rủi ro

> M6 v1 ngày 29/11/2026: `/staff/risk` nối POST thẩm định theo DEC-INT-026. Operations có nút mở modal trên cờ `OPEN` hoặc `UNDER_REVIEW`. Modal hiển thị ID và reference, chọn ALLOW/BLOCK/ESCALATE/CLOSE, mô tả tác động và ghi chú tùy chọn. Kết quả read-only gồm quyết định, người và thời điểm thẩm định. Sau 409 hoặc kết quả không rõ, dùng thao tác đối chiếu theo reference và đúng flagId. [M6 run-03](../../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-03.md).

> M7 v1 áp dụng điều hướng xuống dòng và giữ nội dung trong viewport nhỏ theo shell staff. Kiểm chứng Chrome tại [M7 run-01](../../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md).

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | OPS-FRAUD |
| Trạng thái UI | Có source UI, có phần chờ cập nhật |
| Route trong code | /staff/risk |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-06-operations-and-fraud.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/staff/ReadOnlyPages.tsx dòng 24–288](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/staff/ReadOnlyPages.tsx#L24-L288)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

BankingLayout staff → Heading Cờ rủi ro → Alert info giải thích cảnh báo → Panel filters/table → Tải thêm → Drawer Chi tiết cờ rủi ro.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| FRAUD-NOTICE | Alert info showIcon | Cờ rủi ro là cảnh báo theo quy tắc..., mô tả đánh giá best-effort | Tĩnh |
| FRAUD-RULE | Select allowClear | Quy tắc, Tất cả quy tắc, LARGE_TRANSFER/HIGH_FREQUENCY | Map ruleId |
| FRAUD-TRANSFER | Input | Transfer ID, UUID tùy chọn | Map transferId |
| FRAUD-TIME | Datetime-local | Từ/Đến, to > from | UTC filter |
| FRAUD-ACTIONS | Button primary + Button | Lọc / Cập nhật | Apply/refetch |
| FRAUD-TABLE | Table | rowKey flagId, scroll.x1000, pagination=false | Xem mở drawer |
| FRAUD-COLUMNS | 6 cột | Thời gian VN, Quy tắc, Phiên bản, Giao dịch, Lý do cảnh báo, Chi tiết | Read-only |
| FRAUD-MORE | Button | Tải thêm, loading next page | Cursor |
| FRAUD-DRAWER | Drawer width520 | Chi tiết cờ rủi ro | Clear selected khi đóng |
| FRAUD-DETAIL | Descriptions một cột | flagId/transferId/ruleId/ruleVersion/reason/detectedAt và allowlist chung nếu có | Null thành —, date format |

## 4. Style và kích thước

Panel/filter/table/flow-alert/Drawer theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]]. Alert margin-bottom24. Chi tiết Xem là Button link size small. Drawer global max-width100vw.

## 5. Trạng thái và tương tác

Pending Table loading. Empty text Chưa có dữ liệu phù hợp. Query error dùng ErrorPanel retry. Dedupe flagId, selected row mở Drawer. Source chưa có action review decision, severity/status filter hay link reference mới.

## 6. Responsive

Table vùng cuộn1000, filter full-width tối đa767 và sidebar/drawer theo staff layout. Không chuyển sang mobile cards. Drawer detail tối đa viewport.

## 7. Accessibility và nội dung

Warning có text giải thích rủi ro. Labels đủ theo source, status của table render dữ liệu hiện có. Cần QA keyboard/vùng cuộn/drawer row context và long reason.

## 8. Cập nhật khi triển khai

FE-06-02 triển khai endpoint và DTO mới, severity/status/reference, review action theo permission. GAP-11 chốt phạm vi Option B. File này được cập nhật phần đọc và phần review khi code tương ứng xuất hiện.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## 10. Phần UI chưa có code

### Form và dialog review ALLOW/BLOCK/ESCALATE/CLOSE

### Severity/status filter và trạng thái review theo contract mới

## FE-06-02-MOCK — preview fraud chỉ đọc ngày 20/11/2026

Route demo `/staff/risk?fraudPreview=v2` là preview staff độc lập với dữ liệu tổng hợp. Bố cục gồm heading, thông báo cờ là dấu hiệu cần rà soát, chọn kịch bản mock, lọc status/severity, danh sách flag, phân trang và chi tiết mở từ item hiện có. Chi tiết chỉ render field có schema (`flagId`, `transferReference`, `customerId`, `rule.code/version`, `severity`, `status`, `createdAt`, quyết định/reviewer/time nếu có và `correlationId`); không render `matchedValue` chưa có allowlist. Bốn nút quyết định review disabled. Không gọi GET detail hoặc nối transfer. Giao diện còn là demo chờ thiết kế cuối, quyền/tác động nghiệp vụ còn GAP-07/11. [[digitalbanking-docs/docs-frontend/evidence/FE-06-02-MOCK/2026-11-20-ec8d548/run-01.md]].

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

## FE-FND-03-UIUX — 04/12/2026

Shell staff có NavLink/active/skip link và contrast; primitive/token dùng chung, giữ quyền review/quyết định và response server. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Risk/review form giữ actor/privilege/reviewDenied/unknown guard và audit behavior. Chỉ shell trắng, cards/control/type/focus scoped mới; không đổi điều kiện enable action hoặc thêm thông tin chưa allowlist. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-MONEY-INTEGER-UI — 10/12/2026

Các giá trị dùng formatter Money chung bỏ ,00 khi phần lẻ bằng0; giữ nguyên phần lẻ thực khác0 theo chốt người dùng trong chat. Không làm tròn/cắt, không đổi dữ liệu/schema/API. Shared design/standards và [phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md) ghi chi tiết.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Danh sách cờ trình bày loại quy tắc, mã giao dịch, thời gian, mức độ và trạng thái. Chi tiết giữ mã quy tắc cùng phiên bản. Màn riêng /staff/advisory nhóm lượt đánh giá, giao dịch và kết luận thành ba cột ở vùng rộng, xếp dọc ở vùng hẹp. Chỉ mở dữ liệu kỹ thuật khi cần đối chiếu. [Phiếu kiểm tra](../../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

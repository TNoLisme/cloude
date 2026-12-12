# STAFF-AUDIT — Nhật ký kiểm toán

> M4 v1 ngày 27/11/2026: shell staff đã nối GET danh sách và chi tiết `/api/v1/audit`; chỉ hiển thị metadata, export vẫn khóa. Browser, masking và correlation đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | STAFF-AUDIT |
| Trạng thái UI | Có source UI, có phần chờ cập nhật |
| Route trong code | /staff/audit |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-07-audit.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/staff/ReadOnlyPages.tsx dòng 24–288](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/staff/ReadOnlyPages.tsx#L24-L288)

Mô tả theo component và CSS của commit trong metadata. Quy tắc đích theo đặc tả tính năng liên kết và công việc trong tracker.

## 2. Bố cục và thứ tự vùng

BankingLayout staff → Heading Nhật ký kiểm toán/subtitle read-only → Panel → filter form → ErrorPanel → vùng bảng → Tải thêm → Drawer chi tiết.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| AUDIT-KIND | Input | Loại sự kiện, name kind, max80 | Map eventType |
| AUDIT-ACTOR | Input | Actor ID, placeholder UUID tùy chọn, regex UUID | Map actorId |
| AUDIT-TIME | Input datetime-local | From/to, to > from | UTC filter |
| AUDIT-FILTER | Button primary + Button | Lọc / Cập nhật | Set filters / refetch |
| AUDIT-TABLE | Table | rowKey eventId, pagination=false, scroll.x1200, loading isPending | Xem mở drawer |
| AUDIT-COLUMNS | 7 cột | Thời gian VN, Sự kiện, Người thực hiện (— khi rỗng), Đối tượng, Kết quả Status, Tóm tắt, Chi tiết | Read-only |
| AUDIT-MORE | Button loading | Tải thêm ở panel-bottom | Cursor next page |
| AUDIT-DRAWER | Drawer width520 | Chi tiết sự kiện, open theo selected | onClose clear selected |
| AUDIT-DETAIL | Descriptions column1 | eventId/eventType/actorId/targetType/targetId/outcome/occurredAt/correlationId/summary trong allowlist | Datetime format, outcome Status, null thành — |

## 4. Style và kích thước

Table/filter/Alert theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]]. Chi tiết dùng Button link size small. Drawer width520 và global max-width100vw. .table-region cuộn trong vùng, table cells12px/header theme.

## 5. Trạng thái và tương tác

Infinite query nối pages/dedupe eventId. Table pending spinner; locale empty Chưa có dữ liệu phù hợp. ErrorPanel retry fetchNextPage nếu lỗi trang sau, còn lại refetch. Drawer lấy selected row trực tiếp, không gọi detail endpoint riêng trong source.

## 6. Responsive

M7 v1 dùng điều hướng staff dạng hàng có xuống dòng đến 767 px. Thanh phiên cũng có thể xuống dòng. Nội dung Audit list và detail có thể ngắt dòng các mã/sự kiện dài để giữ chiều rộng trang. Phép đo trên bản build v1 ghi tại [M7 run-01](../../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md).

Staff sidebar76 ở640–1023, dưới640 mở drawer nav. Bảng giữ scroll.x1200 kể cả mobile, filter full-width tối đa767. Drawer rộng tối đa viewport. Không có mobile cards cho audit trong source.

## 7. Accessibility và nội dung

Labels/time validation, Table/Drawer dựa semantics của Ant, Button Xem có text chung nên cần kiểm chứng phân biệt row qua keyboard/screen reader. Detail allowlist chặn raw field ngoài danh mục source.

## 8. Cập nhật khi triển khai

FE-07-01 đổi /audit/page và detail API/DTO, GAP-07/12 chốt export. Cập nhật AUDIT-* khi đổi columns/filter/export. Thiết kế export chưa có code ở source, phần dưới chờ thực hiện.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## 10. Phần UI chưa có code

### Dialog hoặc panel xuất audit

### Trạng thái tải file và kết quả export

### Audit Export M6 v1 · đã chốt ngày 29/11/2026

Trên danh sách `/staff/audit`, action **Xuất nhật ký** dành cho `AUDITOR`. Hộp xác nhận hiển thị reference đang áp dụng, CSV/JSONL và số dòng tối đa từ 1 đến 10.000, mặc định 10.000. Export dùng filter đã áp dụng từ nút Tra cứu và bỏ tham số phân trang. Trong lúc tải, khóa nút gửi lại và cho dừng chờ. Khi nhận 413, giữ filter và hướng dẫn thu hẹp bộ lọc. Lỗi 403 khóa xuất trong màn hiện hành và hiện mã hỗ trợ, 429 có Retry-After khóa xác nhận đến thời điểm cho phép. FE chuyển file cho trình duyệt khi API trả đúng MIME và attachment có tên hợp lệ. Kết quả [M6 run-02](../../evidence/FE-REL-V1-M6/2026-11-29-b368888/run-02.md).

## FE-07-01-MOCK — preview audit ngày 21/11/2026

Mở `/staff/audit?auditPreview=v2` để xem danh sách audit mock, bộ lọc actor/action/outcome/from/to, trạng thái rỗng/chậm/lỗi/403 và phân trang. Nút “Xem chi tiết” tới `/staff/audit/{auditId}?auditPreview=v2` gọi GET chi tiết, hiển thị ID/thời gian/actor/action/entity/outcome/correlation/request ID theo allowlist. Không render beforeState/afterState object tự do. Nút xuất file disabled, có nhãn chờ GAP-12. Layout này là demo, chưa chốt thiết kế cuối; preview độc lập với phiên staff. [[digitalbanking-docs/docs-frontend/evidence/FE-07-01-MOCK/2026-11-21-70eb0ea/run-01.md]].

### Kiểm browser và sửa bộ lọc ngày 22/11/2026

Ở viewport Chrome rộng 812 px, các ô lọc cũ chồng nhãn và input. Preview dùng lưới tự xuống hàng, mỗi control chiếm bề rộng cột; không đổi dữ liệu hay hành vi. Browser đã xem danh sách hai bản ghi fixture và chi tiết #8001 chỉ có metadata theo allowlist; export vẫn disabled. Kết quả và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-07-01-MOCK/2026-11-22-07ccdaf/result.md]].

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

### P1 — UI v1 tìm kiếm / 03/12/2026

Source hiện hành: src/features/audit/v1/AuditSearch.tsx và AuditSearch.module.css, tách khỏi V1StaffWorkspace. Bổ sung bộ lọc correlation/reference, actor ID/type, action, entity type/ID, outcome và datetime-local có nhãn UTC inclusive/exclusive. Lưới tự xuống hàng, mỗi cột tối thiểu 240px hoặc 100% màn hẹp. Tra cứu áp dụng nháp, Xóa bộ lọc trả filter rỗng; size 20/50/100, Trước/Sau, số trang 1-based và asOf. Nháp không thay request/export.

Danh sách read-only có link auditId, action/outcome/time/actor/entity/correlation. Detail render metadata trong allowlist và hash-chain fields dưới dạng text, không xác nhận chain hợp lệ. Error chặn render dữ liệu cũ; 403 ẩn export. Dialog export hiển thị snapshot của mọi bộ lọc đang áp dụng và gửi cùng snapshot không có page/size. Preview v2 giữ riêng. Chưa có browser/responsive/keyboard evidence mới hoặc review UI. [Phiếu](../../evidence/FE-07-01-AUDIT-SEARCH/2026-12-03-c1092cc/run-01.md).

## FE-FND-03-UIUX — 04/12/2026

Shell staff active/skip link/contrast; AuditSearch và AuditPreview dùng token màu/radius/spacing tương đương. Không thay filter/export/permission hoặc kết luận audit bền. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

AuditSearch chuyển list sang native table time/action+entity/correlation/actor/outcome, metadata vẫn theo allowlist; filter controls48 và card. Detail có navigation kết quả đã tải nếu còn query data, dùng route auditId như trước; deep link không tự GET thêm list. Export/quyền/403/UTC/filter snapshot không đổi. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.
## Ghép MVP FE–BE ngày 08/12/2026

Audit search mới giữ bộ lọc đã áp dụng, page và size trên URL để mở detail, quay lại và reload. Input thời gian ghi rõ UTC. Detail có reference sang tra soát giao dịch, amount và reasonCode theo allowlist, cùng chain/correlation metadata. Export dùng snapshot bộ lọc đã áp dụng. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].


## FE-MONEY-INTEGER-UI — 10/12/2026

Các giá trị dùng formatter Money chung bỏ ,00 khi phần lẻ bằng0; giữ nguyên phần lẻ thực khác0 theo chốt người dùng trong chat. Không làm tròn/cắt, không đổi dữ liệu/schema/API. Shared design/standards và [phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md) ghi chi tiết.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

## Control quay lại — 12/12/2026

Control quay lại trong source/preview của màn kế thừa BackButton/BackLink có ArrowLeftOutlined, nền xanh nhạt, min44px, hover/focus/disabled và chữ wrap theo [shared navigation](../shared/02-layouts-and-navigation.md). Giữ destination/callback/flow/permissions hiện có; không đổi API. [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

Auditor có Nhật ký kiểm toán đầu menu và nhãn Kiểm toán viên. Mô tả màn chỉ nhắc xuất khi canExportAudit cho phép. Admin hoặc Operations chỉ có quyền đọc nhật ký thấy hướng dẫn tra cứu. Auditor đơn vai trò không có mục tạo/duyệt hoặc quản trị vai trò, kể cả khi mở URL phê duyệt trực tiếp. [Phiếu và ảnh](../../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md). Chờ người dùng review UI.

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Bảng nhật ký có bốn cột cho thời gian, hành động và đối tượng, người thực hiện, kết quả. Trong vùng hẹp, từng bản ghi xếp dọc và mã dài được xuống dòng. Bộ lọc hành động có gợi ý tên tiếng Việt kèm mã. Giữ mã chưa có nhãn để tra soát. [Phiếu kiểm tra](../../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

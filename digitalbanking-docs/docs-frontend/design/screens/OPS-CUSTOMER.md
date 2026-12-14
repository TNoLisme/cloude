# OPS-CUSTOMER — Tra cứu và thao tác tài khoản tại quầy

> Trong bản FE-REL-V1-AUDIT-14, Auditor có quyền đọc masked theo customerId exact ID, với gating và phạm vi do BE kiểm.

> M4 v1 ngày 27/11/2026: shell staff sau login đã nối GET hồ sơ và tài khoản theo customerId từ `/api/v1`; Operations/Admin xem cả hai, Auditor chỉ đọc tài khoản. Tìm số điện thoại và thao tác ghi tiếp tục khóa. Browser QA toàn bộ M4 đang kiểm chứng tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]].

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | OPS-CUSTOMER |
| Trạng thái UI | Có source UI, có phần chờ cập nhật |
| Route trong code | /staff/customers |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-06-operations-and-fraud.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/staff/OperatorPages.tsx dòng 45–452](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/staff/OperatorPages.tsx#L45-L452)

[Source frontend/src/styles.css dòng 386–406](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L386-L406)

Source OperatorPage đã có lookup phone/email và dialog seed/block/unblock. Route target /staff/customers/:customerId và phạm vi thao tác được chốt tại GAP-01/03/07, cập nhật phần nội dung khi code thay đổi.

## 2. Bố cục và thứ tự vùng

Heading với CTA Tạo khách tại quầy → success/unknown alert → Panel Thông tin tra cứu/Form ngang → khối result/loading/error/empty → Modal thao tác account.

## 3. Component và cấu hình

| ID | Component | Cấu hình / dữ liệu | Hành động |
|---|---|---|---|
| OPS-CREATE | Heading action Button primary | Tạo khách tại quầy | /staff/customers/new |
| OPS-SEARCH-MODE | Select | Tìm theo, Số điện thoại/Email | Đổi mode clear lookup/form |
| OPS-IDENTIFIER | Input | Label/type theo mode, placeholder Nhập thông tin chính xác, phoneRules/emailRules | OnChange clear lookup |
| OPS-SEARCH | Button primary | Tra cứu hoặc Chờ Ns, loading query fetching, disabled wait | Set lookup nếu cooldown hết |
| OPS-RESULT | Panel | Title fullName, sub phone · email, h3 Tài khoản khách hàng | Render accounts |
| OPS-ACCOUNT | .operator-account | Masked number, Status, số dư mô phỏng/Money | Một card mỗi account |
| OPS-SEED | Button primary | Nạp số dư mô phỏng, disabled non-ACTIVE hoặc có pending | Mở Modal seed |
| OPS-BLOCK | Button danger nếu ACTIVE | Khóa hoặc Mở khóa theo status, disabled CLOSED/pending | Mở Modal reason |
| OPS-MODAL | Modal | Title theo seed/block/unblock, maskClosable=false, footer=null, destroyOnHidden | onCancel đóng theo guard |
| OPS-SEED-FORM | Form vertical | Amount nguyên1–100.000.000/max9, reference required/max100, Note | Kiểm tra và xác nhận tạo intent |
| OPS-SEED-REVIEW | Descriptions | Tài khoản masked, Money amount, reference | Hủy hoặc Xác nhận nạp |
| OPS-SEED-UNKNOWN | Warning + ActionButton | Cùng yêu cầu/nội dung, Đối soát cùng yêu cầu | Retry cùng key |
| OPS-REASON | TextArea | Lý do bắt buộc, required/whitespace/max500 | Submit block/unblock |
| OPS-REASON-CTA | Button + ActionButton | Hủy / Xác nhận khóa hoặc mở khóa | Server xác nhận rồi refetch |

## 4. Style và kích thước

Search flex wrap gap12/align end, item flex1/min180/margin-bottom0. Account card border #E1E7EF/radius10/nền #FBFCFE/padding23/margin-top22, balance27px. Modal width dùng Ant default, global max-width calc(100vw - 32px). Review Descriptions và form-actions theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]].

## 5. Trạng thái và tương tác

Ban đầu empty hướng dẫn nhập lookup, CUSTOMER_NOT_FOUND có empty message riêng. Query pending Loading, lỗi khác ErrorPanel/retry khi hết wait. Success alert closable. Pending seed unknown giữ warning và modal, closable/keyboard=false khi busy hoặc unknown, nút Hủy ẩn khi seed unknown. Seed thành công hiển thị balanceAfter và refetch; block/unblock thành công hiện success và refetch.

## 6. Responsive

Search fields full-width ở tối đa767, account padding18 và amount vẫn27px do selector cụ thể. Staff sidebar rút76 ở640–1023, drawer dưới640. Modal giới hạn theo viewport, form-actions wrap.

## 7. Accessibility và nội dung

Field labels và reason validation theo Ant Form. Modal title cụ thể theo hành động, đóng bị giới hạn có chủ ý khi request chưa rõ. Kiểm chứng focus trap/return focus, Escape và screen reader message khi unknown.

## 8. Cập nhật khi triển khai

FE-06-01 chuyển lookup theo ID/API mới, GAP-01 chốt seed/block/create, GAP-03 chốt search. Các UI hiện có vẫn mô tả đầy đủ trong file này, task có đổi action cần cập nhật dialog tương ứng.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## 10. Phần UI chưa có code

### Customer lookup theo customerId và API mới

## FE-06-01-MOCK — preview staff chỉ đọc ngày 20/11/2026

Route demo `/staff/customers/2001?staffPreview=v2` mở preview độc lập với dữ liệu tổng hợp. Vùng đầu là ô số điện thoại disabled, nút Tra cứu disabled và thông báo chờ contract BE/BA; không có request phone search. Dưới đó là kịch bản mock, hồ sơ customer đã mask theo `CustomerProfile` và danh sách tài khoản theo `AccountsResponse`. Dùng `customerId` từ route fixture để gọi hai GET v2; ẩn hồ sơ khi 403/404, danh sách rỗng có thông báo. Không hiển thị thao tác tạo khách, nạp tiền, khóa/mở khóa legacy. Layout hiện là demo, chưa duyệt thiết kế cuối. GAP-03/07 còn mở, xem [[digitalbanking-docs/docs-frontend/management/06-gap03-phone-search-handoff.md]].

Ngày 21/11/2026: dòng phụ đề preview phân biệt rõ phạm vi đọc exact-ID single-bank đã ghi ở API 07/dev2 với việc phiên staff v2 chưa tích hợp. Layout, field và hành động giữ nguyên. Policy FE cho lát đọc nằm ở `src/shared/auth/feature-policy.ts`; preview độc lập chưa thực thi guard quyền theo phiên thật. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-GAP07/2026-11-21-b0d695e/run-01.md]].

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].

### P1 — Staff tra cứu / 03/12/2026

Source v1 `src/features/staff/v1/StaffLookup.tsx` bổ sung account detail exact-ID và link từ danh sách account trong `V1StaffWorkspace.tsx`. Route `/staff/accounts` có form Account ID và nút Xem tài khoản; `/:accountId` tải GET getAccount sau validation. Chỉ có thành phần chỉ đọc: masked account, owner.customerId/status, account status, available/ledger balances, thời điểm tạo/cập nhật/asOf và link lịch sử. Không hiển thị owner.fullName ngoài schema v1. Loading/error/403/404 có thông báo an toàn, không giữ detail khi lỗi; API 403 không có nút gửi lại. Layout form flex-wrap/gap12; <=767px label full-width; Descriptions một cột. Keyboard qua label/form submit/link; responsive/focus browser chưa kiểm. [Phiếu chạy](../../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md).

## FE-FND-03-UIUX — 04/12/2026

Shell staff dùng NavLink/aria-current, skip link và contrast/focus chung; StaffLookup CSS dùng token tương đương. Không đổi exact-ID lookup/masking/capability. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Staff customer/account lookup giữ scope/capability/masked response và rule exact ID; chỉ kế thừa sidebar trắng/card/type/control trong workspace. Không thêm search/profile quyền mới. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

## Control quay lại — 12/12/2026

Control quay lại trong source/preview của màn kế thừa BackButton/BackLink có ArrowLeftOutlined, nền xanh nhạt, min44px, hover/focus/disabled và chữ wrap theo [shared navigation](../shared/02-layouts-and-navigation.md). Giữ destination/callback/flow/permissions hiện có; không đổi API. [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

Tra cứu theo mã khách hàng hoặc mã tài khoản, hiển thị trạng thái bằng tiếng Việt theo dữ liệu trả về. Không thay đổi điều kiện truy cập hay che dữ liệu. [Phiếu kiểm tra](../../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

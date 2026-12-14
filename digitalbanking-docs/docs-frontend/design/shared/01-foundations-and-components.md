# UI foundation và component dùng chung

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Mã | UI-SHARED-01 |
| Mức mô tả | Đọc code và CSS, chưa kiểm chứng render lại |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn và phạm vi

Mô tả cấu hình hiện diện trong source tham chiếu dùng cho task FE-FND-03. Giá trị dưới đây được đọc từ theme/CSS/component, các thay đổi đích theo standards và tracker phải cập nhật lại tài liệu cùng PR.

- [Source frontend/src/main.tsx dòng 9–42](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/main.tsx#L9-L42).
- [Source frontend/src/styles.css dòng 1–615](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L1-L615).
- [Source frontend/src/components/shared.tsx dòng 22–407](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/components/shared.tsx#L22-L407).
- Quy tắc UI đích tại [[digitalbanking-docs/docs-frontend/standards/02-ui-and-design-system.md]].

## 2. Theme được khai báo

| Token / cấu hình | Giá trị trong source |
|---|---|
| Font family | Inter, Segoe UI, Arial, sans-serif. Font thực tế phụ thuộc font có trên máy |
| Font mặc định / line-height CSS | 14 px / 1.5 |
| Primary | #2868B2 |
| Heading navy | #173B5E |
| Text / secondary | #223449 / #65768A |
| Layout / surface | #F5F7FA / white |
| Border | #E1E7EF |
| Success / warning / error | #237A52 / #9C5B0A / #B53A3A |
| Border radius token | 8 px |
| ControlHeight token | 44 px |
| Card borderRadiusLG | 12 px |
| Button fontWeight | 600 |
| Table header background / text | #F7F9FC / #65768A |
| Table cellPaddingBlock | 17 px |
| Locale Ant Design | vi_VN |
| Focus visible global | Outline 3 px #8CB4E4, offset 3 px |

Global .ant-btn đặt height auto, min-height 40 px và white-space normal. Vì vậy controlHeight 44 là theme token, chiều cao render cuối còn phụ thuộc variant/nội dung/CSS. Hover/focus/disabled của Input/Button/Table dùng theme Ant Design tại phiên bản source, các giá trị chưa override cần kiểm tra computed style khi thực thi UI.

## 3. Typography và spacing

| Selector | Desktop | Khi viewport tối đa 767 px |
|---|---|---|
| h1 | 28 px, line-height 1.3, letter-spacing -0.7 px | 23 px |
| h2 | 20 px, line-height 1.35 | 19 px |
| h3 | 16 px | Giữ rule mặc định |
| .small / .muted | 12 px / màu secondary | Giữ rule mặc định |
| .page-heading | Flex ngang, gap 20, margin-bottom 26 | Flex cột, gap 14 |
| .page-heading p | 13 px, margin-top 7 | Giữ rule mặc định |
| .actions | Flex wrap, gap 12 | Override riêng từng màn nếu có |
| .spaced | margin-top 24 !important, display block | Giữ rule mặc định |
| .form-actions | Border-top, padding-top 20, margin-top 24, justify-between, gap 12 | Flex wrap |
| .footnote | 11 px, căn giữa, margin-top 24 | Giữ rule mặc định |

## 4. Danh mục component

| Component / props | Cấu trúc, dữ liệu và style | Trạng thái / tương tác |
|---|---|---|
| Brand(compact) | Mark DB 42×42, radius 11, nền navy/chữ trắng. Tên Digital Banking 18 px và subtitle 11 px | compact đổi subtitle SIMULATOR, sidebar có override riêng |
| Simulation | Safety icon và nhãn Mô phỏng — không sử dụng tiền thật. Nền #F1F5FA, border #E3EBF4, padding 7×10, radius 6, chữ 11 | Nhãn tĩnh |
| Heading(title,sub,action) | .page-heading, h1 tabIndex -1, subtitle tùy chọn, action bên phải | BankingLayout focus h1 khi đổi pathname |
| Panel(title,sub,narrow) | Ant Card, h2/subtitle trong header. Border #E1E7EF, shadow 0 3px 14px #173B5E09 | narrow thêm .form-panel |
| Panel narrow | max-width 644, căn giữa, body padding 28×32 | Mobile body 24×20 |
| Panel header | padding 22×26, min-height 80, title wrap | Mobile padding 20, card body thường 22 |
| Money(value,className) | Tabular-nums, nowrap. Hiện formatter nhận chuỗi số nguyên và BigInt, giá trị khác hiện — | FE-FND-02 cập nhật decimal string theo API-DATA-01 |
| Status(value) | Ant Tag, value được hiển thị nguyên văn | ACTIVE/COMPLETED/SUCCESS xanh+check. AWAITING_OTP/EXPIRED vàng+clock. BLOCKED/CLOSED/FAILED/FAILURE đỏ+close. Khác dùng default |
| ErrorPanel(error,retry) | Ant Alert error, icon, role alert, margin-bottom 24. Catalog tiếng Việt, correlation trong description | Chỉ render khi có error. Retry tùy prop |
| Loading | role status, aria-label Đang tải dữ liệu, Skeleton active 4 dòng | Render theo trạng thái query |
| EmptyState(text) | Ant Empty simple, default Chưa có dữ liệu | Nội dung tùy màn |
| Note(children) | Lock icon và đoạn chữ 12 px, line-height 1.6, gap 7, margin dọc 18 | Trợ giúp tĩnh |
| CodeField(name,label,secret) | Form.Item, required và đúng 6 số. Numeric input, maxLength 6, placeholder ••••••, extra giải thích paste/giữ số 0 đầu | OTP dùng Input autocomplete one-time-code. Secret dùng Input.Password ẩn toggle/autocomplete off |
| Countdown(expiresAt) | Dòng flex justify-between, 12 px, margin-bottom 18. Giá trị phút/giây màu #9C5B0A | Tick mỗi giây, về 0 hiện Mã đã hết hạn |
| ActionButton(action,...) | Ant Button primary, loading=busy, disabled=busy hoặc cooldown | Cooldown thay nhãn bằng Thử lại sau Ns, action lock ngăn gửi trùng |

CodeField có letter-spacing 12 px, font 20 px, font-weight 550, max-width 340 px. Viewport tối đa 767 px cho max-width 100%. Đây là một input liên tục nhận paste, source chưa chia sáu ô OTP.

## 5. Bảng, filter và receipt dùng lại

| Selector | Giao ước trong code |
|---|---|
| .table-region | max-width 100%, min-width 0, overflow auto, overscroll-behavior-x contain |
| .ant-table-cell | Font 12 px, link 13 px/600 |
| .filters | Flex wrap, gap 16, align end, padding-bottom 22, margin-bottom 12, border-bottom |
| .filters .ant-form-item | min-width 172, flex 1 1 172, margin-bottom 0 |
| .filters mobile | Field flex 1 1 100%, min-width 0, select min-width 0 |
| .panel-bottom | Border-top, margin/padding-top 17, justify-end |
| .receipt | Nền #F7F9FC, radius 9, padding 24, margin-bottom 26 |
| .receipt-amount | Căn giữa, dashed border #D5DFEA, padding-bottom 22, margin-bottom 21 |
| .receipt-amount > .money | 30 px/750, navy, margin 5px 0 12px, letter-spacing -0.7 |
| .receipt descriptions | Content căn phải, wrap anywhere |
| Receipt mobile | Padding 20×16, amount 27 px |

## 6. Quy tắc cập nhật

Đổi theme/shared primitive phải cập nhật file này và các màn có override riêng, giữ mã component/screen trong design registry. Source permalink được chuyển sang commit chứa thay đổi mới khi UI được triển khai.

Mỗi lần cập nhật ghi PR, selector/component thay đổi, màn bị ảnh hưởng và bằng chứng viewport/interaction. QA theo FE-UI và FE-TEST, trạng thái actual accessibility/render ghi ở evidence.

## 7. Nhật ký

| Ngày | Thay đổi | Source / kiểm chứng |
|---|---|---|
| 09/11/2026 | Mô tả theme, CSS và component hiện có | Commit nguồn trong metadata, đọc source |

## Preview UI ngày 13/11/2026

PreviewShell bổ sung thanh chọn màn/trạng thái bằng AntD Select/Button và RHF/Zod ở ngoài app; styles .preview-toolbar/.preview-content trong digitalbanking-frontend/src/styles.css. Fieldset disabled khóa form legacy chưa chốt contract; trạng thái khóa được cập nhật khi route SPA đổi. Main chỉ nạp mock khi DEV và VITE_ENABLE_MOCKS=true. Bố cục source và tokens được giữ để review ban đầu; không thay policy/quyền đích. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].


## Iconography draft 18/11/2026

Bộ Icon/FeatureIcon/Illustration trong `src/components/icons` và SVG tại `src/assets/icons` được mô tả ở [[digitalbanking-docs/docs-frontend/design/shared/03-iconography.md]]. Đã chốt và áp dụng trên customer mock hiện tại; màu và kích thước theo FE-UI-01/04.

## FE-FND-03-UIUX — 04/12/2026

Phần cập nhật này thay mô tả theme/focus tương ứng của source snapshot cũ: `src/shared/ui/theme.ts` là nguồn token chung; ConfigProvider dùng `bankingTheme`, CSS lấy custom properties được gắn lên documentElement đầu mount. Primary/focus #2868b2, heading/navy #173b5e, text #223449, secondary #65768a, background #f5f7fa, border #e1e7ef, surface trắng. Spacing4/8/12/16/20/24/32; radius8/12/14 được đặt tên. Giữ override riêng và geometry có sẵn; chưa loại mọi raw hex. Heading focus khi mount/title đổi, Panel h2 có tabIndex=-1; FieldFeedback và CooldownNotice ở shared/ui. h2 chỉ nhận focus chương trình, không thêm vào chuỗi Tab. Input mobile16px/button44px; reduced-motion tắt Skeleton shimmer. Error catalog legacy không được dùng thay error v1. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Sau login dùng BankingAppearance và banking-appearance.css; không ghi đè global root tokens/login. Native table có header/scope và region cuộn; AccountSummary navy và recipient box thêm. Frame login01 không được triển khai. Các màn không có frame riêng kế thừa cùng hệ visual; giữ states/error/pending/forbidden. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.


## FE-STAFF-UI-REFINE — 10/12/2026

Theo yêu cầu người dùng trong chat10/12, staff dùng nền xanh xám, header card xanh nhạt, viền/shadow nhẹ, icon outline cạnh tiêu đề và nhãn; khoảng cách body18px, panel24px, input nền nhạt, ID dài wrap. CSS `src/shared/ui/staff-appearance.css` scoped `.staff-workspace` dùng chung cho workspace v1 và các preview staff sẵn có. `Panel.icon` là tùy chọn trang trí, giữ heading/text/label. Maker–checker grid min440px, gap24px, field gap8px; màn hẹp tự về một cột. Button có trạng thái hover/focus/disabled/loading, chữ được wrap, hỗ trợ reduced motion. Nút đăng xuất v1 staff/customer có icon và nền đỏ nhạt. Modal vận hành dùng `.staff-maintenance` riêng để áp style qua portal, tab teal nhạt, label trên input, primary action rõ ràng. Tham khảo pattern button của [shadcn/ui](https://github.com/shadcn-ui/ui) và [tài liệu button](https://ui.shadcn.com/docs/components/button), triển khai bằng Ant Design hiện có, không thêm dependency.

Phạm vi chỉ trình bày; quyền, masking, API/payload, validation, dữ liệu và quy trình approval giữ nguyên. Chờ người dùng review UI; kết quả và giới hạn tại [phiếu chạy](../../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md).

### OTP presentation dùng chung — 12/12/2026

shared/ui/OtpCodeInput.tsx và OtpChallenge.module.css phục vụ login và M5 step-up: input thật controlled có ref/onBlur, caret/paste/autofill, tối đa8 chữ số;6 ô mặc định/8 ô khi value dài hơn6, ô phụ aria-hidden. CSS card/header/illustration/countdown/code/actions có chung token; heading hỗ trợ h1 login và h2 transfer. Transfer có wrapper560px và submit48px riêng. Không gom controller/purpose/endpoint, không lưu OTP vào storage. [Phiếu](../../evidence/FE-03-01-OTP-UI/2026-12-12-4ddaf17c/run-01.md).

Ngày 14/12/2026, `OtpCodeInput` có thêm `variant="pin"` cho xác nhận chuyển tiền. Dùng một input mật khẩu có nhãn, bàn phím số, `autoComplete="off"` và tối đa 6 chữ số ASCII. Sáu ô hiển thị chỉ chứa dấu chấm hoặc để trống và được ẩn với trình đọc màn hình. Giữ vị trí nhập, chọn, dán và xóa qua input gốc. OTP mặc định vẫn hỗ trợ 6–8 chữ số với `one-time-code`. [Ảnh và kiểm tra](../../evidence/FE-03-01-TRANSACTION-PIN/2026-12-14-2e7354a3/run-02.md).

## FE-04-01-TX-READABILITY — 12/12/2026

TransactionAmount (src/shared/ui) dùng formatter Money chính xác hiện có, CREDIT → +/token success xanh #237a52; DEBIT → −/token error đỏ #b53a3a. INTERNAL/enum không biết giữ trung tính không dấu, vì không được tự chọn góc nhìn khác API. Dấu hỗ trợ phân biệt ngoài màu. Áp các số tiền theo direction response ở history customer list/detail/recent, home v1 và staff list/detail. Số dư, hạn mức, review và receipt không có direction không suy diễn thành dòng tiền đã ghi nhận. Không đổi amount/payload/BE/precision/timezone. Back controls theo shared navigation, chờ review UI; [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

## Giao diện nhân viên bằng tiếng Việt · 13/12/2026

StaffRecords dùng dòng có tiêu đề, dữ liệu phụ, trạng thái bằng chữ và phân trang cùng hàng. Trên nền trắng, đường kẻ mảnh tách bản ghi. Nhãn xanh trầm, vàng nhạt và đỏ nhạt đi kèm chữ. Bố cục theo chiều rộng vùng chứa, giữ viền khi chọn bằng bàn phím. [Phiếu kiểm tra](../../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).

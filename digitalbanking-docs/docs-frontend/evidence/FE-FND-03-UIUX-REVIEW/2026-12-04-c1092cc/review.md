# Rà soát FE theo UI/UX Pro Max — 04/12/2026

Trạng thái: Đề xuất — chờ review. Mức chứng minh: đọc working tree trên nền `c1092cc`, chưa browser/API mới. [Phiếu chạy và giới hạn](run-01.md).

## 1. Nhận định và nguyên tắc

FE đã có nền tảng phù hợp: React/AntD, RHF/Zod, SVG catalog, formatter Money chính xác, masked data, chống submit trùng, xử lý challenge và trạng thái chưa rõ kết quả. Skill hữu ích nhất để làm nhất quán trải nghiệm và bổ sung kiểm chứng chất lượng. Không có căn cứ từ lần review này để thay UI library, thay toàn bộ bảng màu/font, thêm hiệu ứng hoặc dựng tính năng ngân hàng mới.

Nguồn đích là common/OpenAPI và các quyết định dự án. Checklist skill chỉ cung cấp gợi ý UX; các rule native như haptic, 44pt/48dp, safe area hoặc bottom tab không được áp nguyên xi vào desktop web. Python alias không chạy được nên không có kết quả search catalog/`--design-system`; nhận xét dưới đây đến từ checklist tĩnh và source dự án.

## 2. Đề xuất có căn cứ

### UXR-01 — Ưu tiên cao: giải thích lỗi form và điều kiện nút bị khóa

**Quan sát:** `src/features/auth/v1/PasscodeLogin.tsx:44–52, 115–124` chặn submit khi username trống/passcode không đủ 6–8 số nhưng không có field error cho các điều kiện đó. `PasscodeSettings.tsx` có thông báo mismatch dạng `p role=alert` nhưng chưa liên kết nó với ô nhập lại qua `aria-describedby`/`aria-invalid`; nút xác nhận cũng phụ thuộc nhiều điều kiện. `src/features/transfers/v1/M5TransferPage.tsx:104–111, 180–190` khóa Tiếp tục theo parsed/source/verified/quota; chỉ ô số tiền có lỗi inline rõ, nên chưa luôn giải thích được toàn bộ nguyên nhân nút bị khóa.

**Đề xuất:** thống nhất FormField/helper/error cho flow đang dùng v1; báo lỗi theo field khi blur/submit phù hợp, gắn aria và focus lỗi đầu hoặc error summary khi có nhiều lỗi. Với nút bị khóa do xác minh người nhận, quota loading/error, challenge hoặc Retry-After, nêu điều kiện cần hoàn tất bằng thông báo cạnh vùng hành động. Có thể xem xét cho phép bấm để hiện validation đối với lỗi nhập liệu, nhưng vẫn giữ mọi khóa bắt buộc do quyền, pending, cooldown, challenge và business readiness.

**Căn cứ:** FE-UI-02, API-ERR-01; skill `error-placement`, `error-clarity`, `focus-management`, `submit-not-pre-disabled`. Skill không cho phép bỏ readiness/chống double-submit. Không áp rule giữ toàn bộ input sau lỗi vào OTP/passcode/password: vẫn xóa secret theo FE-SEC-03.

**Kiểm chứng cần làm:** keyboard submit với form thiếu nhiều field, passcode 5/6/8/9 ký tự, mismatch, account/quota loading/error, invalid recipient, 429 và gửi đôi; kiểm accessible description và focus. Giữ payload, challenge/intent/key/retry như contract hiện tại.

### UXR-02 — Ưu tiên cao: hoàn thiện navigation staff và contrast sidebar

**Quan sát:** `src/features/staff/v1/V1StaffWorkspace.tsx:598–635` dùng Link thông thường, chưa gắn active state/`aria-current`. Sidebar có nền `#173b5e`; global anchor ở `src/styles.css:18–20` có màu `#2868b2`; style `.navItem` của layout không được gắn vào các Link này. Override `color:inherit` cho staff link chỉ nằm trong media <=767px (`AppLayout.module.css:199`). Phép tính hai màu khai báo cho tỷ lệ **2.04:1**. Đây là rủi ro CSS desktop cần xác nhận computed style, chưa phải lỗi browser đã tái hiện.

Customer v1 và staff v1 không render skip link/main id trong chính hai workspace; skip link hiện có ở `src/layouts/Layouts.tsx:130` thuộc layout khác. Việc có CSS `.skip-link` không làm skip link xuất hiện trên host v1.

**Đề xuất:** dùng style navigation nhất quán, active/`aria-current` cho route hiện tại và route detail tương ứng; thêm skip link tới main của host v1. Với customer, cân nhắc Link/NavLink cho điều hướng thay các button gọi navigate để giữ hành vi mở tab/copy URL của web. Giữ policy menu/direct URL như hiện tại.

**Căn cứ:** FE-UI-04, shared layout; skill `nav-state-active`, `skip-links`, `color-contrast`.

**Kiểm chứng cần làm:** desktop/mobile computed contrast của normal/hover/active/focus; keyboard skip link; route list/detail; direct URL và quyền từng role. Không mở menu/action ngoài capability đã chốt.

### UXR-03 — Ưu tiên cao: chuyển focus khi đổi bước trong cùng trang

**Quan sát:** `src/features/auth/v2/AuthFlow.tsx:175–177` đã focus h1 khi phase auth/pathname thay đổi. Nhưng `M5TransferPage.tsx` đổi review/challenge/terminal bằng local state trong cùng route, chưa thấy focus effect tương ứng. Sau Tiếp tục, nút bị tháo và review mới hiện; focus theo pathname ở host không bao phủ bước này. `PasscodeLogin.tsx:87` render h1 không có `tabIndex=-1`, chọn passcode chỉ là state nội bộ.

**Đề xuất:** đặt focus vào heading của bước review/challenge/result khi bước thực sự đổi; khi sửa thông tin quay về field phù hợp. Với passcode chọn phương thức, focus tiêu đề hoặc input đầu của phương thức mới. Không tự focus mỗi tick countdown hoặc mỗi lần refetch. Kiểm route có loading trước heading để tránh bỏ lỡ focus khi dữ liệu hoàn tất.

**Căn cứ:** FE-UI-02/04, FE-03; skill `focus-on-route-change`, `focus-management`, `multi-step-progress`.

**Kiểm chứng cần làm:** Tab/Shift+Tab, Enter, screen reader từ nhập → review → challenge → kết quả/unknown → sửa; focus không rơi về body hoặc vùng đã tháo, không bị cướp khi user nhập.

### UXR-04 — Ưu tiên vừa: gom semantic tokens và primitive theo baseline hiện có

**Quan sát:** theme token khai báo trực tiếp ở `src/main.tsx:124`; global CSS và các CSS module home/auth/transfer/passcode lại chứa màu, radius, spacing trực tiếp. Quét toàn bộ 14 file CSS dưới `src` ghi nhận **183 lần xuất hiện mã hex, 5 lần dùng `var(--...)`**; số liệu gồm cả source preview, không chứng minh mọi rule đang render ở production. `components/shared.tsx` vẫn có error/status helper legacy, trong khi flow mới dùng AuthError/ReadProblem hoặc Alert theo feature.

**Đề xuất:** một nguồn token map sang ConfigProvider và CSS variables, ưu tiên giữ các giá trị đang được dự án dùng. Chuẩn hóa FormField, feedback panel, state label và vùng action cho host mới. Phân biệt catalog lỗi v1 đang dùng với helper legacy để tránh dùng nhầm; không gom cơ học các catalog khác contract. Thực hiện từng màn và cập nhật shared design/override cùng thay đổi.

**Căn cứ:** FE-UI-01/06, API-ERR-01, ADR-001; skill `color-semantic`, `spacing-scale`, `elevation-consistent`.

**Kiểm chứng cần làm:** so sánh trước/sau các màn auth/home/transfer/staff để giữ visual baseline, kiểm focus/status màu và format Money. Không sinh MASTER mới để thay nguồn design đã duyệt; không đổi font/primary/library theo mặc định catalog.

### UXR-05 — Ưu tiên vừa: làm rõ thao tác lọc và tên người nhận trên dashboard

**Quan sát:** `src/features/accounts/v1/V1HomeOverview.tsx:93–99` có Tooltip, accessible label và pressed state, nhưng icon `question` lại chuyển dữ liệu Chuyển tiền đi/Nhận tiền; hình dấu hỏi không mô tả thao tác cho người nhìn. `V1HomeOverview.module.css:105–109` ellipsis tên người nhận một dòng; JSX không có cơ chế xem đầy đủ ngay tại nhãn đó (vẫn có thể đi detail giao dịch).

**Đề xuất:** cân nhắc bộ chọn có nhãn rõ “Chuyển đi / Nhận tiền”, hoặc icon có nghĩa chuyển chế độ kèm chữ; giữ semantics toggle nhất quán giữa tên và trạng thái. Cho tên người nhận wrap thích hợp hoặc có cơ chế mở toàn bộ nội dung bằng keyboard/touch, giữ số tiền/mã che rõ ràng. Đây là đề xuất đổi thiết kế cần người dùng review.

**Căn cứ:** FE-UI-04/05, CUST-HOME; skill `contextual semantics`, `truncation-strategy`, `content-priority`.

**Kiểm chứng cần làm:** tên dài tiếng Việt, số tiền lớn, viewport 360/768/1440 và zoom 200%; thao tác bằng keyboard và touch. Không đưa dữ liệu đầy đủ chưa mask vào tooltip hoặc suy ra số liệu chưa có API.

### UXR-06 — Ưu tiên vừa: nhất quán loading/empty/refetch/cooldown

**Quan sát:** M5 đọc accounts/quota qua useQuery; form có error/retry nhưng chưa thấy chỉ báo loading/empty account rõ trong JSX. Trong khi quota chưa có dữ liệu, nút Tiếp tục bị khóa. `M5TransferPage.tsx:418` và `PasscodeSettings.tsx:162` dùng `role=status` cho dòng chờ thay đổi mỗi giây; điều này có nguy cơ làm screen reader đọc lặp tùy trình duyệt/AT. Role timer cho thời hạn passcode đã tách riêng, không mặc định là lỗi.

**Đề xuất:** state matrix dùng chung theo từng khu vực; giải thích “đang tải tài khoản/chuẩn bị giao dịch”, account empty và lỗi tách bạch. Với countdown, giữ hiển thị giây nhưng giới hạn live announcement ở các mốc cần thiết và khi được thao tác lại; nêu thời điểm hết hạn dễ hiểu. Khi refetch xác định rõ dữ liệu nào đang cũ theo asOf; không coi số dư hiển thị là xác nhận giao dịch.

**Căn cứ:** FE-UI-03/04, FE-AUTH-03; skill `loading-states`, `error-recovery`, `contextual-live-badge-updates`.

**Kiểm chứng cần làm:** mạng chậm, accounts rỗng, quota lỗi, refetch, OTP hết hạn/429; screen reader có thông báo cần thiết và không đọc mỗi giây. Không đổi Retry-After/TTL/attempt budget hoặc tự retry POST.

### UXR-07 — Ưu tiên vừa: đo typography, focus và kích thước thao tác mobile

**Quan sát:** global/AntD font mặc định 14px; home có thông tin giao dịch 11–13px. AntD `controlHeight:44` nhưng CSS global có min-height button 40px theo foundation; kích thước thực phụ thuộc variant. Focus global `#8cb4e4` trên trắng được tính **2.15:1**, cần đánh giá trên từng control/nền thực tế; không kết luận toàn bộ ứng dụng vi phạm AA từ phép tính này. Ngược lại secondary text `#65768a` trên trắng là **4.65:1**, không có căn cứ đổi chỉ vì trông nhạt.

**Đề xuất:** review mobile input text 16px và mật độ chữ theo vai trò, ưu tiên số tiền/tên/trạng thái đọc được; tinh chỉnh token focus tương phản hơn. Kiểm hit area thực tế của icon button, link và pagination. Giữ viewport nghiệm thu 360/768/1440 của dự án; thêm các ranh giới CSS hiện hữu nếu cần, không thay bằng breakpoint mẫu của skill. Không tăng đồng loạt mọi chữ lên 16px khi chưa đánh giá mật độ bảng staff.

**Căn cứ:** FE-UI-04 và shared foundation; skill `readable-font-size`, `focus-states`, `web-target-size` (CSS px, không dùng đơn vị native).

**Kiểm chứng cần làm:** browser mobile thực/iOS input zoom nếu nằm trong matrix, zoom 200%, long ID/name, số tiền tối đa; keyboard và computed hit area/contrast. Các nhận định kích thước/render mới chỉ là đầu vào kiểm tra.

### UXR-08 — Ưu tiên sau, cần đo: tải ban đầu và phạm vi kiểm chứng chất lượng

**Quan sát:** `main.tsx` import tĩnh AuthApiApp; AuthFlow/customer/staff cũng import nhiều feature tĩnh. Preview được import động, nhưng chưa thể suy ra kích thước bundle của host thật hoặc thời gian tải. Package có Vitest/MSW/gates, không có script browser E2E/accessibility chuyên biệt trong package hiện đọc; tracker M7/FE-REL-02 vẫn ghi độ phủ còn thiếu. Quét CSS không thấy rule reduced-motion, cũng không thấy animation/transition tự định nghĩa đáng kể, nên chưa có căn cứ xem đó là defect chuyển động hiện tại; AntD cần kiểm runtime riêng.

**Đề xuất:** đo production bundle/network/interaction trước; nếu số đo cho thấy cần, chia tải theo customer/staff/feature và giữ loading/error boundary phù hợp. Hoàn thiện browser checklist keyboard/contrast/zoom/viewport và regression critical flow, ghi kết quả đúng revision; chỉ bổ sung dependency/công cụ khi phạm vi và lựa chọn kỹ thuật rõ.

**Căn cứ:** FE-REL-02/M7, FE-TEST-01..03; skill `bundle-splitting`, `loading-states`, `reduced-motion`.

**Kiểm chứng cần làm:** build/bundle đo thật, cold load với cấu hình mạng ghi rõ, deep link/reload/lazy load fail nếu triển khai; auth → transfer → receipt/unknown, history, staff lookup/approval/audit với đúng role. Không ghi performance kém hoặc regression đạt khi chưa đo/chạy.

## 3. Thứ tự triển khai đề xuất

1. UXR-01..03: sửa tính rõ ràng và keyboard/focus trong hành vi đã có; thêm kiểm thử hành vi có giá trị và browser evidence, đồng bộ design của màn bị đổi.
2. UXR-04: gom token/primitive từng phần theo baseline, tránh một lần đổi toàn bộ UI; kiểm tra hồi quy visual và flow liên quan.
3. UXR-05..07: trình biến thể dashboard/typography cho người dùng review, kiểm state/mobile/zoom đầy đủ.
4. UXR-08: đo rồi quyết định tối ưu; giữ gate FE-REL-02/M7 và FE-TEST-03 mở đến khi đủ evidence.

Không ước lượng thời hạn khi chưa chốt phạm vi. Các thay đổi trên không cần endpoint mới theo đề xuất hiện tại; nếu khi triển khai phát hiện thiếu contract/permission/nghiệp vụ thì ghi câu hỏi/GAP và dừng phần phụ thuộc. Giữ riêng yêu cầu ngoài phạm vi đã chốt như dark mode, đổi thư viện, biểu đồ/tổng hợp dữ liệu mới hoặc animation trang trí; chúng không phải công việc bắt buộc chỉ vì xuất hiện trong skill.

# FE-FND-03-UIUX — Cải thiện UI/UX theo review ngày 04/12/2026

## 1. Phạm vi và quyết định

Nguồn chat 04/12/2026, người điều hành: “thực hiện các đề xuất trên, hãy ghi lại tài liệu rõ ràng”. Chỉ đạo áp dụng UXR-01..08 của [review](../evidence/FE-FND-03-UIUX-REVIEW/2026-12-04-c1092cc/review.md). Đây là cho phép triển khai, chưa là duyệt UI cuối, sign-off BE/Security hoặc xác nhận merge.

Giữ React/AntD/RHF/Zod và bảng màu hiện hành; đổi focus/nav để tăng khả năng đọc. Không thay contract v1.3.0, method/payload, Money, quyền, challenge binding, idempotency, cooldown/TTL/attempt budget hoặc cách xóa secret. Không mở dark mode/biểu đồ/sản phẩm ngân hàng mới. Nguồn skill là checklist tĩnh [UI/UX Pro Max SKILL.md](../../../skill-fe/ui-ux-pro-max-skill-main/.claude/skills/ui-ux-pro-max/SKILL.md) và [quick-reference](../../../skill-fe/ui-ux-pro-max-skill-main/.claude/skills/ui-ux-pro-max/references/quick-reference.md); Python catalog chưa chạy được như ghi trong review.

Task cha FE-FND-03/FE-REL-02 và các FET liên quan vẫn có gate FE-TEST-03. [Phiếu chạy](../evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md) chứa working tree, lệnh, logs và giới hạn kiểm chứng.

## 2. Truy vết triển khai

| Review | Thay đổi | Source chính (digitalbanking-frontend/) | Kiểm chứng cần giữ |
|---|---|---|---|
| UXR-01 | FieldFeedback; passcode login hiện lỗi khi blur/submit và focus field đầu; thiết bị có lỗi tên; OTP/passcode/confirm có helper/error và aria; transfer giải thích readiness cạnh Tiếp tục | src/shared/ui/feedback.tsx; features/auth/v1/PasscodeLogin.tsx, PasscodeSettings.tsx; features/transfers/v1/M5TransferPage.tsx | Validation và leading zero, không gửi credential không hợp lệ, không bỏ pending/cooldown/quyền; secret vẫn xóa sau xử lý |
| UXR-02 | Customer chuyển menu sang Link, staff dùng NavLink + aria-current/style active; skip link tới main có id/tabIndex; mobile customer có menu đầy đủ hai cột thay ẩn sidebar và bỏ hai nút mobile trùng | V1CustomerDashboard.tsx, V1StaffWorkspace.tsx; layouts/AppLayout.module.css; mocks/CustomerHome.module.css | List/detail/direct URL theo capability hiện có; keyboard skip link; menu không tự cấp quyền |
| UXR-03 | Heading h1 nhận focus khi mount/đổi title, hỗ trợ trang tải bất đồng bộ; Panel h2 có tabIndex=-1; transfer focus h2 review/challenge/unknown/result, sửa lại trở về amount; chọn passcode focus h1, hủy lifecycle trả về opener còn tồn tại | components/shared.tsx; M5TransferPage.tsx; PasscodeLogin.tsx; PasscodeSettings.tsx | Không focus lại mỗi tick/refetch; tab order không thêm h1/h2 vào chuỗi Tab; FET-01/02/04/14 |
| UXR-04 | designTokens chung cấp CSS custom properties và ConfigProvider; chuyển các màu chung/radius/spacing bằng nhau trong 14 CSS files; giữ màu riêng/artwork và geometry hiện hành | src/shared/ui/theme.ts; main.tsx; styles.css và CSS modules | Cùng giá trị baseline, chỉ focus global đổi từ #8cb4e4 sang primary #2868b2; không dùng lại catalog lỗi legacy cho v1 |
| UXR-05 | Hai nút có chữ Chuyển đi/Nhận tiền, pressed state ổn định và accessible name; tên người nhận được wrap, tăng cỡ thông tin chính; amount lớn có thể xuống dòng ở mobile | V1HomeOverview.tsx/.module.css | Query vẫn accountId/direction/status=COMPLETED/size=5, dữ liệu che từ server, số dư ban đầu vẫn che |
| UXR-06 | Accounts pending/empty/refetch; readiness từng điều kiện; recent refetch; CooldownNotice có status chờ/sẵn sàng riêng, giây hiển thị aria-live=off; passcode ghi thời điểm hết hạn và timer riêng | feedback.tsx; M5TransferPage.tsx; RecipientResolvePanel.tsx; PasscodeLogin/Settings; V1HomeOverview.tsx | Không thay delay/retry/server state; hạn chế live announcements, giữ lỗi quan trọng hiển thị |
| UXR-07 | Mobile input 16px, button tối thiểu 44px theo CSS chung; focus primary; staff sidebar link sáng/active, focus trắng; customer nav vẫn truy cập được ở <=767 | styles.css; AppLayout.module.css; CustomerHome.module.css; V1HomeOverview.module.css | 360/768/1440, zoom 200%, hit area/contrast thực tế; không thay toàn bộ type scale bảng staff |
| UXR-08 | Đo trước tách tải; chỉ import host thật khi mock tắt, App legacy chỉ nạp trong preview legacy; customer/staff v1 lazy theo role có Suspense/FeatureBoundary | main.tsx; AuthApiApp.tsx; FeatureBoundary.tsx; scripts/audit-ui-bundle.mjs | Đo cả entry+auth+static imports; loading/error recovery; session/cache/controller vẫn do host sở hữu; browser deep link/reload cần giữ |

## 3. Token và phạm vi CSS

`src/shared/ui/theme.ts` là nguồn giá trị chung. `applyDesignTokens(document.documentElement)` chạy đầu mount, trước chờ MSW hoặc render; `bankingTheme` lấy cùng màu/font cho AntD. CSS dùng `var(--color-*)`, `--space-1/2/3/4/5/6/8`, `--radius-control/card/panel`, `--font-body`, `--font-size-body`. Giá trị chính: primary/focus #2868b2, heading/nav background #173b5e, text #223449, secondary #65768a, border #e1e7ef, background #f5f7fa, surface trắng. Type body desktop vẫn 14px; mobile input tăng 16px.

Chỉ chuyển các giá trị tương đương đã có. Các màu thương hiệu customer riêng, gradient, alpha shadow và kích thước chuyên biệt còn ở module tương ứng; không tuyên bố loại bỏ mọi raw hex. Không sinh design-system/MASTER để thay nguồn docs đã duyệt. Màu trạng thái/lỗi vẫn có chữ; không thêm theme tối. CSS reduced-motion mới tắt shimmer Skeleton và smooth focus scrolling khi người dùng yêu cầu; không coi việc này là kiểm chứng mọi animation của AntD.

## 4. Form, focus và trạng thái

- Login passcode cho submit để báo lỗi local; request chỉ gửi khi đúng username/code và mọi khóa busy/cooldown vẫn đạt. Tên thiết bị cũng được kiểm khi bấm thao tác. Confirm OTP/passcode lifecycle giữ điều kiện disable hiện hành, thêm helper/inline error để giải thích; không mở thao tác khi chưa đủ quyền/quota/challenge.
- Lỗi gắn với input qua aria-invalid/describedby. Secret không đưa vào error text, storage, URL, mutation cache hoặc evidence; không áp quy tắc giữ input thông thường vào secret. Money vẫn chuẩn hóa bằng chuỗi như trước.
- Transfer Tiếp tục giữ nguyên `ready`; thông báo theo accounts/source/destination/recipient/amount/quota/schema. Không thêm ngưỡng số tiền/quyết định BE vào UI. Nhập → review → challenge → result/unknown là thay đổi trình bày, không thay state machine hay retry.
- Countdown giây nằm ngoài live status. Status chỉ đổi khi vào/ra thời gian chờ. Thời hạn passcode có ngày giờ và timer; hết hạn không cho confirm. Focus dựa vào bước/title/challengeId, không dựa vào đồng hồ mỗi giây.

## 5. Mock preview và dữ liệu

Host `src/mocks/UIUXPreview.tsx` chỉ import khi DEV, VITE_ENABLE_MOCKS=true và query `uiuxPreview=v1`; hàm chuẩn bị tự kiểm lại hai điều kiện môi trường. Worker vẫn có catch-all API error; không fallback BE. Production build không chứa host này.

Chạy từ frontend: `node node_modules/vite/bin/vite.js --mode mock --host 127.0.0.1 --port 5191 --strictPort`.

| URL / query | Mục đích |
|---|---|
| /customer?uiuxPreview=v1 | Shell/home v1, tên người nhận dài và Money lớn tổng hợp |
| /customer/transfers/new?uiuxPreview=v1 | Accounts/recipient/limits → readiness → review; không có handler gửi transfer trong host này |
| /security/passcode?uiuxPreview=v1 | Thiết bị tổng hợp, validation, OTP lifecycle tổng hợp |
| /login?uiuxPreview=v1&uiuxRole=login | Public device fixture đã đăng ký, password/passcode picker và local validation |
| /staff/audit?uiuxPreview=v1&uiuxRole=staff | Phiên Auditor tổng hợp, menu theo policy hiện có, audit empty |
| thêm &uiuxState=empty hoặc slow | Accounts/history empty hoặc accounts/limits delay 1500ms; chỉ là tình huống QA, không là rule BE |

Điều khiển mock hiển thị rõ ngoài host ứng dụng. Router v1 giữ URL đích thật; khi reload sau điều hướng cần thêm lại query preview để vào đúng host. Fixture được reset theo document reload; không chứng minh cookie/proof/permission, passcode persistence hoặc mutation invariants. Chưa có handler thì báo lỗi; không thử confirm transfer trong host này. Terminal transfer/challenge/retry được kiểm trong component/controller/MSW suite hiện có. Chỉ dùng dữ liệu tổng hợp.

## 6. Kết quả kiểm chứng và giới hạn

Build trước tách tải có entry JavaScript khoảng **1.193,39 kB / gzip 373,90 kB**. Build đã kiểm sau tách tải: entry + AuthApiApp + static JS imports đệ quy **891.439 bytes / gzip 286.026 bytes** (giảm khoảng **25,3% / 23,5%** so với số làm tròn ở log trước). Hai feature customer/staff được nạp sau theo role; đây là số đo artifact, không phải số đo latency hoặc CWV. Vẫn có cảnh báo một chunk auth lớn hơn 500 kB. Chi tiết tên chunk/hash tại [bundle cuối](../evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/bundle-delivery.log); không so sánh riêng entry 304 kB để tuyên bố toàn bộ login chỉ còn 304 kB.

Quét 14 CSS files: raw hex **183 → 61**, lần dùng CSS variables **5 → 253**. Những màu riêng/alpha/artwork còn giữ tại màn, hai biến icon-size/icon-url do component Icon cấp. Static contrast theo token: nav normal **7,94:1**; active và focus trên trắng **5,66:1**. Những số này không chứng minh mọi computed style/hit area thực tế đều đạt.

Full regression cuối đạt **382/382 test, 55/55 file** trong một lượt một worker, 482,03 giây; xem [log cuối](../evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/tests-delivery.log). Lint/typecheck/format/API/build đều đạt sau lần sửa source cuối; đối chiếu hash 198 file source/scripts/config không có thay đổi giữa snapshot và kết thúc checks. Phiếu chạy giữ cả lịch sử timeout và focused rerun; lỗi UIUX-TEST-01 chỉ đóng sau full run đạt. Browser subset và các lỗi môi trường được ghi riêng, không lấy log review cũ thay kết quả mới. Script `node scripts/audit-ui-bundle.mjs` chạy sau build đọc entry/AuthApiApp cùng static imports đệ quy, báo riêng feature lazy. Chưa đo latency/LCP/INP hoặc mạng mobile thật.

UI cuối chờ người dùng review. API/backend/browser critical flow toàn bộ, screen reader thực và các gate tích hợp hiện còn mở được giữ ở task nguồn; không đóng FE-FND-03/FE-REL-02/M7 chỉ từ thay đổi này. Không commit/push/merge nếu chưa có chỉ đạo mốc tương ứng.

## 7. Việc còn mở và điều kiện nghiệm thu

| Phần | Người phụ trách / căn cứ | Điều kiện đóng |
|---|---|---|
| Review UI tổng thể | Người điều hành FE; chỉ đạo hiện tại cho triển khai | Review bản UI đã làm và ghi đúng quyết định/ngày/nguồn chat; không suy ra nghiệm thu từ yêu cầu code |
| Browser và accessibility đầy đủ | FE/QA theo FE-TEST-03, FET và matrix dự án | Bổ sung critical flows auth/OTP/passcode/transfer receipt–unknown, các role staff; keyboard, screen reader, computed contrast/hit area; kết quả đúng revision |
| Hiệu năng runtime | FE theo UXR-08 / FE-REL-02 | Cold-load, cấu hình mạng, deep link/reload và lazy-chunk failure; artifact bytes/gzip hiện tại chưa thay số đo mạng/LCP/INP |
| Integration và merge | Task nguồn, readiness/contract/owner tương ứng | Chỉ tích hợp phần được phép, kiểm API thật và critical flow, review/checks và xác nhận mốc merge cụ thể theo quy trình |

Các phần này là giới hạn nghiệm thu hiện có, không phải quyết định nghiệp vụ hoặc endpoint mới. Kết quả regression cùng revision và lịch sử xử lý timeout được giữ tại phiếu chạy.

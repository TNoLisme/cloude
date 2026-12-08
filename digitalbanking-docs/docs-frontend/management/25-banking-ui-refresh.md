# FE-FND-03-UI-REFRESH — Banking Essential trong ứng dụng

Ngày05/12/2026, người dùng yêu cầu: **“giờ hãy thiết kế UI dự án theo figma đã chỉnh sửa và giữ nguyên màn đăng nhập tôi sẽ chốt sau”**. Đây là chỉ đạo triển khai bộ visual đã chỉnh, thay phạm vi chỉ thiết kế ở các lượt trước; chưa là nghiệm thu UI cuối hoặc cho phép merge. Nguồn hình thật là [SVG/PNG Banking Essential](../design/proposals/2026-12-04-banking-refresh/README.md) đã chỉnh04–05/12; chưa có URL/frame native Figma được xác nhận.

## 1. Phạm vi thực thi

| Vùng | Thay đổi | Giữ nguyên |
|---|---|---|
| Sau đăng nhập | `BankingAppearance` cung cấp ConfigProvider con và CSS `.banking-refresh`: background #F5F7FB, secondary #53667E, control border #8294A8; radius control10/panel16; control48px, body16/table14 | Theme gốc và global CSS không đổi; wrapper chỉ nằm trong renderAuthenticated |
| Customer/staff shell | Sidebar trắng240px, active xanh nhạt, topbar80px, main padding48px desktop; menu mobile customer thu gọn + bottom navigation4mục, menu mở đủ đường dẫn được phép | Route/capability/API403 là quyết định quyền; không thêm quyền nghiệp vụ |
| Home | Thẻ navy, account masked, số dư mặc định che/icon mắt, recent5 COMPLETED và direction; bỏ trạng thái hoạt động, timestamp account và chú thích che số dư; CTA Chuyển tiền | Không dùng dữ liệu đầy đủ thay masked; đổi account remount balance để che lại |
| Hạn mức home | GET limits theo account đang chọn bằng adapter v1 có sẵn; query key theo user/account, gcTime0, no retry; loading/error/null riêng | Không hardcode ví dụ5M/17.5M, không fallback mức0; lỗi hạn mức không xóa account/recent |
| Transfer nhập | Một card, label trên input, stepper và box read-only Người nhận/tên đậm/status xác minh; tên tự xuống dòng | Resolver PII chỉ ở local memory; đổi account input xóa tên, abort/epoch/cooldown giữ; ACTIVE/Money/quota ready không đổi |
| Review | Ẩn editor khỏi accessibility tree khi review nhưng giữ state; card căn giữa, Money lớn, source/recipient/destination/content và2action | Sửa trở về amount; key/body/admission/step-up/retry không đổi; không có box/câu nhắc đã được yêu cầu bỏ |
| Challenge/result/unknown | Card đồng bộ; OTP/passcode/expiry và action hiện có; receipt Money lớn/icon theo terminal state, unknown có hình trạng thái riêng | Không coi unknown là thành công; receipt chỉ dùng server result khớp reference/status, GET receipt FAILED giữ quy tắc cũ |
| History/audit | Filter card, native semantic table, header/column và badge có chữ; khu vực table cuộn riêng; audit detail có navigation các kết quả đã tải nếu còn cache | Filter/schema/timezone/page/GET/export gating giữ; không mở thêm GET list trên deep-link detail chỉ để vẽ sidebar; không render open before/after state |
| Security/passcode | Shell sau đăng nhập; panel thiết bị trước form; setup+khối lưu ý2cột desktop/1cột mobile; bỏ câu mô tả phụ thuộc quyền/trạng thái | Busy/canManage/OTP/cooldown/secret clearing và cảnh báo hậu quả reset vẫn giữ |
| Màn khác sau login | Account/profile/limits/lookup/approvals/maker-checker/risk kế thừa visual system và controls trong workspace | Không viết lại nghiệp vụ hoặc tạo feature ngoài MVP |
| Login | Giữ layout, password/passcode picker/form, login OTP, strings, CSS, global theme và behavior hiện có | Đợi người dùng chốt riêng; không áp frame01 đăng nhập của concept |

## 2. Điều chỉnh so với ảnh tĩnh

- Form chuyển tiền **không đưa số liệu hạn mức trở lại**, giữ quyết định người dùng30/11 về form. Hạn mức vẫn là màn riêng và khối home dùng endpoint đã có. Không dùng hình concept để ghi đè quyết định nghiệp vụ đã chốt.
- Không dựng tên chủ tài khoản v1 từ nguồn không có. Biên nhận không bổ sung recipientName/description nếu DTO GET không có; các field đã chốt từ server/masked giữ đúng contract.
- Không thêm nút QR, payment card, nạp tiền, hoàn tác hay tải PDF khi chưa có phạm vi/API.
- Filter history/audit giữ đủ trường/ranh giới UTC hiện hành, khác ảnh minh họa rút gọn; không bỏ bộ lọc nghiệp vụ để khớp hình.
- Audit split detail dùng kết quả list đã có trong query observer và chỉ hiện navigation khi detail đã đọc thành công, không thêm request khi deep-link thẳng vào detail; không có list thì chi tiết vẫn mở độc lập. Detail lỗi/403 không tiếp tục hiện navigation chứa metadata cũ; có test list→detail403 cho điều kiện này.
- Mobile bảng cuộn trong vùng có tên và focus, giữ semantics đầy đủ. Chưa gọi đây là kiểm chứng360/768/1440 khi browser chưa chạy được.

## 3. Bảo toàn màn đăng nhập

Catalog SVG hiện có được mở rộng4 tên shield/transfer/check/close cho workspace, cùng outline1,8px/currentColor và decorative semantics của Icon. Không thay asset hoặc mapping icon cũ. Native input/select ngoài AntD trong workspace cũng dùng border#8294A8/control48px để staff filters thống nhất; không tác động native fields ở login.

`AuthApiApp` chỉ bọc `renderAuthenticated`; `renderLogin` và `renderFrame` giữ nguyên. Không thay `PasscodeLogin.tsx`, `AuthScreens.tsx`, `AuthFlow.tsx`, `AuthSplitLayout.module.css`, `OtpChallenge.module.css`, `main.tsx`, global `styles.css`, `theme.ts` trong lần này. CSS mới luôn bắt đầu bằng `.banking-refresh` và không có selector toàn cục trần. Module PasscodeSettings dùng chung chứa `.login` nhưng chỉ thêm/sửa selector `.page`/setup/devices/securityNote, các rule `.login` giữ nguyên. Icon catalog chỉ thêm tên mới, không thay asset/icon đang dùng trong login.

Hash trước/sau, file inventory và kết quả cụ thể ở [phiếu chạy](../evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md); không dùng git diff toàn working tree để nhận mọi thay đổi cũ là của task này.

## 4. Xem và kiểm chứng

Chạy trong frontend: `node node_modules/vite/bin/vite.js --mode mock --host 127.0.0.1 --port 5191 --strictPort`. Preview thực dùng các v1 component:

| URL | Phạm vi |
|---|---|
| http://127.0.0.1:5191/customer?uiuxPreview=v1 | Home/shell; thêm &uiuxState=empty hoặc slow cho fixture rõ ràng |
| http://127.0.0.1:5191/customer/transfers/new?uiuxPreview=v1 | Nhập/resolve→review→sửa; **không confirm transfer**, host này không có transfer POST handler |
| http://127.0.0.1:5191/security/passcode?uiuxPreview=v1 | Security với thiết bị tổng hợp, không là proof/cookie lifecycle thật |
| http://127.0.0.1:5191/staff/audit?uiuxPreview=v1&uiuxRole=staff | Auditor mock, audit empty, menu theo capability |
| http://127.0.0.1:5191/login?uiuxPreview=v1&uiuxRole=login | Login hiện hành để đối chiếu, không áp redesign |

Chỉ DEV+VITE_ENABLE_MOCKS=true; catch-all API error, không fallback BE. Router bỏ query khi điều hướng nên reload cần thêm lại query. Không phát biểu preview đã chứng minh quyền/cookie/ledger/BE invariants.

Lệnh trực tiếp từ local node_modules: ESLint, tsc-b, check-api, Prettier, Vitest một worker, Vite production build và audit-ui-bundle. Kết quả theo log của run này, không lấy382 test đạt ở task trước thay evidence mới.

**Browser:** in-app browser trả “Local browser access is unavailable for this chat”; Chrome bị minimized và wrapper không có thao tác activate phù hợp, thử bind Edge bị công cụ dừng vì không xác định được URL đủ tin cậy để enforce policy. Đã dừng Computer Use, không tìm đường vượt chặn. Vì vậy chưa có ảnh screenshot runtime/viewport mới, không coi ảnh concept là screenshot app. Gate browser visual/keyboard/zoom/critical flow giữ mở.

## 5. Trạng thái nghiệm thu

Đã triển khai; full regression cuối **383/383 test,55/55file đạt**, lint/typecheck/API/format/build đạt. Production guard không cho bật mock và không có marker UIUX preview trong production JS.9file login/auth layout/global main/styles/theme khớp hash trước task;33docs có file targets hợp lệ ở phần mới. Chi tiết [phiếu chạy](../evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md).

User cho triển khai giao diện, chưa chốt UI cuối; login tiếp tục chờ chốt riêng. Browser bị chặn theo lý do mục4, chưa có ảnh render/viewport mới. API thật/critical flows/FE-TEST-03/owner review và merge là gate riêng. Không commit/push/merge hoặc đóng task cha/GAP từ checks/mock.

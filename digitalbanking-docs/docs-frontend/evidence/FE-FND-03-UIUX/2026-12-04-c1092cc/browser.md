# Quan sát browser UI/UX — 04/12/2026

## Môi trường và mức chứng minh

- Working tree trên nền `c1092cc`, Vite dev/mock ở `http://127.0.0.1:5191`, DEV và VITE_ENABLE_MOCKS=true. Dữ liệu tổng hợp trong UIUXPreview, không có backend được dùng cho lần này.
- CUA: in-app browser tạo tab bị lỗi `Timed out waiting for the Browser webview to attach`; không có kết quả browser từ lần thử đó. Đã mở cửa sổ Chrome QA riêng, không điều hướng các tab người dùng đã có.
- Quan sát native Chrome qua AX/screenshot bằng computer-use, khoảng 15:18–15:53 Asia/Bangkok. Không lưu screenshot file vào repo; ảnh thật được công cụ hiển thị trong chat. Không ghi đây là Playwright E2E hoặc full accessibility audit. Native AX báo focused element của chrome toolbar không đáng tin cậy trong một số lần ở DevTools, nên không dùng trường đó làm bằng chứng focus trang.

## Kết quả quan sát

| Ca | Expected | Actual / kết quả |
|---|---|---|
| Customer desktop | Balance che, hai nút rõ nhãn, tên dài và Money chính xác | Đã xem ảnh dashboard; Chuyển đi/Nhận tiền hiện chữ, masked account, balance che. Tên fixture dài được wrap. Pass — subset render |
| Customer 360px | Menu mobile truy cập được, không ép tên thành cột hẹp | DevTools Responsive Width=360. Lần đầu phát hiện menu quá dài và tên bị ép bởi Money lớn; đã sửa menu hai cột/bỏ hai nút lặp, transaction mobile grid tách tên/số tiền. Ảnh kiểm lại thấy tên hiển thị trên vùng rộng, số tiền ở hàng sau. Pass — visual subset, không đo scrollWidth bằng DOM |
| Đổi hướng | Nút Nhận tiền thay dữ liệu direction=CREDIT, vẫn đúng formatting | Click nút có accessible name “Xem 5 giao dịch nhận tiền gần nhất”; AX đổi “Chuyển tiền đi” → “Nhận tiền”, số tiền fixture từ dấu − sang +. Pass — mock |
| Customer 768/1440 | Nội dung và navigation thích nghi | Đã đặt DevTools Responsive Width=768 và 1440, xem ảnh. Sau khi bổ sung flex-basis180px/flex-wrap đã kiểm lại cả hai: 768 tên dài chiếm vùng rộng, Money lớn xuống hàng riêng; 1440 hai card và tên/Money cùng hàng khi đủ rộng. Pass — visual subset, không đo DOM scrollWidth |
| Staff 1440 | Menu đọc được trên navy và mục hiện tại rõ | `/staff/audit?uiuxPreview=v1&uiuxRole=staff`; AX có QA Auditor, nav staff, main#staff-main, heading Nhật ký kiểm toán và audit empty. Ảnh thấy link màu sáng, mục Nhật ký active nền primary. Pass — visual/read-only subset |
| Login bootstrap | Phiên anonymous mở login | Ban đầu preview trả 401 trống nên client fail closed và hiện lỗi khôi phục phiên. Đã sửa handler dùng Problem v1 `AUTH_SESSION_EXPIRED` (status/code/content-type/metadata đúng contract). Sau reload/HMR, AX có login và nút Đăng nhập bằng passcode. Pass sau sửa fixture; không nới parser hoặc sửa logic session |
| Passcode form trống | Lỗi inline, không gửi credential, focus field đầu | Click chọn passcode, sau đó Đăng nhập khi hai ô trống. AX có lỗi “Vui lòng nhập tên đăng nhập.” / “Passcode cần gồm 6–8 chữ số.”; ảnh cho thấy caret/focus ở username. Pass — UI local; việc không có request invalid được chứng minh thêm bằng component test |
| Zoom 200% + Tab | Form/lỗi vẫn đọc được và field kế tiếp truy cập được | Chrome hiển thị Zoom:200%; title wrap, nội dung có cuộn dọc. Nhấn Tab từ username, ảnh thấy input Passcode nhận focus, lỗi và nút Đăng nhập/Dùng mật khẩu và OTP còn đọc được. Khôi phục Zoom:100% sau kiểm. Pass — subset passcode form, không áp kết quả cho toàn bộ màn |
| Transfer readiness → review → sửa | Hướng dẫn đổi theo dữ liệu, review không gửi tiền, keyboard theo bước | Click menu Chuyển tiền trong mock đang hoạt động; ban đầu Tiếp tục disabled và có “Chọn tài khoản nguồn”. Chọn account3001 → hướng dẫn xác minh người nhận. Nhập số QA000000000012, blur qua amount20000 → tên fixture hiện, readiness sẵn sàng và nút enabled. Click Tiếp tục: h2 Xem lại giao dịch, Money20.000,00₫. Nhấn Tab: ảnh thấy Sửa thông tin nhận focus; Enter: trở về ô amount20000 có focus/caret và readiness. Pass — mock UI/keyboard subset; không click Xác nhận chuyển tiền, không phát transfer POST |

## Các giới hạn và sự cố đã ghi nhận

- Native helper từng timeout get_window_state/list_windows; đã retry theo hướng dẫn, reset JS kernel và bind lại đúng cửa sổ QA. Có một thông báo user input detected: đã đọc lại state trước hành động tiếp.
- Thử bổ sung khoảng 16:16–16:17: kernel đã reset do inactivity; bind lại window QA265524 trả AX ở customer/limits, nhưng click báo `coordinate input geometry is unavailable`, screenshot lại hiện Codex thay vì Chrome và Raise báo `no cached app state is available for Chrome`. Không có thao tác trang thành công được xác minh ở lượt bổ sung này; không tính là ca pass hoặc bằng chứng lifecycle passcode. Không điều hướng các cửa sổ Chrome khác của người dùng.
- Khi ở DevTools, Ctrl+L không phải luôn là omnibox; một lần thử điều hướng không đổi URL và làm Width thành9999. Không tính lần đó là test. Đã click trực tiếp thanh địa chỉ, xác minh URL staff rồi đặt lại Width1440; các kết quả viewport trong bảng chỉ lấy sau khi giá trị đã được quan sát.
- Console trong lần xem đầu có favicon404, MSW passthrough/document navigation `Failed to fetch` và cảnh báo tương thích AntD5/React19. Không tuyên bố console clean. Sau tải document staff mới, MSW GET session/device/audit200 được thấy; không có bằng chứng runtime BE từ các log này.
- Chưa kiểm browser đầy đủ transfer challenge/receipt/unknown, lifecycle passcode hoàn chỉnh, lazy chunk network failure, keyboard-only mọi màn, screen reader thật, reduced-motion toàn bộ AntD, actual hit area hoặc contrast bằng computed style. Transfer review chỉ được kiểm subset ở dòng riêng. Các ca state/submit/secret/focus/cooldown có component/controller tests; chúng không thay browser/API critical-flow acceptance.
- Phép tính contrast dùng token source ở static-review.json: nav-normal7.94:1, nav-active5.66:1, focus trên trắng5.66:1. Đây là cặp màu khai báo, không là full audit mọi tổ hợp thực tế.

UI cuối và các phần browser/API còn thiếu giữ mở theo FE-TEST-03; không đóng task cha hoặc mốc merge.

# Browser UI refresh — 05/12/2026

Mức chứng minh: **Bị chặn kiểm browser**, không có screenshot runtime/viewport mới.

1. Vite dev/mock được khởi động bằng local binary tại127.0.0.1:5191. HTTP GET `/customer?uiuxPreview=v1` trả200 (read-only HTTP, không phải browser render).
2. `cua.createBrowserTab("iab", previewURL, {visible:true})` trả `Local browser access is unavailable for this chat`.
3. Inventory trả cửa sổ Chrome198176 (Chess.com) và Edge2688462 (Digital Banking Simulator). Không điều hướng tab người dùng sẵn có.
4. Bind Chrome trả lỗi minimized, yêu cầu activate_window. Wrapper CUA không cung cấp activate_window. Launch Chrome bằng app ID đã quan sát, bind lại vẫn minimized; chưa nhập URL hoặc tạo tab QA thành công.
5. Thử bind Edge để chuẩn bị cửa sổ QA riêng, chưa có hành động điều hướng: công cụ trả **Computer Use has been stopped for this turn because it could not determine the current browser URL on Windows with enough confidence to enforce policy**. Đã dừng Computer Use, không thử headless/browser khác để vượt chặn.

Không có kết quả desktop/mobile/zoom/keyboard/runtime screenshot từ lượt này. Hình SVG/PNG trong proposal là ảnh thiết kế; không dùng làm ảnh chụp UI thật hoặc bằng chứng browser đạt. Source và component/MSW tests chứng minh các phần được ghi riêng tại phiếu chạy.

Gate cần bổ sung khi công cụ browser sẵn sàng: home360/768/1440, menu/bottomnav và scroll/long Money; transfer nhập→review→sửa và challenge/receipt/unknown theo fixture có handler; history table scroll/keyboard; staff role/list/detail/export; security lifecycle; đối chiếu login/password/passcode/OTP vẫn giữ giao diện cũ. Không dùng uiuxPreview confirm transfer vì host không có transfer POST handler.

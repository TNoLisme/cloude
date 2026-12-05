# Accessibility — review kỹ thuật bản cuối

Nguồn: [axe15 trạng thái](final-accessibility/observations/result.json), [native200%](final-native-zoom/observations/result.json), [bổ sung hình học layout](final-native-layout-diagnostic/observations/result.json). Mã ứng dụng giữ nguyên frozen revision f06c50a. Đây là kiểm chứng tự động và review kỹ thuật của Codex, không phải human acceptance hoặc whole-WCAG certification.

## Kết quả và incomplete

Axe-core4.14.1 chạy WCAG2A/AA và2.1AA,15 trạng thái,0 violations. Không tắt rule, sửa DOM hoặc lấy ảnh đang animation để so màu. Screenshot animations=disabled chỉ hoàn tất finite transition; modal phải opacity1 trước đo.

Các incomplete được giữ trong JSON, không xóa để gọi toàn bộ scan là sạch:

| Trạng thái / node | Quan sát và đánh giá kỹ thuật |
|---|---|
| Login desktop / artworkName | Pseudo-element làm engine không suy ra nền. Chữ DIGITAL BANKING nằm trong artwork aria-hidden và là logotype/decorative; tên ứng dụng có ở nội dung truy cập được. Không coi vùng trang trí là thông tin nghiệp vụ hoặc chứng minh contrast bằng kết quả không xác định. |
| Transfer closed / source, kind | Ant Design lazy-mount listbox. Khi expanded thật, cả hai aria-controls đều trỏ tới listbox có role thực, ghi trong lazyComboboxes. Đã bỏ virtual để visible options có role/aria-selected đúng; closed incomplete không được dùng che expanded violation. |
| Source dropdown / label kind và selection item | Engine báo background bị phần tử khác phủ. Ảnh xác nhận source dropdown phủ các trường phía dưới. Closed transfer-form và dropdown options đang hiển thị đều qua kiểm contrast; không có nội dung được phép tương tác bị mất vĩnh viễn. Escape trả lại form. |
| Kind dropdown / amount label, help | Cùng trường hợp overlay phủ nền; form bình thường được scan riêng. Ảnh mở kind listbox cho thấy dropdown đúng vị trí, các lựa chọn đọc được. |
| Kind dropdown / amount input | Input trống, không có glyph giá trị để engine đo. Source dùng Ant Design Input với colorText#223449 và nền trắng; placeholder/help#5C6C80. Đây là review nguồn/token cho trạng thái trống; không ghi thành một lượt axe với giá trị đã nhập. Luồng điền amount/chuyển tiền được kiểm riêng trong16 journey. |

## Native zoom, bàn phím và hình ảnh

Chrome tabs.setZoom/getZoom trên tab/profile/extension QA riêng: factor2, physical window1440 giữ nguyên, innerWidth1440→720, DPR1→2, CSS/body zoom1, visualViewport.scale1. Không dùng CSS zoom, pinch hoặc device-metrics override để gọi là native. Password/OTP được đi bằng Tab/type/Enter cho Customer và Staff;4 control đo focus-visible3px#2868B2, unfocused input border3.563:1. Tab trap, Escape và return focus của CCCD/account review đều đạt; dialog chỉ restore opener khi còn hợp lệ.

Bổ sung kiểm hình học cả5 layout: responsive media query≤767px đúng; main nằm trong720 CSSpx; mọi enabled button/input có cạnh trái/phải trong viewport. Customer sidebar thực sự display:none; staff main496px và sidebar224px vẫn nằm trong viewport. Không chỉ dùng scrollWidth để suy ra control không bị cắt. Ảnh Playwright ở native zoom có hiện tượng capture clip theo CSSpx trong khi raster theo zoom, nên không dùng các ảnh bị cắt làm bằng chứng visual reflow; giữ chúng làm chẩn đoán. [Surface ổn định](final-native-layout-surface-stable/observations/result.json) đã chụp CDP không đặt clip/viewport, chờ opacity1 và rendering frames, rồi review ảnh1440px gốc: dialog/title/nội dung/nút nằm đầy đủ trong cửa sổ, không crop hoặc xuyên nền. Các lượt surface trước khi animation kết thúc chỉ là chẩn đoán; không dùng làm visual acceptance. Canonical QA46ec255 dùng chính byte source đã kiểm này.

Không có suppression rule hoặc nới threshold. Các lỗi màu Link/Tertiary, ARIA virtual option, selector focus Button và Cancel focus đã có lượt đỏ rồi sửa thật; giữ các lượt accessibility-browser-01..03/native-zoom-browser-01..03 trong gói evidence.

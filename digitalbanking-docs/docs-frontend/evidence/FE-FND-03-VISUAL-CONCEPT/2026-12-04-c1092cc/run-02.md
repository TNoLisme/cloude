# Phiếu chạy FE-FND-03-VISUAL-CONCEPT / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 04/12/2026, Asia/Bangkok / Codex |
| Task | FE-FND-03-VISUAL-CONCEPT, con FE-FND-03 |
| FE SHA / working tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty từ trước; artifact chưa commit |
| BE / contract | Không thay BE/API; OpenAPI v1.3.0, resolver/masking giữ nguyên |
| Mức chứng minh | Chỉnh visual concept tĩnh; chưa runtime/native Figma |
| Chỉ đạo | Chat04/12: “đối với màn hình chuyển tiền thì tôi muốn có box để hiển thị tên của người nhận chứ không chỉ là dòng text chỉ hiển thị màu, chỉ sửa trên thiết kế màn hình chưa sửa code” |
| Nguồn | FE README/tracker/roadmap/lifecycle/template đã đọc; FE-03/CUST-TRANSFER/FE-UI-02..05; proposal/management24/run01; Security masking và recipient resolve theo OpenAPI đã đối chiếu ở run trước |
| Phạm vi | Chỉ thiết kế transfer nhập liệu desktop/mobile và tài liệu; không sửa code ứng dụng hoặc handler |

## 2. Kiểm tra sẵn sàng

Yêu cầu rõ: box riêng cho tên người nhận; không thay dữ liệu hoặc điều kiện resolve. Native Figma chưa có công cụ/kết nối được xác nhận; sửa các artifact thiết kế local đã cung cấp. Không ghi ảnh/SVG là Figma frame.

## 3. Thay đổi và kịch bản

Đã chỉnh frame03 và11: box có viền/nền nhẹ, nhãn Người nhận, tên nổi bật màu nội dung và trạng thái xác minh kèm icon/chữ riêng. Dời trường bên dưới để không chồng nội dung. Box là thông tin read-only, không phải input sửa tên. Cập nhật SVG/PNG/scenes, overview desktop/mobile và ZIP cùng bản; gallery hiện các ảnh mới qua đường dẫn cũ. Trước sửa đã lưu hai khung PNG/SVG tại các file `run-02-before-*` trong folder evidence này; run-01 là lịch sử kiểm chứng bản trước.

## 4. Đối chiếu hoàn thành

| Đầu ra | Expected | Actual / kết quả |
|---|---|---|
| Box recipient desktop/mobile | Không chỉ thể hiện bằng màu; tên và trạng thái tách rõ | Pass minh họa: đã render và xem cả hai ảnh bằng view_image; nhãn/tên/status nằm trong box, amount/nội dung/CTA tách rõ |
| Kiểm ảnh/geometry/link | Không cắt chữ/chồng nội dung; artifact đồng bộ | Pass subset:0 geometry issues, không missing artifacts/links trong checker; xem run-02-checks.log và quality-check.json ở proposal |
| Code ứng dụng | Không thay file trong frontend/backend | Pass: SHA2561003 file frontend src/scripts và backend src trước/sau không đổi; chỉ2SVG03/11 thay nội dung — [source check](run-02-source-check.json) |
| Runtime tests | Không thuộc lần sửa thiết kế tĩnh | Không chạy; không dùng382 tests cũ làm evidence mới |

## 5. Tài liệu và review

Cập nhật proposal, management24, CUST-TRANSFER (ghi rõ concept riêng), tracker và DECISIONS. Chưa duyệt toàn bộ concept, chưa runtime/Figma/merge.

## 6. Kết quả lần chạy

Đã cập nhật box theo yêu cầu trên hai thiết kế chuyển tiền desktop/mobile. Chờ review chi tiết đã sửa; không coi là nghiệm thu toàn bộ concept. Code ứng dụng và nghiệp vụ không thay; không chạy runtime tests. Native Figma vẫn chưa được tạo trong lần này.

Lệnh thực tế: `node .tmp/recipient-box-design.mjs` (lưu snapshot/bản trước và sửa generator hình), `node .tmp/banking-concept.mjs`, `& ./.tmp/render-banking-concept.ps1`, `node .tmp/check-banking-concept.mjs`, `node .tmp/recipient-box-verify.mjs`. Generator chỉ xuất artifact thiết kế, không là application source. Geometry check là bounds text, không thay full layout/a11y/browser audit. ZIP được đóng lại với danh sách artifact cụ thể; không gộp file ứng dụng hoặc secrets. Không commit/push/merge.

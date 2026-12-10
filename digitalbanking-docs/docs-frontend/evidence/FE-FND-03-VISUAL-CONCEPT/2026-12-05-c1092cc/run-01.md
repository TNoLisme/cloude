# Phiếu chạy FE-FND-03-VISUAL-CONCEPT / 05/12/2026 / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / thực hiện | 05/12/2026 Asia/Bangkok / Codex |
| Task | FE-FND-03-VISUAL-CONCEPT, con FE-FND-03 |
| FE SHA / tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty từ trước; artifact mới chưa commit |
| Mức chứng minh | Thiết kế SVG/PNG local; không native Figma/runtime |
| Nguồn | FE README/tracker/roadmap/lifecycle/template; standards FE-UI-02..05, FE-01/03, proposal và management24; nguồn common/security/OpenAPI v1.3.0 và các design màn đã đối chiếu trong các run trước |
| Chỉ đạo | Chat05/12: bỏ trạng thái hoạt động, thời điểm cập nhật, chú thích che số dư ở home; bỏ box kiểm tra và câu xác thực nếu được yêu cầu ở review; bỏ3 câu nhắc OTP; bỏ câu thao tác phụ thuộc trong lưu ý bảo mật |
| Phạm vi | Giữ yêu cầu chỉ sửa thiết kế từ chat trước; không sửa application code/handler/contract hoặc thay logic xác thực |

## 2. Sẵn sàng

Yêu cầu trình bày rõ, không cần API hoặc quyết định nghiệp vụ mới. Không mở lại quyền đọc PII, Retry-After, OTP expiry hoặc rule account ACTIVE. Native Figma chưa có file/frame được xác nhận; chỉ chỉnh artifact đã bàn giao.

## 3. Thay đổi và kịch bản

Chỉnh5 khung:02-home,10-mobile-home,04-review,12-transfer-challenge,08-security. Bỏ nội dung đúng yêu cầu; thu gọn account card, dịch nội dung home; thu gọn và căn giữa review; thu gọn challenge và box lưu ý. Vẫn giữ số dư che/icon mắt, currency, countdown gửi lại, hạn OTP và các action hiện có. Box tên người nhận từ run02 giữ nguyên.

Bản trước của5 khung được lưu `before-*.svg/png` tại folder evidence này. Bộ concept hiện hành ở design/proposals/2026-12-04-banking-refresh được cập nhật cùng scene, overview và ZIP.

## 4. Kiểm chứng

Đã render và xem ảnh của cả5 frame qua view_image. Phát hiện lệch nền/toggle mobile do thay tọa độ chung trúng font-weight; đã sửa bằng selector đoạn source cụ thể, render và xem lại ảnh mobile đạt, hai nút cùng hàng. Không chạy suite runtime vì chỉ thay ảnh/tài liệu. Script chỉnh generator có2 lần assertion phát hiện khác mẫu source (tọa độ vòng lặp mobile, tham số card); chưa ghi file generator ở hai lần lỗi. Đã sửa helper và chạy lại, không coi hai lần lỗi là kết quả đạt.

| Check | Actual |
|---|---|
| Source/code | SHA2561003 file frontend src/scripts và backend src trước/sau không đổi |
| Phạm vi hình | Chỉ5SVG dự kiến thay; không đổi box recipient hoặc các frame khác |
| Nội dung bị bỏ | Checker theo từng frame không còn các đoạn được yêu cầu xóa |
| Geometry/artifact | 12frame render,0 geometry issues; các file ảnh/SVG và file targets trong check hiện có đều tồn tại |
| Evidence | [source-and-copy-check.json](source-and-copy-check.json), [checks.log](checks.log); hình trước tại before-*.png/svg |

Geometry check chỉ kiểm bounds text, không thay full layout/accessibility/runtime audit. Lệnh: `node .tmp/refine-concept-copy.mjs`, `node .tmp/banking-concept.mjs`, `& ./.tmp/render-banking-concept.ps1`, `node .tmp/check-banking-concept.mjs`, `node .tmp/verify-copy-refinement.mjs`. Đây là helper xuất ảnh ngoài application source.

## 5. Tài liệu / review

Đồng bộ proposal, management24, tracker, DECISIONS và ghi bổ sung concept ở screen docs liên quan. Không thay mô tả runtime đã có thành UI mới. UI cuối, native Figma, FE-TEST-03 và merge chưa nghiệm thu.

## 6. Kết quả

Đã hoàn tất4 yêu cầu trong thiết kế và tài liệu, chờ review ảnh mới. App code/handler/contract không thay; không chạy runtime tests. Bản SVG/PNG, gallery, overview và gói ZIP được đồng bộ. Không tạo native Figma, không commit/push/merge hoặc đóng task cha/GAP.

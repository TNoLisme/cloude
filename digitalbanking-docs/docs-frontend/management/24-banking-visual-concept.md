# FE-FND-03-VISUAL-CONCEPT — Đề xuất giao diện banking qua Figma

> Giai đoạn sau concept05/12: người dùng đã cho triển khai visual vào application UI, loại màn đăng nhập khỏi lần này. Xem [management25](25-banking-ui-refresh.md) và [evidence thực thi](../evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md). Các phần “chỉ thiết kế” bên dưới là lịch sử phạm vi trước chỉ đạo mới; chưa có native Figma hoặc nghiệm thu UI cuối.

> Điều chỉnh05/12: đã tinh gọn4 nhóm nội dung theo chat trên5 frame home desktop/mobile, review, OTP và bảo mật/passcode. Đồng bộ SVG/PNG/scene/overview/ZIP, chỉ sửa thiết kế; application code và nghiệp vụ không đổi. Box người nhận giữ nguyên. [Kết quả05/12](../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-05-c1092cc/run-01.md). Chờ review ảnh mới, chưa native Figma hoặc nghiệm thu task cha.

Ngày04/12/2026, người dùng yêu cầu tiếp tục thay đổi giao diện, đề xuất và hình minh họa các màn qua Figma, sau đó chọn **“Tạo file đề xuất mới”**. Phạm vi hiện tại là visual concept để review; không phải chỉ đạo tự nghiệm thu hoặc thay toàn bộ UI production trước review.

Hướng đề xuất **Banking Essential**: giữ navy/blue, sidebar sáng, tăng khả năng đọc và khoảng trắng, form/review có thứ bậc rõ, staff ưu tiên bảng và tra soát. [Brief, token, 12 khung hình, phạm vi giữ nguyên và kế hoạch Figma](../design/proposals/2026-12-04-banking-refresh/README.md). [Gallery](../design/proposals/2026-12-04-banking-refresh/index.html) và [ảnh desktop](../design/proposals/2026-12-04-banking-refresh/overview.png) / [mobile](../design/proposals/2026-12-04-banking-refresh/mobile-overview.png).

Gói bàn giao local: [banking-essential-concept.zip](../design/proposals/2026-12-04-banking-refresh/banking-essential-concept.zip), chứa SVG/PNG, gallery, tokens, scene nguồn và tài liệu. Đây là gói nguồn để đưa/dựng lại trên Figma, không phải file.fig hoặc native Figma đã được tạo.

| Đầu ra | Trạng thái |
|---|---|
| Đề xuất và ảnh | Có12 minh họa SVG/PNG, dữ liệu tổng hợp; chờ người dùng review |
| Native Figma | Chờ cài/kết nối Figma; file mới đã được người dùng chọn, chưa có URL/file key/frame IDs |
| Application code | Không đổi trong vòng concept này; implementation UIUX trước vẫn có evidence riêng ở management23 |
| Baseline/feature/contract | Không đổi nghiệp vụ, permission, Money, masked PII, OTP, idempotency/retry; không thay các file screen baseline bằng concept chưa duyệt |
| Nghiệm thu | UI cuối/Figma native/browser/API/FE-TEST-03/task cha/GAP/merge giữ riêng |

Tên file Figma dự kiến **Digital Banking — UI Refresh / Concept 01**, các page Foundations/Customer/Auth-security/Staff/Responsive. Các ảnh local và SVG không phải Figma frame. Chỉ ghi tạo file thành công sau khi có URL và quan sát kết quả thực tế. [Phiếu chạy và kiểm tra](../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-04-c1092cc/run-01.md).

Điều chỉnh04/12 / run-02: người dùng yêu cầu box tên người nhận ở màn chuyển tiền, **chỉ sửa thiết kế, chưa sửa code**. Đã chỉnh frame03 desktop và11 mobile thành box read-only có nhãn Người nhận, tên đậm và trạng thái xác minh kèm icon/chữ; cập nhật bộ ảnh và ZIP. [Evidence run-02](../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-04-c1092cc/run-02.md). Chưa duyệt toàn bộ visual concept hoặc thay application code.


## FE-FND-03-UI-REFRESH — 05/12/2026

User đã cho triển khai visual vào ứng dụng05/12, giữ login để chốt sau. Nguồn là bộ SVG/PNG đã sửa chứ chưa có native Figma file. Phần triển khai/gates theo management25, không sửa lịch sử các run concept hoặc tự ghi UI cuối đã duyệt. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].

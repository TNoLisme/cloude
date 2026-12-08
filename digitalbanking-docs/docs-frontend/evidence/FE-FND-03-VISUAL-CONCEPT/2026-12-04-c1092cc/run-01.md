# Phiếu chạy FE-FND-03-VISUAL-CONCEPT / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 04/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-FND-03 / FE-FND-03-VISUAL-CONCEPT |
| FE SHA / working tree | c1092cc9a42cec2896980ddcb3c55aacc10a8280; dirty từ trước, không gán artifact mới cho commit nền |
| BE / môi trường | Không áp dụng — đề xuất hình ảnh, dữ liệu tổng hợp |
| Contract | OpenAPI v1.3.0, SHA25640530CBF8933A46EAF112FE3A0B0B7EF1650AF9BE56F998A818501A90A5D010D; giữ phạm vi, không thêm API hoặc quyết định nghiệp vụ |
| Mức chứng minh | Đọc tài liệu/source; 12 minh họa vector/raster đã render và xem ảnh; chưa native Figma hoặc UI runtime |
| Nguồn đã đọc | FE README/tracker/roadmap/lifecycle/template; FE-UI-01..06 và shared foundation/layout; FE-01/02/03/04/07; design AUTH-LOGIN/CUST-HOME; SRS NFR-028/029, FR-019/039; Security FE-SEC-03; Modules contract05; OpenAPI accounts/transactions/audit; management23 và review UXR-01..08; UI/UX Pro Max SKILL + quick-reference |
| Chỉ đạo | Chat04/12: “tiếp tục đến thay đổi về giao diện, hãy cho tôi đề xuất và hình ảnh minh họa của các màn hình qua figma sau khi thay đổi giao diện của dự án banking” |
| Phạm vi | Đề xuất visual direction và minh họa màn hình để review; chưa thay production UI hoặc ghi UI đã được duyệt |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / câu hỏi | Căn cứ / ảnh hưởng | Trạng thái / tiếp tục |
|---|---|---|
| Kết nối Figma | Search plugin đầu và kiểm lại sau khi có bộ ảnh đều trả Figma ENABLED/AVAILABLE nhưng installed=false; chưa có công cụ canvas Figma | Đã đề nghị cài/kết nối; phần tạo native Figma chờ, vẫn hoàn thành thiết kế độc lập |
| File Figma đích | Đã hỏi tạo mới hay dùng file có sẵn | Người dùng chọn nguyên văn “Tạo file đề xuất mới” trong cùng chat04/12; đã ghi DECISIONS, không cần hỏi lại lựa chọn này |
| Skill Python | python/python3 là WindowsApps alias, không chạy được (logon session error); py không có | Dùng checklist tĩnh và đọc CSV đúng hàng Banking/Traditional Finance; không giả có output design-system search, không cài dependency |
| Nghiệp vụ | Không đổi endpoint, permission, Money, masking, OTP/retry/idempotency hoặc outcome | Có thể thiết kế phần trình bày đã rõ |

## 3. Thay đổi và kịch bản

Đã chuẩn bị hướng **Banking Essential**, 10 desktop/state frames và2 mobile frames; mỗi frame có SVG và PNG. Các nhóm: login, home, nhập transfer, review, OTP challenge, receipt, history, staff audit list/detail, device/passcode, unknown và mobile home/transfer. Hình là minh họa giao diện sau thay đổi được đề xuất, không phải screenshot code đã triển khai.

Source artifact tại [proposal](../../../design/proposals/2026-12-04-banking-refresh/README.md), [gallery](../../../design/proposals/2026-12-04-banking-refresh/index.html), [desktop overview](../../../design/proposals/2026-12-04-banking-refresh/overview.png) và [mobile overview](../../../design/proposals/2026-12-04-banking-refresh/mobile-overview.png). `scenes.json` lưu primitive vector, SVG là nguồn vector từng khung; PNG render bằng System.Drawing/Segoe UI. Không dùng hình AI giả screenshot hoặc ghi đè source app.

Đã sửa lỗi caption mobile dài vượt canvas ở draft đầu, tăng chữ phụ và viền input sau phép tính tương phản, giữ input Money dạng digits, thể hiện OTP trống với verify disabled. Có lựa chọn cùng chủ/tài khoản khác trên frame transfer desktop. Hình minh họa không tự chốt query/cache behavior cho đề xuất khối hạn mức trên home.

## 4. Đối chiếu hoàn thành

| Đầu ra | Expected | Actual | Kết quả / evidence |
|---|---|---|---|
| Đề xuất | Hướng thống nhất, truy vết màn và phạm vi | Banking Essential, bảng trước/sau,12 frame map tới Screen IDs, token/components và kế hoạch Figma | Pass phần tài liệu, chờ review người dùng — [brief](../../../design/proposals/2026-12-04-banking-refresh/README.md) |
| Hình minh họa | Đọc được tiếng Việt, dữ liệu tổng hợp, không thêm nghiệp vụ | 12 SVG +12 PNG, desktop/mobile overviews; nhãn concept rõ | Pass artifact — xem ảnh bằng view_image; chưa phải browser/runtime acceptance |
| Render | Không cắt chữ ở rìa canvas | Cuối cùng0 geometry issues; XML của12 SVG parse thành công | Pass — [render-check](../../../design/proposals/2026-12-04-banking-refresh/render-check.json), [svg-check](../../../design/proposals/2026-12-04-banking-refresh/svg-check.json) |
| Contrast tĩnh | Text chính/phụ/action/status ≥4,5:1, control border ≥3:1 ở các cặp được chọn | 9 cặp đạt; secondary/background5,49:1; button5,66:1; input border3,11:1 | Pass subset — [quality-check](../../../design/proposals/2026-12-04-banking-refresh/quality-check.json), [checks.log](checks.log); không là full WCAG audit |
| Link / artifact | File targets trong proposal/management/phiếu tồn tại | Không có missing artifacts hoặc missing file targets trong check cuối | Pass phạm vi checker; không kiểm mọi anchor/doc cũ |
| Gói bàn giao | SVG/PNG và nguồn có thể xem lại | Đã tạo ZIP local; không phải file.fig hoặc file Figma native | [banking-essential-concept.zip](../../../design/proposals/2026-12-04-banking-refresh/banking-essential-concept.zip) |
| Figma | File/frame mới có URL đã kiểm | Người dùng đã chọn file mới; plugin vẫn installed=false | Phần Figma chờ cài/kết nối; không ghi SVG hoặc ảnh local là Figma frame |
| Runtime / regression | Chỉ cần nếu thay app | Không thay app trong vòng đề xuất | Không chạy lại suite; kết quả task UIUX trước không là test concept mới |

Lệnh tạo/check thực tế từ workspace:

```text
node .tmp/banking-concept.mjs
& ./.tmp/render-banking-concept.ps1
node .tmp/check-banking-concept.mjs
```

Các script task ở `.tmp` là helper local; deliverable độc lập là SVG/PNG/scenes/tokens và tài liệu. XML dùng XmlDocument.Load cho từng SVG; link checker chỉ kiểm file targets phần proposal/management/phiếu mới. Timestamps UTC và SHA256 các SVG trong quality-check.json. Lượt check đầu tìm thấy quality-check.json chưa được sinh tại lúc duyệt link; đã sinh artifact và kiểm lại đạt. Không cài dependency hoặc dùng pnpm để render.

`git diff --check -- DECISIONS.md digitalbanking-docs/docs-frontend` exit0; [diff-check.log](diff-check.log) lưu output. ZIP tạo bằng Compress-Archive với danh sách artifact cụ thể trong folder concept, không gom dữ liệu dự án hoặc secrets. Hash YAML kiểm cuối vẫn khớp baseline trên.

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Proposal / design | [Brief](../../../design/proposals/2026-12-04-banking-refresh/README.md) và12 SVG/PNG; design index dẫn tới proposal riêng, không thay baseline screen design bằng concept chưa duyệt |
| Tracker / index | Thêm FE-FND-03-VISUAL-CONCEPT; management24 và FE README có link. Task cha/GAP không đóng |
| Quyết định | DECISIONS.md ghi nguyên yêu cầu và lựa chọn “Tạo file đề xuất mới”; không ghi palette/layout được duyệt |
| Feature / runtime guide | Không đổi nghiệp vụ/code/handler nên không viết lại feature runtime; hướng dẫn xem gallery và kế hoạch Figma ở proposal |
| Người dùng review | Chưa duyệt visual concept; chỉ đã chọn tạo file mới |
| Figma / PR / integration / merge | Chưa tạo native Figma; không commit/push/merge hoặc thay API runtime |

## 6. Kết quả lần chạy

**Đề xuất và12 minh họa đã có, chờ review; phần Figma chờ cài/kết nối.** File đích đã chốt là file mới, tên dự kiến Digital Banking — UI Refresh / Concept01. Chỉ được báo có file Figma sau khi công cụ thực sự tạo và đọc được URL/frame. Bước tiếp sau kết nối là tạo file mới, chuyển/dựng bộ thiết kế và kiểm kết quả; không cần xin lại quyền tạo file đã được chọn.

Giới hạn: ảnh tĩnh không chứng minh navigation, pending/error/retry, keyboard, screen reader, responsive360/768, browser/API hoặc invariant BE. Dữ liệu trong hình đều tổng hợp. Native components/Auto Layout/variables/prototype Figma vẫn chưa có. Không áp visual vào production hoặc ghi nghiệm thu trước review. [status.txt](status.txt) là snapshot working tree dirty dạng untracked-files=normal, không là inventory thay đổi riêng của task hoặc snapshot trước task. Không commit/push/merge hoặc đóng task cha.

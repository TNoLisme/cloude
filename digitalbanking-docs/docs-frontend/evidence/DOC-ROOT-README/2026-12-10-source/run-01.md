# Phiếu chạy task DOC-ROOT-README / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README; tracker tại `management/03-work-tracker.md` |
| FE SHA / working tree | Baseline `4ff35bc9`; ban đầu sạch theo `git status --short`; thay đổi tài liệu trong lượt này chưa commit |
| BE SHA / môi trường | Cùng baseline repository `4ff35bc9`; đọc source tĩnh, không chạy service |
| Contract | OpenAPI v1 `1.5.0`; tài liệu v2 được đọc làm nguồn, không mô tả runtime v2 là đã phát hành |
| Mức chứng minh | Đọc source và tài liệu; không chạy API, browser, load test hoặc kiểm chứng runtime |
| Nguồn đã đọc | `digitalbanking-docs/docs-frontend/README.md`; tracker `03-work-tracker.md`; roadmap `04-mock-first-roadmap.md`; lifecycle `guides/03-task-execution-lifecycle.md`; task-run template; `standards/01-architecture.md`; local guide; evidence README; `docs-common/04`, `05`, `06`, `09`, `design/04`; OpenAPI v1; backend README, `build.gradle.kts`, version catalog, Dockerfile, migrations V2/V5/V6/V8/V10/V13/V14, controller/security/transfer source; frontend package/README; CI/CD workflows; stress plotting script và draft báo cáo. |
| Phạm vi được phép | Theo yêu cầu người dùng trong chat ngày 10/12/2026: “Đọc mã nguồn và tài liệu thực tế trong repository hiện tại (...) để viết/cập nhật file README.md tại thư mục gốc.” Soạn README root tiếng Việt và rà liên kết Markdown tương đối trong repository. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Không có GAP nghiệp vụ cần chốt cho tài liệu tổng quan | Nội dung mô tả stack/schema/API lấy từ source/config/migration/OpenAPI; trạng thái candidate/partial được ghi rõ; không triển khai nghiệp vụ hoặc thay đổi API | Yêu cầu trực tiếp trong chat ngày 10/12/2026 | Có, trong phạm vi tài liệu và kiểm tra link |
| Review FE/BE/QA cho README | README mô tả repository nhiều module và cần review chéo trước khi coi tài liệu đã được duyệt | Chưa có xác nhận review trong chat | Tài liệu được soạn; task giữ Chờ review |

## 3. Thay đổi và kịch bản

- Tạo `README.md` gốc với sáu phần yêu cầu, Mermaid flowchart và ER diagram, danh mục API v1 rút gọn, cơ chế bảo mật/toàn vẹn, hướng dẫn stress-test, cây thư mục, local run và danh sách nhóm biến môi trường chỉ gồm tên/vai trò.
- Đối chiếu Flyway migration đang chạy; phân biệt `db/transfer-candidate/` và transfer HTTP candidate với controller đã đăng ký. Ghi rõ backend không có AWS SNS SDK/client; notification/OTP được mô tả theo port/outbox/adapter, không tuyên bố SNS đang hoạt động.
- Rà toàn bộ Markdown link tương đối; sửa 4 đích Markdown sai rõ ràng ở `docs-common/01. Introduction.md`, `docs-common/02. BRD.md`, `docs-backend/modules/customer/design.md` và phiếu FE-FND-01 run-03.
- Không chỉnh source code, cấu hình triển khai, OpenAPI, migration hoặc secret. Không tạo profile k6 hay artifact biểu đồ giả.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| README gốc | Đủ sáu phần bắt buộc; công nghệ/API/schema dựa trên source; Mermaid flowchart + ER diagram; không ghi giá trị secret | Sáu heading hiện diện; `flowchart LR` và `erDiagram` có; API v1 và migrations được tham chiếu; bảng env chỉ chứa tên biến và vai trò | Pass — đọc source | Đối chiếu tĩnh trong lượt chạy ngày 10/12/2026; chưa có owner review |
| Liên kết Markdown README | Tất cả liên kết tương đối trỏ tới file/thư mục tồn tại | Kiểm tra 18 liên kết tương đối trong README, không có liên kết hỏng | Pass | `functions.eval` — Python link validator; quét repository 640 Markdown files / 3.670 Markdown links |
| Liên kết Markdown toàn repo | Quét hết relative Markdown link và báo rõ mục tiêu chưa sinh/chưa tồn tại | 5 tham chiếu ảnh `stress-test/plots/*.png` trong `stress_report_draft.md` chưa có file; đây là artifact đầu ra dự kiến sau khi chạy plotting, không phải kết quả đã tạo. Bốn link hỏng khác được sửa trước lần kiểm tra này. | Pass có ghi chú | `functions.eval` — Python validator; ảnh chụp kết quả: root README 18/18 hợp lệ; còn 5 đường dẫn ảnh đầu ra chưa sinh |
| Wikilink nội bộ | Rà link dạng `[[...]]` theo exact path và filename trong vault | Quét 1.669 wikilink; 16 target không resolve theo cách rà tĩnh này, gồm tài liệu tham chiếu cũ và tên có thể cần quy tắc alias; không sửa ngoài phạm vi README | Chưa đạt toàn repo — cần owner phân loại | `functions.eval` — Python wikilink validator; kết quả là candidate broken refs, chưa xác minh bằng Obsidian |
| Định dạng Markdown bằng Prettier | Nếu cài formatter tại repo thì `prettier --check` đạt | Local binary `digitalbanking-frontend/node_modules/.bin/prettier` không tồn tại; không chạy formatter, không cài dependency | Blocked — tooling không có | Lệnh điều kiện `if [ -x digitalbanking-frontend/node_modules/.bin/prettier ]; then cd digitalbanking-frontend && pnpm exec prettier --check ../README.md; else echo 'Prettier local binary unavailable'; exit 3; fi`; exit 3 vì binary vắng |
| K6, API và runtime/browser | Không khẳng định kết quả nếu chưa chạy | Không chạy; README mô tả profile/command và giới hạn hiện có | Chưa chạy — ngoài phạm vi đọc tài liệu | Không áp dụng |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Không đổi hành vi FE hoặc UI; không áp dụng. README root nêu rõ backend/API runtime có phần partial/candidate. |
| Tracker / GAP | Đã thêm `DOC-ROOT-README` vào `management/03-work-tracker.md`; giữ trạng thái Chờ review. Không đóng GAP nghiệp vụ nào. |
| Review UI của người dùng | Không áp dụng; không có thay đổi UI. |
| Review tích hợp / PR | Chưa có; không có code/runtime integration. |
| Readiness / xác nhận merge | Chưa có; không yêu cầu commit/merge. |

## 6. Kết quả lần chạy

Trạng thái: tài liệu đã soạn, Chờ review. README root có các phần yêu cầu, link nội bộ đều tồn tại, và không đưa ra kết quả stress test giả. Giới hạn kiểm chứng: một số operation API chỉ có contract hoặc runtime candidate/partial; load test chưa chạy; 5 ảnh biểu đồ trong draft stress report chưa được tạo; không có formatter local để chạy `prettier --check`. Bốn link Markdown sai rõ ràng trong tài liệu hiện hữu đã được sửa trong phạm vi yêu cầu kiểm tra link. Bước tiếp theo được phép: review README với owner FE/BE/QA và chạy stress profile chỉ khi có kịch bản/môi trường cô lập được phê duyệt.

# Phiếu chạy task DOC-ROOT-README / run-14

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền và trạng thái working tree chưa xác minh trong lượt này; không gán thay đổi có sẵn cho run-14. |
| BE SHA / môi trường | Không chạy hoặc sửa backend, API, DB hay hạ tầng. |
| Contract | Không sửa OpenAPI hoặc contract. |
| Mức chứng minh | Kiểm tra tĩnh Markdown/link/anchor, parser Mermaid và rà soát nội dung README; không phải API/browser/load/DB evidence. |
| Nguồn đã đọc | `README.md`; `digitalbanking-docs/docs-frontend/templates/task-run-template.md`; `digitalbanking-docs/docs-frontend/management/03-work-tracker.md`; phiếu `run-13.md`. |
| Phạm vi được phép | Yêu cầu người dùng ngày 2026-12-11: hoàn tất hai mục Verify còn mở — kiểm tra link nội bộ, anchor, Mermaid, nội dung lặp, hạ tầng bị cấm, secret/IP; ghi kết quả thực tế vào evidence. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Kiểm tra README cuối | Tracker yêu cầu rà soát link/anchor, Mermaid và nội dung trước khi đóng task. | Chat người dùng ngày 2026-12-11 yêu cầu hoàn tất các mục Verify. | Có; chỉ kiểm tra tĩnh và ghi evidence. |
| Kết quả tải / DB | README có khung kết quả và ảnh biểu đồ; kiểm tra tài liệu không chứng minh đã chạy D5 hoặc invariant PostgreSQL. | Không có yêu cầu chạy stress/API/DB ở lượt này. | Không chạy; không suy diễn pass D5. |

## 3. Thay đổi và kịch bản

- Kiểm tra toàn bộ Markdown link/image target và anchor trong `README.md`; kiểm tra thứ tự mục lục 1–8.
- Dùng Mermaid parser để parse mọi khối `mermaid`; kiểm tra riêng `sequenceDiagram` không có dấu `;`.
- Rà soát heading/đoạn văn trùng, các từ khóa `Cloudflare`, `Nginx`, `Let's Encrypt`, IPv4 literal và pattern secret/token; kiểm tra bảng biến môi trường §7.3 không chứa giá trị.
- Không sửa backend, frontend runtime, stress test hoặc kết quả D5. Kết quả kiểm tra cuối được ghi tại §4 và §6.

## 4. Đối chiếu hoàn thành

| Đầu ra / yêu cầu | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Link nội bộ và anchor mục lục | Mọi target tồn tại; tất cả anchor Mục lục trỏ đúng heading | 31 occurrence link/image tương đối trên 30 target duy nhất; tất cả file và anchor tồn tại, 8/8 anchor Mục lục khớp heading. Lượt quét trước khi tạo run-14 phát hiện README dòng 640 trỏ tới file evidence chưa tồn tại; file này đã được tạo và lượt cuối pass. | Pass — kiểm tra tĩnh | Node.js inline link/anchor validator; lần cuối 2026-12-11 |
| Cú pháp Mermaid và sequence semicolon | Parse mọi khối; không có `;` trong `sequenceDiagram` | Cả 4 khối parse được: 2 `flowchart`, 1 `sequenceDiagram`, 1 `erDiagram`; 0 dấu `;` trong sequence diagram. | Pass — kiểm tra cú pháp | Mermaid 11.17.2 `parse()` với jsdom 26.1.0, cài offline trong thư mục tạm; 2026-12-11 |
| Trùng lặp, từ khóa cấm, secret/IP | Không có đoạn/heading trùng, keyword cấm hoặc secret/IP literal | 0 đoạn prose/heading trùng; 0 kết quả `Cloudflare`, `Nginx`, `Let's Encrypt`; 0 IPv4 literal và 0 pattern secret/token; bảng §7.3 không chứa giá trị biến. | Pass — kiểm tra nội dung tĩnh | Node.js inline audit README; 2026-12-11 |
| Stress charts / D5 | Không ghi nhận kết quả D5 hoặc PostgreSQL nếu không chạy | Cả 5 ảnh chart tồn tại và `file` nhận dạng PNG; không chạy load/API/DB và không kết luận D5/invariant. | Pass — kiểm tra file; D5 chưa chạy | `file stress-test/plots/*.png`; không suy diễn ảnh thành bằng chứng PostgreSQL |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | Không áp dụng; chỉ hoàn thành audit README theo yêu cầu người dùng. |
| Tracker / GAP | DOC-ROOT-README tiếp tục Chờ review; tracker liên kết phiếu run-14. |
| Review UI / tích hợp / PR | Không áp dụng; không có review/merge mới. |
| Readiness / xác nhận merge | Không yêu cầu; chưa có xác nhận merge. |

## 6. Kết quả lần chạy

Pass — kiểm tra cuối README hoàn tất ngày 2026-12-11: H2 theo đúng thứ tự Mục lục, Mục 1–8; 31 link/image target nội bộ trên 30 đường dẫn đích duy nhất tồn tại, 8/8 TOC anchors hợp lệ; Mermaid 4/4 parse và sequence diagram không có dấu `;`; không có đoạn/heading trùng, từ khóa hạ tầng cấm, IPv4 literal hoặc pattern secret; 5 chart là PNG hợp lệ. Không chạy stress test/API/DB, do đó chưa có bằng chứng đạt D5 hoặc invariant PostgreSQL. DOC-ROOT-README tiếp tục Chờ review.

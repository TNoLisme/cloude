# Phiếu chạy task DOC-ROOT-README / run-13

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Commit nền chưa xác minh trong lượt này; các phiếu trước ghi working tree dirty. Không quy thay đổi trước đó cho run-13. |
| BE SHA / môi trường | Không chạy hoặc sửa backend, API, DB, k6 hay sampler. |
| Contract | `digitalbanking-docs/openapi/digital-banking-v1.yaml` v1.5.0; không sửa. |
| Mức chứng minh | Đọc source/test plan và kiểm tra tĩnh tài liệu; không phải load/API/DB evidence. |
| Nguồn đã đọc | `stress-test/plot_stress.py`, `stress-test/stress_report_draft.md`, `digitalbanking-docs/docs-common/09. Test plan.md` §7.6, `digitalbanking-docs/docs-common/03. SRS.md` NFR-001/NFR-004, `digitalbanking-docs/docs-frontend/README.md`, tracker, roadmap, lifecycle, evidence template/README, testing standards, root `README.md` §§1–7. |
| Phạm vi được phép | Yêu cầu người dùng ngày 2026-12-11: nối Mục 6 vào `README.md`, giữ nguyên Mục 1–5; viết 3 tiểu mục ngắn theo nội dung đã chỉ định. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Mục tiêu D5 | TEST-09 §7.6 quy định 20 RPS × 10 phút, transfer p95/p99, lỗi ngoài dự kiến và đối soát invariant sau tải. | Chat người dùng ngày 2026-12-11 yêu cầu viết Mục 6 theo D5. | Có; chỉ mô tả tiêu chí và khung ghi kết quả, không khẳng định đã chạy/đạt. |
| Diễn giải `409` | Report draft yêu cầu phân loại theo Problem code/ngữ cảnh; không thể coi mọi 409 là lỗi hệ thống. | Căn cứ trực tiếp `stress_report_draft.md` và TEST-09. | Có; nêu cách phân loại theo operation/code. |
| Kết quả thực tế / ảnh | Không có lần chạy D5 ghi nhận; `stress-test/plots/` chỉ có `.gitkeep`. | Yêu cầu bọc path biểu đồ trong backtick đến khi ảnh thật có mặt. | Có; bảng dùng `[điền]`, path là placeholder. |

## 3. Thay đổi và kịch bản

- `README.md` §6 được thay bằng đúng ba tiểu mục: phân biệt GET và POST/tranh chấp, kết quả 2xx/409/5xx, mục tiêu D5 và kiểm tra invariant trên PostgreSQL; lệnh plot; bảng placeholder và 5 path biểu đồ đặt trong backtick.
- Mục 1–5 không thuộc phạm vi thay đổi. Không sửa stress scripts, backend hoặc kết quả test.
- Tracker DOC-ROOT-README giữ trạng thái Chờ review và thêm liên kết phiếu run-13.

## 4. Đối chiếu hoàn thành

| Đầu ra / yêu cầu | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| README Mục 6 | Đủ 3 tiểu mục, đúng lệnh, khung kết quả và 5 path có backtick | Validator Node.js xác nhận heading 1–7 đúng thứ tự, đủ 6.1–6.3, lệnh plot, mục tiêu D5, phân loại status/invariant, đúng 5 path PNG backtick và placeholder `[điền]`. | Pass — kiểm tra tĩnh | `node --input-type=module` inline; 2026-12-11 |
| Giữ Mục 1–5 | Không sửa nội dung cũ | Chỉ thay block §6 và thêm tracker/evidence. | Pass — phạm vi chỉnh sửa | Chỉnh sửa có giới hạn ở block §6. |
| Load/D5, API, DB invariant | Không ghi kết quả nếu chưa chạy | Không thực thi load/API/DB; chưa có ảnh thật trong plots. | Chưa chạy — không có runtime evidence | Ngoài phạm vi yêu cầu tài liệu. |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | Không áp dụng; cập nhật README gốc theo TEST-09 §7.6, SRS NFR-001/NFR-004 và tool source. |
| Tracker / GAP | DOC-ROOT-README tiếp tục Chờ review; liên kết run-13 thêm vào dòng task. |
| Review UI / tích hợp / PR | Không áp dụng; chưa review/commit/merge. |
| Readiness / xác nhận merge | Không yêu cầu; mục 7 README vẫn còn mở. |

## 6. Kết quả lần chạy

Validator Node.js inline pass ngày 2026-12-11: README có headings Mục 1–7 theo thứ tự; Mục 6 có đúng ba tiểu mục, lệnh `plot_stress.py`, yêu cầu D5/status/invariant, năm đường dẫn PNG đặt trong backtick và placeholder kết quả. Tracker/evidence run-13 link cũng được xác nhận. Không chạy stress test hoặc gọi API/DB; chưa có kết quả D5, ảnh thật hoặc bằng chứng PostgreSQL. Task DOC-ROOT-README tiếp tục Chờ review.

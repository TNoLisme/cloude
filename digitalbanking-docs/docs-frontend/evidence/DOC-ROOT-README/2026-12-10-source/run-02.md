# Phiếu chạy task DOC-ROOT-README / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README; continuation của run-01, tracker `management/03-work-tracker.md` |
| FE SHA / working tree | Baseline tham chiếu run-01 `4ff35bc9`; thay đổi tài liệu trong working tree, chưa commit |
| BE SHA / môi trường | Không thay đổi source BE; không chạy service |
| Contract | Không đổi; OpenAPI v1 `1.5.0` giữ nguyên |
| Mức chứng minh | Đọc tài liệu và static validation; không browser/runtime |
| Nguồn đã đọc | Root `README.md` §5.2–5.3 và hai Mermaid diagram; FE README; tracker; task lifecycle; run template; mock-first roadmap; FE architecture standard |
| Phạm vi được phép | Yêu cầu người dùng trong chat ngày 10/12/2026: cập nhật năm image placeholder `plots/*.png` sang `stress-test/plots/*.png`, kiểm link và hai Mermaid diagram, không sửa core kỹ thuật hoặc thêm nội dung chưa kiểm chứng |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Không có GAP cần chốt | Đây là sửa đường dẫn placeholder và kiểm tra README; lệnh `--out-dir stress-test/plots` đã được ghi tại §5.2 | Chỉ thị trực tiếp của người dùng trong chat 10/12/2026 | Có, giới hạn ở năm đường dẫn và kiểm chứng tài liệu |

## 3. Thay đổi và kịch bản

- Trong `README.md` §5.3, đổi năm chuỗi trong inline code sang `stress-test/plots/success_failure.png`, `stress-test/plots/requests_by_status.png`, `stress-test/plots/cpu.png`, `stress-test/plots/ram.png`, `stress-test/plots/db.png`.
- Giữ nguyên Markdown image placeholder bọc trong backtick; không tạo PNG hoặc sửa nội dung kỹ thuật khác.
- Đối chiếu prefix với lệnh `--out-dir stress-test/plots` tại §5.2.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Năm placeholder | Đúng path từ repository root, còn nằm trong inline code | Năm path khớp `stress-test/plots`; cả năm file chưa tồn tại, đúng trạng thái artifact chưa tạo | Pass | Static assertion qua `functions.eval` Python; 10/12/2026 |
| Link tương đối README | Không có link hỏng | 18 liên kết Markdown tương đối được quét; 0 lỗi. Bao gồm nguồn `digitalbanking-docs/`, `stress-test/` và `.github/workflows/` | Pass | Link validator trong `functions.eval`; 10/12/2026 |
| Mermaid flowchart và ER diagram | Hai fenced blocks đóng/mở đúng, cấu trúc/edges cơ bản hợp lệ | Có 2 block; flowchart `LR` cân bằng delimiter và các edge/arrow chính tồn tại; ER có 8 entity blocks cân bằng và quan hệ cốt lõi được kiểm tra | Pass — static structure | Validator trong `functions.eval`; `mmdc` không cài nên không có rendered CLI validation |
| Test/format | Không có source-code behavior change | Không chạy tests/formatter; docs-only link update. Không xác minh render thực trên GitHub | Chưa chạy — không có Mermaid CLI/runtime | `mmdc unavailable` qua shell PATH lookup |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Không áp dụng; chỉ cập nhật placeholder trong README, không thay đổi FE/UI/hành vi |
| Tracker / GAP | Ghi kết quả run-02 và liên kết evidence trong dòng DOC-ROOT-README; không đóng GAP |
| Review UI của người dùng | Không áp dụng |
| Review tích hợp / PR | Chưa có; không có source/runtime integration |
| Readiness / xác nhận merge | Chưa có, không yêu cầu commit/merge |

## 6. Kết quả lần chạy

Hoàn tất sửa năm đường dẫn placeholder; README relative links đạt 18/18. Hai sơ đồ Mermaid đạt static structural checks; không có Mermaid CLI để render nên chưa xác nhận bằng ảnh thực tế/GitHub. Không chỉnh nội dung kỹ thuật cốt lõi, không tạo biểu đồ giả. Task DOC-ROOT-README giữ Chờ review.

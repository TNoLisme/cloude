# Phiếu chạy task DOC-ROOT-README / run-15

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Không chạy Git theo quy tắc công cụ; commit nền và trạng thái working tree chưa xác minh. |
| BE SHA / môi trường | Không gọi API, AWS, DB hoặc môi trường CloudFront; không có BE SHA mới. |
| Contract | Không sửa OpenAPI/API contract. |
| Mức chứng minh | Thay đổi source k6; `node --check` và `k6 inspect` đạt. Không có API/browser/load/DB evidence. |
| Nguồn đã đọc | `README.md` §6; `digitalbanking-docs/docs-common/09. Test plan.md` §10.3, §11.2–§11.3; FE tracker, roadmap, lifecycle, task-run template, evidence README; `stress-test/k6_customer_read.js`, `k6_read.js`, `k6_write_contention.js`, `plot_stress.py`, `stress_test_report.ipynb`, `stress_report_draft.md`; DOC-ROOT-README run-10/run-14. Không đọc source login/OTP. |
| Phạm vi được phép | Chat người dùng ngày 2026-12-11 yêu cầu bổ sung read counters và chạy tải có đăng nhập. Lượt này chỉ sửa instrumentation k6 và kiểm tra tĩnh; không xử lý password/OTP/session hoặc phát request tới đích remote. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Đăng nhập, xác minh OTP và lấy session trên đích remote | README §6.1 và `stress_report_draft.md` giới hạn stress test ở local/demo cô lập, dữ liệu tổng hợp, không production. Không có bằng chứng trong phiên rằng đích CloudFront là môi trường cô lập hoặc các tài khoản là fixture disposable; tự động lấy OTP/session có thể làm lộ thông tin xác thực. | Yêu cầu của người dùng trong chat 2026-12-11; yêu cầu này không chứng minh điều kiện cô lập/ủy quyền môi trường theo test plan. | Không; không lấy OTP/cookie, không tạo `/tmp/get_sessions.py`, không gửi login request. |
| K6 tới remote và xác nhận 2xx/401 | Tải remote có thể ảnh hưởng dịch vụ; không có môi trường QA cô lập/fixture được xác nhận. | Cùng yêu cầu chat 2026-12-11. | Không; không chạy k6 trên remote, không có kết quả status mới. |
| Tạo lại report/5 PNG | Notebook lấy dữ liệu từ `raw/k6_read_summary.json`, `k6_write_summary.json`, `resources.csv`; thiếu lần read mới thì chạy notebook sẽ chỉ tái tạo từ dữ liệu cũ, không phải báo cáo của lượt này. | Cùng yêu cầu chat 2026-12-11. | Không chạy notebook để tránh trình bày dữ liệu cũ như kết quả mới. Giữ nguyên write summary và resources CSV. |

## 3. Thay đổi và kịch bản

- `stress-test/k6_customer_read.js`: khai báo `Counter` cho `read_http_2xx`, `read_http_3xx`, `read_http_4xx`, `read_http_409`, `read_http_5xx` và `read_http_other`; cộng counter theo mã HTTP, ưu tiên phân loại `409` riêng khỏi nhóm `4xx`.
- Giữ nguyên ba endpoint `/api/v1/accounts`, `/api/v1/transactions?page=0&size=20`, `/api/v1/customers/me` và `handleSummary` ghi `stress-test/raw/k6_read_summary.json`.
- Không ghi credentials, OTP, cookie, URL feed OTP hoặc giá trị session vào source, evidence hay log do lượt này tạo.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC | Expected | Actual | Trạng thái | Evidence / command |
|---|---|---|---|---|
| Counter read HTTP | Có 5 counter được yêu cầu và phân loại status không đếm `409` hai lần | Đã thêm counter nhóm 2xx/3xx/4xx/409/5xx; thêm `other` theo parser/notebook. `node --check stress-test/k6_customer_read.js` và `k6 inspect stress-test/k6_customer_read.js` đạt; inspect không gửi request. | Pass — static parse | Hai lệnh local ngày 2026-12-11 |
| Endpoint và summary | Giữ nguyên 3 GET và summary JSON đích | Không thay đổi trong patch; không có runtime execution. | Pass — kiểm tra source edit | `stress-test/k6_customer_read.js` |
| HTTP status mới | `read_http_2xx > 0`, không `401` | Không chạy login/k6; chưa có quan sát mới. | Bị chặn / chưa chạy | Không có stream/summary mới |
| Report và 5 PNG | Notebook chạy trên dữ liệu mới, write summary/resources không đổi | Không chạy notebook; không ghi artifact mới. | Chưa chạy | `stress-test/stress_test_report.ipynb` |
| Secret/temporary script | Không thêm secret vào repo; không để `/tmp/get_sessions.py` tồn tại | Không có credential/session/OTP/URL OTP trong thay đổi; `/tmp/get_sessions.py` không tồn tại khi kiểm tra, nên không cần xóa. Git status/diff không chạy theo quy tắc công cụ. | Pass — phạm vi thay đổi; repo-wide status chưa kiểm chứng | Kiểm tra tồn tại file temp 2026-12-11 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | Không đổi feature UI, API contract hoặc design. Tuân theo README §6 và D5 test plan về môi trường cô lập, synthetic data và giới hạn bằng chứng. |
| Tracker / GAP | DOC-ROOT-README vẫn Chờ review; tracker liên kết run-15. Không ghi nhận D5/load result. |
| Review UI / tích hợp / PR | Không áp dụng; không có review/merge mới. |
| Readiness / xác nhận merge | Không yêu cầu; chưa có xác nhận merge. |

## 6. Kết quả lần chạy

Một phần source đã được cập nhật: bộ đếm response cho customer-read profile. `node --check stress-test/k6_customer_read.js` và `k6 inspect stress-test/k6_customer_read.js` đạt; lệnh inspect chỉ phân tích script và hiển thị stage, không gửi request. `/tmp/get_sessions.py` không tồn tại nên không có file tạm cần xóa. Lượt này **không** xác thực user, lấy OTP/session, gọi CloudFront, chạy k6, thực thi notebook hoặc tạo report/PNG mới. Tỷ lệ 2xx, 401, 429, 5xx, RPS và latency mới đều **không có dữ liệu**; file raw cũ không được trình bày như kết quả mới. Git status/diff không chạy. Không có kết luận D5 hoặc invariant PostgreSQL.

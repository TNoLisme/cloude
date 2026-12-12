# Phiếu chạy task DOC-ROOT-README / run-10

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `digitalbanking-docs/docs-frontend/management/03-work-tracker.md` |
| FE SHA / working tree | Không xác minh commit trong lần này; working tree đã dirty theo phiếu run-08/run-09, không quy thay đổi trước đó cho run-10. |
| BE SHA / môi trường | Không sửa/chạy backend; không gọi API/AWS/DB. |
| Contract | OpenAPI v1.5.0; không đổi API/contract. |
| Mức chứng minh | Source review và kiểm tra cấu trúc/syntax; không chạy tải hoặc kiểm chứng API/browser/DB invariants. |
| Nguồn đã đọc | `stress-test/plot_stress.py`, `stress-test/stress_report_draft.md`, `scripts/seed_demo_aws.py`, API auth/account/transaction/transfer controllers, session/CSRF config, BE-ID-TEST-03, BE-TRF-03, FE README/tracker/roadmap/lifecycle/template, `docs-common/design/05. Modules contract.md`, root README §6. |
| Phạm vi được phép | Yêu cầu người dùng trong chat ngày 2026-12-11: hoàn thiện k6 read/write, resource collector local/SSH, notebook tiếng Việt và cập nhật README/evidence. Không phát request ghi hoặc sửa backend runtime. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Transfer runtime/provider | BE-TRF-03 ghi transfer candidate/runtime/provider readiness cần xác nhận; POST có thể tạo chuyển tiền. | Người dùng yêu cầu công cụ trong chat 2026-12-11; không có xác nhận owner BE trong phiên. | Có thể hoàn thiện công cụ có opt-in gate; không chạy POST cho tới khi xác nhận runtime, dữ liệu disposable và test credentials. |
| Step-up và idempotency | API trả 428 step-up; replay/conflict không được suy ra từ 428. | Contract/source hiện hành. | Có, mismatch được đếm tách; không coi step-up là replay/conflict thành công. |
| Resource sampler | Compose/source dùng Docker PostgreSQL 16; host/SSH access chưa đo. | Yêu cầu người dùng chat 2026-12-11. | Có, chạy kiểm tra syntax và notebook fixtures; không chạy sampler liên tục để tránh đụng output thật. |

## 3. Thay đổi và kịch bản

- `stress-test/k6_read.js`: ramp-arrival 1→4→8→12→16→20 req/s trên accounts/transactions/customer self, scale 1=60s và scale 10=10 phút; summary JSON và `--out json=...` stream, loopback mặc định.
- `stress-test/k6_write_contention.js`: replay cùng key/payload; cùng key/khác payload; batch contention 4 POST song song trên cùng source account, 1 batch/s tối đa 30s. Counter phân nhóm 2xx/3xx/4xx/409/428/429/5xx/other; mismatch riêng. Tối đa 60s, khóa bằng `ENABLE_WRITE_TESTS=1` và yêu cầu cookie/CSRF/ID synthetic.
- `stress-test/collect_resources.sh`: một sampler dùng chung local/SSH, CSV header theo parser, mặc định 2s, SSH host-key checking strict.
- `stress-test/stress_test_report.ipynb`: notebook JSON chuẩn; nạp parser dùng chung, hiển thị DataFrame throughput/status/percentile/peak và 5 plot inline + PNG.
- Root README §6 ghi lệnh và giới hạn an toàn; tracker DOC-ROOT-README vẫn Chờ review, §7 còn mở.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC | Expected | Actual | Trạng thái | Evidence / command |
|---|---|---|---|---|
| k6 read | Ba GET route, DURATION_SCALE, summary + JSONL stream | Script ramp 60s–10m; static JS syntax passes; không chạy k6/API. | Pass — syntax; runtime chưa chạy | `node --check stress-test/k6_read.js`; 2026-12-11 |
| k6 write | replay/conflict/contention; counters; summary; side-effect gate | Static JS syntax passes; không gửi request, Transfer readiness chưa xác nhận. | Pass — syntax; runtime chưa chạy | `node --check stress-test/k6_write_contention.js`; BE-TRF-03 |
| Resource CSV | local/SSH, sample 2s, parser aliases | Shell syntax passes; không chạy sampler liên tục. | Pass — syntax; sampling chưa chạy | `bash -n stress-test/collect_resources.sh`; 2026-12-11 |
| Notebook | DataFrame và 5 PNG inline/saved | JSON parse + nbconvert smoke passes với artifact tổng hợp tạm thời; đủ 5 PNG sinh ra trong temp path rồi bị dọn; không ghi vào raw/plots thực. | Pass — synthetic smoke | `jupyter nbconvert --to notebook --execute ...`; 2026-12-11 |
| README/tracker | Hướng dẫn, giới hạn, evidence link | README §6 được chỉnh nội dung profile write; tracker link run-10. | Pass — tài liệu | Root README §6; tracker |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide | Không đổi feature/API/contract; root README §6 mô tả tooling và caveat. |
| Tracker / GAP | DOC-ROOT-README tiếp tục Chờ review; run-10 bổ sung evidence cho stress tooling; §7 còn mở. Transfer runtime/provider readiness chưa xác nhận. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Chưa có; không commit/merge. |
| Readiness / xác nhận merge | Không yêu cầu commit/merge. |

## 6. Kết quả lần chạy

Kết quả k6 JS parse (`node --check` cho hai profile), shell parse (`bash -n`) và JSON parse đều pass. Notebook execute qua nbconvert thành công trên fixtures synthetic nằm trong thư mục tạm; nó tạo đủ năm PNG, sau đó trap xóa fixtures/output. Không chạy k6 vì chưa cần benchmark; không gọi API/DB, không chạy sampler liên tục hoặc write test vì transfer runtime/provider readiness và tài khoản/session disposable chưa được xác nhận. Không có kết quả tải/D5 hoặc bằng chứng ledger/idempotency invariants.

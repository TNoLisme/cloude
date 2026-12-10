# Phiếu chạy task FE-REL-V1-M6 / run-04

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 29/11/2026 Asia/Bangkok, Codex |
| Task cha / con | FE-REL-V1-M6 / FE-07-01 và FE-06-02 |
| FE SHA / working tree | Nhánh `codex/fe-be-v1-integration`, nền `c1092cc`, có thay đổi M6 Fraud và M7 responsive chưa commit khi bắt đầu |
| BE SHA / môi trường | Runtime `c1092cc`, image M7 `sha256:a8ef2203045c573e92a4755cd7f72496b43b8cbe3dd2c883c23f419992711`, project `banking-qa-m6-browser` với PostgreSQL 16 volume mới |
| Contract | `/api/v1`, OpenAPI `info.version=1.2.0`, blob `2f85d46edcb6f647b0a75a41bfa05d92f08e4457`. `exportAudit` và `reviewFraudFlag` kế thừa từ v1.1.0 |
| Mức chứng minh | Browser Chrome 158.0.8127.88, viewport 1440×900, artifact production M7 và BE v1 thật |
| Nguồn đã đọc | FE README, tracker, roadmap và merge plan, lifecycle, FE-TEST-03 / FET-10/11, FE-06/07, thiết kế OPS-FRAUD/STAFF-AUDIT, Common API §8.6.3/8.7.2, Common Security §5.1, OpenAPI, DEC-INT-025/026, M6 run-02/03 và M7 run-01 |
| Phạm vi được phép | Chat 29/11/2026 “chạy **Audit JSONL/413 trước, rồi Fraud Review**” |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Quyết định người dùng | Tiếp tục |
|---|---|---|---|
| GAP-12 | Auditor tải JSONL, vượt maxRows trả 413 | DEC-INT-025, chạy Audit trước | Có |
| GAP-07/11 · FR-048 | Operations review cờ và đối chiếu 409 qua GET theo reference | DEC-INT-026, chạy sau Audit | Có |
| Review/merge | FE-TEST-03 và mốc merge cần phê duyệt riêng | Lượt này chỉ chạy kiểm chứng | Giữ mở |

## 3. Thay đổi và kịch bản

- Dựng `docker compose -p banking-qa-m6-browser --env-file NUL -f compose.yaml -f compose.qa.yaml up --no-build --wait --wait-timeout 100` với BE/SMS/PostgreSQL loopback 18094/18095/15441 và CORS origin `http://127.0.0.1:5179`. Phục vụ `vite preview --host 127.0.0.1 --port 5179 --strictPort` với `API_PROXY_TARGET=http://127.0.0.1:18094`. Dùng artifact `index-Qt34uF1T.js` từ M7, SHA-256 `D10AA8B351D176CDB4F293841FB5CE6F06F008199414725C70FCA26655072587`.
- [qa-m6-browser.mjs](qa-m6-browser.mjs) dùng Node 22.14.0 và Playwright. Nạp `QA_PLAYWRIGHT_MODULE` từ Playwright đã cài và `M6_QA_SECRETS` từ file secret tạm ngoài repo. Script seed 12 giao dịch 2.000,00 VND giữa hai fixture QA để tạo audit và cờ OPEN trên stack riêng, rồi chạy Audit trước Fraud. `--fraud-only` dùng lại các cờ chưa tiêu thụ, hữu ích khi cần chạy riêng ca Fraud. File tải, OTP, credential và CSRF không có trong evidence.
- Hai lần chạy đầu đã tạo dữ liệu tổng hợp. Lần đầu dừng ở logout sau khi driver gọi GET session ngoài UI và làm token trong UI cũ đi. Chuyển seed sang token từ phản hồi OTP. Lần kế đạt Audit, ALLOW/ESCALATE/CLOSE rồi dừng cạnh tranh 403 vì driver dùng token cũ sau SPA bootstrap. Sửa driver lấy token từ GET session do lần điều hướng tới trang Fraud tự thực hiện và chạy `--fraud-only` đạt toàn bộ phần Fraud. Không cần thay đổi hành vi ứng dụng hoặc tắt CSRF.
- Chạy lại toàn bộ `node qa-m6-browser.mjs` sau khi kiểm `prettier --check` và `node --check`. Lượt cuối seed thành công, đạt hai ca Audit trước bốn ca Fraud, `0 pageerror` và exit 0.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| FET-11 · JSONL | Auditor tải đúng file theo reference đang lọc | HTTP 200, `application/x-ndjson`, `.jsonl`, đúng reference, 2 dòng parse JSON và có `TRANSFER_COMPLETED`, UI báo đã gửi tệp | Đạt | `node qa-m6-browser.mjs`, phần Audit |
| FET-11 · 413 | Bộ lọc có hơn 1 dòng với `maxRows=1` trả lỗi và không có file | HTTP 413 `EXPORT_TOO_LARGE`; modal còn mở, có hướng dẫn thu hẹp bộ lọc, số lượt tải thêm bằng 0 | Đạt | `node qa-m6-browser.mjs`, phần Audit |
| FET-10 · ALLOW/ESCALATE/CLOSE | Mỗi quyết định trả đúng trạng thái và reviewer/time. ESCALATE vẫn review được | HTTP 200 cho `ALLOWED`, `UNDER_REVIEW`, `CLOSED`; nút review hiện tiếp cho `UNDER_REVIEW`, ẩn khi terminal | Đạt | `node qa-m6-browser.mjs --fraud-only` |
| FET-10 · 409 cờ đã được xử lý từ ngoài UI | UI giữ cờ OPEN, BE đã CLOSE, confirm tiếp bị từ chối và đọc lại đúng cờ | POST cạnh tranh qua API QA thật trả 200 CLOSED, POST từ Chrome trả 409 `FRAUD_FLAG_ALREADY_CLOSED`. GET theo đúng reference/flagId trả CLOSED, UI hiện trạng thái và ẩn nút review. Chrome phát đúng một POST | Đạt | `--fraud-only`, một UI và một HTTP caller dùng cùng phiên QA, chưa thực thi hai UI đăng nhập độc lập |
| Kiểm lỗi trang | Chrome không phát sinh `pageerror` trong lượt đầy đủ cuối | 0 `pageerror` và process exit 0 | Đạt | `node qa-m6-browser.mjs` |

`BLOCK` đã kiểm trên Chrome trong [M7 run-01](../../FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md). Lock contention `NOWAIT`, bốn quyết định, rollback C2 và ledger đã kiểm riêng bằng [BE HTTP/PostgreSQL](run-03.md). Ca Chrome lần này xác minh trạng thái terminal được đọc lại sau 409.

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Tài liệu và tracker | [Tracker](../../../management/03-work-tracker.md), [phần còn mở](../../../management/20-integration-pending-verification.md), [hướng dẫn local](../../../guides/01-local-development.md) |
| UI và review | Chat 29/11/2026 cho chạy Audit trước Fraud. Review riêng của owner và UI cuối theo tracker |
| Readiness / merge | Có bổ sung bằng chứng cho hai lát M6. Review revision và xác nhận mốc merge còn mở |

## 6. Kết quả lần chạy

Đạt các ca browser Audit JSONL/413 và Fraud `ALLOW`, `ESCALATE`, `CLOSE`, `409` trong phạm vi lượt chạy. Lát maker–checker, review merge và ca permission/cache đa tab vẫn theo tracker. Không ghi nhận nghiệm thu toàn bộ M6/M7 từ lượt này.

# Phiếu chạy task FE-REL-V1-M7 / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 29/11/2026 Asia/Bangkok, Codex |
| Task cha / con | M7 tích hợp v1, FE-REL-01/02/03 |
| FE SHA / working tree | `codex/fe-be-v1-integration@c1092cc`, có thay đổi Fraud Review M6 chưa commit ngay lúc bắt đầu. Build cuối gồm các thay đổi đó và bản sửa responsive M7, vẫn ở working tree |
| BE SHA / môi trường | Runtime từ source `c1092cc`. Docker `--build` tạo manifest `sha256:a8ef2203045c573e92a4755cd7f72496b43b8cbe3dd2c883883c23f419992711`. Stack `banking-qa-m7`, PostgreSQL 16 với volume mới, dữ liệu synthetic. Ca kiểm thử BE của M6 hiện diện trong working tree, ngoài artifact runtime |
| Contract | `digital-banking-v1.yaml` `info.version=1.2.0`, blob `2f85d46edcb6f647b0a75a41bfa05d92f08e4457`, base `/api/v1`. DEC-INT-022 bổ sung recipient resolve vào nền v1.1.0 |
| Mức chứng minh | Full FE regression cục bộ, QA HTTP thật và Chrome headless trên artifact production phục vụ qua Vite Preview |
| Nguồn đã đọc | FE README, tracker, roadmap, kế hoạch tích hợp 09 §3–4, lifecycle, FE-TEST-01–04, FE-UI-04, feature/AC của lát liên quan, Common 07 và DEC-INT-022, SRS §10, Security §4–5, hướng dẫn QA/handover |
| Phạm vi được phép | Regression, responsive/accessibility, build/deploy smoke và bàn giao theo phạm vi đã đủ điều kiện |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Quyết định người dùng | Tiếp tục |
|---|---|---|---|
| FE-REL-01/02 | Có thể chạy regression và kiểm phần tích hợp đã rõ trên snapshot hiện tại | Chat 29/11/2026 “thực hiện m7” | Có, với kiểm chứng độc lập |
| Nghiệm thu đầy đủ / FE-REL-03 | M4 còn browser, M5 đang hoãn, M6 còn browser và lát maker–checker, Cloud cần đích triển khai đã chốt | Chờ owner xác nhận phần còn thiếu hoặc phạm vi phát hành | Giữ mở cho nghiệm thu, Cloud và merge |

## 3. Thay đổi và kịch bản

- Sửa tràn ngang shell staff v1 ở 360 px. Thanh điều hướng chuyển lên trên và xuống dòng ở viewport ≤767 px. Thanh phiên và định danh dài có thể xuống dòng. [Thiết kế Audit](../../../design/screens/STAFF-AUDIT.md#6-responsive) · [Thiết kế Fraud](../../../design/screens/OPS-FRAUD.md).
- Dùng Node `22.14.0`, Playwright với Chrome `158.0.8127.88`, FE `http://127.0.0.1:5178`, BE `127.0.0.1:18090`, SMS `18091`, PostgreSQL `15439`. Dựng QA bằng `docker compose -p banking-qa-m7 --env-file NUL -f compose.yaml -f compose.qa.yaml up --build --wait --wait-timeout 150` và `vite preview --host 127.0.0.1 --port 5178 --strictPort` với `API_PROXY_TARGET=http://127.0.0.1:18090`. CORS chỉ thêm origin QA này qua cấu hình lần chạy. QA role và secret theo [hướng dẫn BE](../../../../docs-backend/deployment/qa-backend-local.md).
- [qa-m7-browser.mjs](qa-m7-browser.mjs) chạy trên dữ liệu tạo bởi `digitalbanking-backend/scripts/qa-api-smoke.py`. Lượt kiểm lại Fraud/Admin dùng `--staff-review-only`. Dữ liệu thử đã dùng phải được bổ sung trên stack disposable trước khi chạy lại. Lần này gọi API chuyển 7 giao dịch tổng hợp 2.000,00 VND để tạo thêm cờ OPEN, dùng helper login/request của smoke script và key mới cho từng giao dịch. Không ghi credentials, OTP, cookie hoặc CSV vào evidence.
- Artifact cuối `dist/assets/index-Qt34uF1T.js` SHA-256 `D10AA8B351D176CDB4F293841FB5CE6F06F008199414725C70FCA26655072587`; `dist/assets/index-C5NQu88M.css` SHA-256 `3875A9D4BC16C905B486557A0477D6164B757C6AAF1558F7490D08E1233CC13A`. Vite báo entry 1.132,15 kB, gzip 357,29 kB, cảnh báo chunk >500 kB và annotation của Zod. Chưa có budget được duyệt để coi cảnh báo là lỗi gate.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Kết quả | Evidence |
|---|---|---|---|---|
| FE-REL-01 · Checks | Lint, format, OpenAPI, typecheck, test, build đạt trên cây tích hợp | 43 file / 261 test đạt trong lượt bắt đầu trước sửa CSS. Staff 16/16 và format/lint/typecheck/build đạt khi kiểm lại bản sửa | Đạt cục bộ | `eslint . --max-warnings=0`, `prettier --check`, `node scripts/check-api.mjs`, `tsc -b`, `vitest run --no-file-parallelism`, `vitest run src/features/staff/v1/V1StaffWorkspace.test.tsx --testTimeout 20000`, `vite build` ngày 29/11 |
| FET-01/03/08/09 · Customer | Phiên cookie, account self, lịch sử/chi tiết và hạn mức đọc được, reload/logout đúng | HTTP smoke kiểm account owner/masking và phạm vi. Chrome OTP, dashboard, detail deep link, hạn mức sau reload và 401 sau logout đạt | Đạt các ca đã chạy | `qa-api-smoke.py` và browser trên build cuối |
| FET-02 | Các lỗi OTP và FIDO/passcode theo phạm vi đã duyệt | Regression FE có các ca lỗi OTP. FIDO/passcode và đầy đủ kịch bản lỗi QA thật chưa thuộc bằng chứng run này | Một phần | Vitest auth; GAP-04 |
| FET-04–07 · Transfer | Submit, step-up, replay/unknown và invariant | HTTP smoke chuyển và replay cùng payload thành công trên DB QA. Stress T2 và browser 428/double-submit/reload còn mở từ M5 | Một phần | `qa-api-smoke.py`; [Kiểm chứng còn mở](../../../management/20-integration-pending-verification.md) |
| FET-10/11 · Staff | Quyền đọc/ghi fraud và tải Audit thật | Chrome Auditor xem fraud chỉ đọc, tải CSV chứa sự kiện `TRANSFER_COMPLETED`; Operations `BLOCK` thành công ở lượt đầu và lượt kiểm lại bản sửa; Admin xem Audit không có nút export. QA HTTP có 403/409 review và 413 export. Browser 413 và toàn bộ quyết định/xung đột vẫn còn | Một phần | `qa-m7-browser.mjs` và `--staff-review-only`, `qa-api-smoke.py`, [M6 run-03](../../FE-REL-V1-M6/2026-11-29-c1092cc/run-03.md) |
| FET-09/12 · Maker–checker | Limit/role change đi hết luồng và self-approve bị chặn | Lát đọc hạn mức đạt. Luồng ghi/duyệt M6 chưa sẵn sàng để nghiệm thu FE | Bị chặn | Tracker M6 và handoff 19 |
| FET-13 · Role/session | Sai role qua direct URL bị chặn, phiên logout hết hiệu lực | Auditor bị chặn khi mở `/staff/approvals`; cùng browser context chuyển vai theo logout/login; cookie `HttpOnly`, `Path=/`, `SameSite=Strict`. Python smoke kiểm CSRF/ownership. Chưa có đủ ca đa tab/cache sau thu hồi quyền | Một phần | Chrome và QA HTTP |
| FET-14 · Responsive | Login, customer và staff không tràn ngang ở 360/768/1440 px | Audit ở 360 px tràn 151 px trước sửa. Sau sửa, login, customer, staff audit và fraud detail ghi 0 px tại cả ba viewport. Tab đi từ username đến password. Chưa đo contrast, zoom 200%, screen reader và toàn bộ keyboard flow | Đạt responsive mẫu, accessibility một phần | Lượt Chrome 1 phát hiện lỗi, lượt 2 kiểm Audit/Customer/Login, lượt `--staff-review-only` kiểm Fraud/Admin |
| FET-15 · Smoke | Build, deep link, API proxy và HTTPS/cookie trên môi trường đích | Bản build phục vụ deep link 200, không có mock worker, gọi `/api/v1` thật qua proxy. Cloud/HTTPS/Secure-cookie và CI trên đúng revision chưa chạy | Đạt smoke local, Cloud còn mở | Vite Preview và Chrome |

Lượt Chrome thứ hai đã kiểm lại Audit thành công rồi dừng vì cờ OPEN đã được sử dụng trong lượt trước. Tạo dữ liệu tổng hợp mới trong cùng stack và kiểm lại Fraud/Admin thành công. Giữ riêng hai lần chạy để không tính việc thiếu fixture là lỗi nghiệp vụ.

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Design / guide | [Audit](../../../design/screens/STAFF-AUDIT.md), [Fraud](../../../design/screens/OPS-FRAUD.md), [Local QA](../../../guides/01-local-development.md) |
| Tracker / GAP | [Work tracker](../../../management/03-work-tracker.md), [mục còn mở](../../../management/20-integration-pending-verification.md) |
| Review UI của người dùng | Chat 29/11/2026 cho chạy M7. Duyệt UI từng lát giữ theo phiếu trước đó |
| Review tích hợp / PR | Chờ review revision có commit và CI. Chưa có ngoại lệ Must AC từ owner |
| Readiness / xác nhận merge | Chờ xác nhận phạm vi phát hành, đóng blocker trong phạm vi hoặc ngoại lệ từ đúng owner, Cloud target và xác nhận mốc merge riêng |

## 6. Kết quả lần chạy

**Đang kiểm chứng.** Regression FE, sửa responsive staff, smoke local và các ca browser nêu trên đã có evidence. FE-REL-01/02 còn thiếu độ phủ theo ma trận. FE-REL-03 mới đạt phần local và tổng hợp bàn giao. Cần chốt môi trường Cloud/HTTPS đích. Nếu muốn nghiệm thu một tập lát nhỏ hơn phạm vi đầy đủ, cần FE/QA và owner liên quan xác nhận lát nào được bàn giao cùng ngoại lệ áp dụng. M5 giữ trạng thái tạm hoãn, maker–checker M6 giữ theo GAP. Chưa commit, push, deploy Cloud hay merge.

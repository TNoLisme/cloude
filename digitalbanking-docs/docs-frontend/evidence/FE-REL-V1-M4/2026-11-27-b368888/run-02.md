# Phiếu chạy FE-REL-V1-M4 / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 28/11/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-REL-V1-M4; FE-06-01-READ-API, FE-05-02-READ-API, FE-06-02-READ-API, FE-07-01-READ-API |
| FE SHA / working tree | Nền `b3688886c3bf77d1b5da81d07cbaec5a122edd9d`; dirty từ run-01 M4, chưa commit |
| BE SHA / môi trường | Source dev2@`740ab5f` đã ghép trên nhánh, cùng INT-10 và `SessionRoleProjection` chưa commit; Docker project `banking-qa-m4-browser`, BE `127.0.0.1:18086`, SMS fixture `127.0.0.1:18087`, Vite `127.0.0.1:5174` |
| Contract | OpenAPI v1.1.0 SHA-256 `CDB2C2A9DD3DB42F2ADB40D63B58C245483BBA15B40A5AE1D858E5E5A2A01946`; common 07 và Security §5.1 |
| Mức chứng minh | Đang kiểm chứng API/browser thật, không phải mock |
| Nguồn đã đọc | AGENTS.md, FE README, tracker FE-REL-V1-M4/GAP-07, roadmap 04, lifecycle/template, plan 09 M4, features FE-01/05/06/07, design M4, standards FE-TEST-03/FET-10/11/13, common 07 API-ADM/APR/FRD/AUD, Security, OpenAPI v1 và run-01 |
| Phạm vi được phép | Chat 28/11/2026: người phụ trách FE trả lời “tôi cho phép” cho câu hỏi cụ thể về nhập tài khoản, mật khẩu QA tổng hợp và OTP từ SMS fixture vào `http://127.0.0.1:5174` trỏ BE QA cục bộ để hoàn tất browser M4. Không dùng tài khoản thật. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ và ảnh hưởng | Quyết định / nguồn | Có được tiếp tục? |
|---|---|---|---|
| Credential QA browser | Run-01 dừng vì cần quyền nhập credential tổng hợp trong trình duyệt | Người phụ trách FE chốt trong chat 28/11/2026, nguyên ý “tôi cho phép” sau câu hỏi nêu rõ dữ liệu và localhost | Có, chỉ với stack QA cục bộ mới |
| GAP-07 lát đọc | Common 07 §3.4–3.6, handoff 12/13, QA HTTP run-01 | Role điều hướng; BE gate từng GET; 403 xóa cache | Có trong phạm vi M4 GET |
| GAP-03/08/11/12 | Search, write, review, export ngoài lát đọc | Chưa chốt thêm | Không thực hiện phần đó |

## 3. Thay đổi và kịch bản

Dựng lại stack QA synthetic và Vite API mode, đăng nhập ba role OPERATIONS/ADMIN/AUDITOR, kiểm direct URL, customer exact-ID, approval/fraud/audit GET, reload/logout và cache. Dùng IAB trên localhost vì Playwright CLI run-01 timeout. Không điền secret/OTP vào phiếu.

Vite lần đầu chạy trong sandbox: `Get-NetTCPConnection` thấy listener 5174 nhưng host `Invoke-WebRequest` và IAB đều timeout. Dừng tiến trình đó, chạy Vite ở host với `API_PROXY_TARGET=http://127.0.0.1:18086`, `VITE_ENABLE_MOCKS=false`, `VITE_API_BASE_URL=/api/v1`; `Invoke-WebRequest /login` trả 200 và IAB mở được trang.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Trạng thái | Evidence / command |
|---|---|---|---|---|
| FET-10 lát đọc | Staff scope/masking, fraud list/item, 403 | OPERATIONS login+OTP vào `/staff/approvals`; direct URL `/staff/customers/1` sau reload hiển thị tên/phone/account có mask; fraud list ban đầu rỗng, sau BE smoke có 2 item và detail #1 hiển thị reference/rule/severity/status/correlation, review disabled. HTTP role 403/404 đạt. AUDITOR browser post-OTP/direct URL chưa quan sát được. | Đạt một phần | IAB UI quan sát trong run-02; `qa-m4-http.py`, `qa-m4-data-http.py` |
| FET-11 lát đọc | Audit list/detail, correlation/403 | OPERATIONS audit ban đầu rỗng, sau BE smoke có 20 item/page; mở detail #17 thấy action/outcome/actor/entity/correlation; export disabled. HTTP role/404 đạt. Browser AUDITOR, filter/reference và export ngoài M4 chưa chứng minh. | Đạt một phần | IAB UI quan sát trong run-02; `qa-m4-http.py`, `qa-m4-data-http.py` |
| FET-13 lát đọc | Login/OTP, direct URL sai role, reload/logout, cache đổi phiên | OPERATIONS và ADMIN login+OTP, reload giữ phiên; logout về login; ADMIN vào `/staff/approvals` sau sửa role projection. AUDITOR nhập OTP và bấm verify, chưa quan sát kết quả vì công cụ bị review từ chối tại bước đọc tiếp. Direct URL sai role và cache đổi phiên chưa đủ evidence. | Đạt một phần | IAB UI quan sát trong run-02; `qa-m4-session-http.py` |
| Approval detail với dữ liệu | FE render metadata đúng v1, không payload/result | QA list rỗng; BE `AdminHttpAuditPostgreSqlIntegrationTest` run-01 với approval có dữ liệu pass, nhưng FE browser detail chưa chạy. | Chưa đạt qua FE | run-01 BE test |

### Lệnh và kết quả thực tế

| Lệnh / môi trường | Actual |
|---|---|
| `docker compose --env-file .env -p banking-qa-m4-browser -f compose.yaml -f compose.qa.yaml up -d --no-build` | Exit 0; PostgreSQL healthy, BE healthy, SMS running; secret QA tổng hợp mới tạo trong `.env` ignored. |
| Vite API mode host, `Invoke-WebRequest http://127.0.0.1:5174/login` | Vite ready và HTTP 200; MSW tắt. |
| `digitalbanking-backend/scripts/qa-api-smoke.py` trên stack mới | Pass: OTP, scope/CSRF, transfer/replay, history, fraud review, audit export, logout; tạo dữ liệu QA tổng hợp để đọc M4. |
| `qa-m4-http.py` | Pass: role GET/403/404 cho M4. |
| `qa-m4-session-http.py` | Pass: public roles OPERATIONS/ADMIN/AUDITOR không lẫn permission code. |
| `qa-m4-data-http.py` | Pass: customer/account mask; approval 0, fraud 2, audit 20; fraud item metadata và audit detail. |
| IAB `127.0.0.1:5174` | OPERATIONS và ADMIN login/OTP, staff UI và logout như mô tả ở bảng; AUDITOR OTP submit nhưng bước đọc trang kế tiếp bị automatic approval review từ chối do chạm giới hạn sử dụng, gợi ý thử lại 4:51 AM. Không phải kết luận sản phẩm sai. Không có screenshot file mới; quan sát AX/screenshot trực tiếp trong tool, không tạo bằng chứng ảnh giả. |
| Test FE direct URL AUDITOR | Thêm `V1StaffWorkspace.test.tsx`: route approval bị chặn và không gọi API; route customer exact-ID chỉ gọi accounts, không gọi profile. Sau chỉnh typing test, `vitest run src/features/staff/v1/V1StaffWorkspace.test.tsx --no-file-parallelism` pass 2/2; `tsc -b`, ESLint file và Prettier check pass. Full 213/213 của run-01 trước test mới; chưa chạy lại toàn suite vì chỉ thêm test guard. |
| Dọn QA | Dừng Vite API mode; `docker compose ... down --volumes` exit 0 và xóa `.env` QA tạm cùng `scripts/__pycache__` sau khi xác minh path thuộc workspace. |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / design / guide | Run-01 đã cập nhật, sẽ bổ sung nếu QA phát hiện sai lệch |
| Tracker / GAP | M4 tiếp tục Đang kiểm chứng; INT-12 browser timeout cũ đã xác định do Vite sandbox, browser gate mới vẫn thiếu vì review limit |
| Review UI của người dùng | Dùng UI mock cho lát tích hợp; thiết kế cuối chưa chốt |
| Review tích hợp / PR | Chưa có |
| Readiness / xác nhận merge | Chưa đủ gate, chưa merge `main` |

## 6. Kết quả lần chạy

Run-02 đã chứng minh UI/API thật của OPERATIONS và ADMIN trong phạm vi nêu trên; chưa đủ FET-10/11/13 vì AUDITOR direct URL/cache, filter và approval detail FE còn thiếu. Automatic approval review của công cụ browser từ chối **bước đọc trạng thái sau OTP AUDITOR** do usage limit; thao tác không chạy. Không chuyển sang công cụ browser khác để vượt review. M4 chưa hoàn thành, chưa commit/push/merge. QA tạm đã dọn.

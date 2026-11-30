# Nhóm 00 · Môi trường, phạm vi và hồi quy

**Kết luận.** QA local đủ để tiếp tục kiểm các nhóm nghiệp vụ. Smoke HTTP và luồng browser một tab đạt. Đăng xuất khi có hai tab trả HTTP 403 và phiên vẫn hiệu lực trên BE. Cổng hồi quy còn đỏ vì 31 ca BE dừng ở assertion migration. Kiểm tải D5 và kiểm deployment HTTPS/DR thực tế còn thiếu đầu vào.

## 1. Định danh và đầu vào

| Thuộc tính | Giá trị |
|---|---|
| Ngày / yêu cầu | 29/11/2026, bắt đầu 22:02 Asia/Ho_Chi_Minh. Chat “Chạy luôn cho tôi các task của group 00” |
| FE/BE | `codex/fe-be-v1-integration@c1092cc9a42cec2896980ddcb3c55aacc10a8280`. Working tree lúc bắt đầu có thay đổi tài liệu và folder audit do đã được chuyển vị trí. Source FE/BE dùng bản c1092cc |
| Hợp đồng | OpenAPI 1.2.0 tại `/api/v1`, SHA-256 `a2c385c74b827cba9e355507e2129ff0aadebe12330a3663ec4df2ddf2dd6a3b` |
| Môi trường | Docker QA project riêng, PostgreSQL 16 V1–V26, backend port 18088, mailbox 18089, FE dev:api 5178 và preview build 5179 tại loopback. Node 22.14.0, pnpm 10.34.9, Java 21, Chrome 152.0.7977.82, Playwright 1.65.1 |
| Nguồn và phạm vi | [Nhóm 00](../../../groups/00-readiness-release.md), [BRD](<../../../../docs-common/02. BRD.md>), [SRS](<../../../../docs-common/03. SRS.md>), [Test plan](<../../../../docs-common/09. Test plan.md>), [FE-TEST](../../../../docs-frontend/standards/05-testing-and-acceptance.md). Dữ liệu synthetic. |

## 2. Kết quả từng task

| Task | Kết quả | Bằng chứng |
|---|---|---|
| **E2E-ENV-01** | **Pass QA local.** A: build/health/Flyway đạt. B: đăng nhập browser, MSW tắt, 24/24 correlation ID từ browser khớp access log BE. Auditor gọi `GET /api/v1/health` trả 200. C: mailbox nhận OTP và đủ sáu actor cho smoke. Seed này có hai CUSTOMER, phù hợp smoke và các ca với fixture hiện có. | [Lệnh và môi trường](checks/executed.md), [Chrome và API](api/browser.json), [log BE](backend/correlation.json) |
| **E2E-SCOPE-01** | **Đã rà nguồn.** Passcode/FIDO, tạo/duyệt hạn mức và vai trò, xử lý cờ gian lận thiếu luồng tương ứng trên FE v1 theo source. Phạm vi legacy và GAP được ghi riêng theo BRD/SRS. | [Bảng phạm vi và owner](scope.md) |
| **E2E-REL-01 A** | **Fail gate hồi quy.** FE lint, types, API generation, format đạt. Chạy mặc định 251/252, chạy tuần tự 252/252 và build đạt. BE 48/79 đạt, 31 dừng tại assertion V25. HTTP smoke đạt. 31/31 method/path v1 có ở runtime, nhưng metadata OpenAPI của runtime ghi `v0` và 29 operationId lệch YAML. | [Kết quả FE/BE](checks/executed.md), [chênh lệch OpenAPI](api/openapi-compare.json) |
| **E2E-REL-01 B** | **Pass smoke một tab, Fail FET-13 đa tab.** Password → OTP → customer → lịch sử sau reload → xác minh người nhận → gửi 3.000 VND → COMPLETED → logout → đăng nhập Auditor → xem audit → URL sai quyền. Đúng hai bút toán, debit và credit cùng 3.000 VND. Tab từ username tới password, viewport 360/768/1440 không tràn ngang ở dashboard, zoom visual viewport 2×. Lượt hai tab trả logout 403 và session vẫn trả 200. Console có cảnh báo tương thích Ant Design/React và một phản hồi 404 tải tài nguyên chưa định danh. | [Chrome một tab](api/browser.json), [kết quả ledger](checks/executed.md#http-và-chrome-qa), [Chrome hai tab](api/browser-session.json) |
| **E2E-REL-01 C** | **Pass phạm vi build/local, còn thiếu chứng minh triển khai.** Bản build FE phục vụ hai deep link và proxy Problem Details từ BE. Bốn ca packaged demo JAR đạt, có restart và log cấu trúc. QA HTTP quan sát DB_SESSION `HttpOnly`, `SameSite=Strict`, `Path=/`. Kiểm HTTPS cookie trên ingress thực tế, backup/restore và RTO/RPO chờ môi trường triển khai. | [Preview build](api/packaged-preview.json), [kết quả BE](checks/executed.md#backend), [readiness](../../../../docs-backend/deployment/common-readiness.md) |
| **E2E-REL-02** | **Blocked D5 / AC-031.** Không tìm thấy k6 runner cho hai workload trong workspace và k6 chưa có trên PATH. Seed QA hiện chỉ có 2 CUSTOMER, trong khi Test plan §7.6 yêu cầu tập synthetic 50–100 khách hàng và giữ rate limit. Chưa chạy tải nên không có latency, error rate hay bất biến sau tải. | [Test plan D5](<../../../../docs-common/09. Test plan.md>), [seed QA](checks/executed.md#môi-trường-qa) |
| **E2E-REL-03** | **Đã bàn giao nhóm 00 để review.** AC/FET và D1–D5 ngoài bằng chứng liệt kê ở đây giữ trạng thái theo lượt chạy của nhóm tương ứng. | Phiếu này, [ma trận yêu cầu](../../../TRACEABILITY.md) |

## 3. Ảnh để review

| Luồng | Ảnh |
|---|---|
| Đăng nhập và đọc dữ liệu | [Thử thách OTP](browser/login-otp.png), [lịch sử sau reload](browser/customer-history-reload.png) |
| Hiển thị | [360 px](browser/customer-360.png), [768 px](browser/customer-768.png), [1440 px](browser/customer-1440.png), [zoom 2×](browser/customer-zoom.png) |
| Chuyển tiền | [Xem lại](browser/transfer-review.png), [hoàn thành 3.000 VND](browser/transfer-completed.png) |
| Staff và quyền | [Nhật ký Auditor](browser/auditor-audit.png), [từ chối URL phê duyệt](browser/auditor-forbidden.png) |
| Lỗi phiên đa tab | [Cảnh báo chưa thu hồi phiên](browser/two-tabs-logout-result.png), [HTTP 403 và phiên còn hiệu lực](api/browser-session.json) |

## 4. Việc còn mở

| Việc | Ảnh hưởng | Owner và điều kiện chạy lại |
|---|---|---|
| Logout lỗi sau khi tab khác bootstrap phiên | **FR-006 / AC-004 / FET-13.** Đăng nhập tab A, mở lịch sử trên tab B, quay lại A bấm Đăng xuất. Tab B đọc session 200 và nhận CSRF khác giá trị A gửi. Logout A trả `403 AUTH_FORBIDDEN` thay vì 204. FE báo chưa xác nhận thu hồi và GET session vẫn trả 200. Tái hiện hai lượt, lượt sau xác nhận Problem code và tình trạng phiên. | FE/BE/Security đối chiếu rotation và session lifecycle đã chốt. Chạy lại ca sau khi sửa, xác nhận 204 và session cũ trả 401 trên cả hai tab |
| Assertion migration của hai suite vẫn kỳ vọng V25 | Cổng hồi quy BE đỏ. Các ca maker/checker dừng trong fixture trước khi kiểm hành vi | BE cập nhật kỳ vọng theo chain migration đã duyệt, rồi chạy lại nguyên suite |
| Metadata OpenAPI runtime khác YAML | Client hoặc tooling dùng Swagger runtime làm nguồn sinh SDK có thể lấy operationId khác contract | BE xác định nguồn công bố chính thức hoặc đồng bộ metadata với YAML |
| Test FE mock thất bại trong lượt mặc định | Gate `pnpm check` từng đỏ trong lượt này và test đạt khi chạy tuần tự | FE xác minh tính ổn định của `AuthPreview.test.tsx` trong gate CI mặc định |
| Thiếu luồng FE v1 đã ghi trong scope | FR-002/003, FR-033/050/051 và FR-048 cần audit chuyên đề | FE/BE/BA kiểm theo task và cung cấp fixture/contract cho phần đã chốt |
| Thiếu bộ chạy D5 và môi trường deploy thật | AC-031, HTTPS cookie trên ingress, DR/RTO/RPO chưa có số liệu | BE/QA cung cấp k6 runner và load seed theo §7.6. DevOps/QA cung cấp bản triển khai và bằng chứng backup/restore |

Source ứng dụng được giữ nguyên. Trạng thái review của người dùng đang chờ.

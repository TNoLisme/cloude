# Phiếu chạy task FE-03-01-TRANSACTION-PIN / run-02

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 14/12/2026, UTC+07, Codex |
| Task cha / con | FE-03-01 / [FE-03-01-TRANSACTION-PIN](../../../management/03-work-tracker.md), GAP-08/09 |
| FE SHA / working tree | Worktree codex/fix-transaction-pin-ui sạch lúc bắt đầu, từ origin/main 1c4d9530a6c06c4c1d11cf37465e98322ae283f6. Checkout gốc main 16884b60 có sửa đổi và mục untracked, giữ nguyên. |
| BE SHA / môi trường | Đọc cùng SHA, kiểm thử FE jsdom với dữ liệu tổng hợp. Không thay đổi BE. |
| Contract | OpenAPI 1.10.0 tại 1c4d9530, getTransactionPinStatus, verifyTransactionPin và createTransfer |
| Mức chứng minh | Đọc source, component test, CI và build. Tách việc kiểm chứng Cloud. |
| Nguồn đã đọc | README FE, tracker, management/04, guides/03, FE-03, CUST-TRANSFER, API-ERR-01, FE-AUTH-03, FE-TEST-03, FET-05/06, Common 07 §8.1.9–11, Security §PIN, Modules contract §5.7, OpenAPI v1 và DEC-TX-PIN-20261214. |
| Phạm vi | Chat ngày 14/12/2026 yêu cầu kiểm tra EC2 và sửa hai lỗi UI sau review. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Quyết định người dùng | Có được tiếp tục? |
|---|---|---|---|
| FE | UI bỏ qua bộ đếm mới sau hết khóa và không chờ Retry-After | “sửa luôn 2 lỗi UI trên nhé” trong chat 14/12 | Có |
| EC2 | [CD nền](https://github.com/TNoLisme/cloude/actions/runs/49172968661) bỏ qua SSH. Trước khi dừng, GET trạng thái PIN không phiên trả 401 và OPTIONS chuyển tiền thiếu header PIN. Chưa xác định image đang chạy. | “Chỉ cần CICD được là được, aws để mai bạn tôi deploy sau” trong chat 14/12 | Dừng kiểm tra AWS, không triển khai |

## 3. Thay đổi và kịch bản

Đối chiếu số lượt sau khi hết khóa và thử gửi lại PIN khi bị giới hạn tần suất. Không thay đổi ngưỡng, OTP, payload, quy tắc retry hay mock nghiệp vụ.

## 4. Đối chiếu hoàn thành

| Đầu ra / lệnh (UTC+07) | Kỳ vọng | Quan sát | Kết quả |
|---|---|---|---|
| 05:57:04 · `pnpm test src/features/transfers/v1/M5TransferPage.pin.test.tsx` trước sửa | Tái hiện cả hai lỗi | Ba ca cũ đạt. Ba ca mới thất bại, màn hình báo 5 thay vì 4 và ô nhập vẫn mở cho cả hai dạng Retry-After. | Đã tái hiện |
| 05:57:48 · Cùng lệnh sau sửa | Hết khóa giữ đúng số lượt, chờ đủ thời gian theo số giây hoặc HTTP-date | 6/6 đạt. Đồng hồ giả lập cho thấy còn 1 giây tại giây 59, không gửi thêm request khi submit form, người dùng có thể thử lại từ giây 60. | Đạt |
| 05:59:17–05:59:28 · `VITE_API_BASE_URL=/api/v1 VITE_ENABLE_MOCKS=false pnpm build` | Build theo biến môi trường CD | Mã thoát 0. Vite cảnh báo chunk trên 500 kB. Không tải lên AWS. | Đạt |
| 05:57:57–05:59:52 · `pnpm install --frozen-lockfile` rồi `VITEST_MAX_THREADS=2 VITEST_MAX_FORKS=2 pnpm check` | Chạy các bước CI frontend trên máy bằng Node 22.14.0 và pnpm 10.34.9 | Lint, typecheck, api:check v1/v2, format:check, test và build đạt. 479 đạt, 2 live advisory bỏ qua. Có cảnh báo jsdom trong AuditSearch, annotation Zod và kích thước chunk. | Đạt |
| `git diff --check`, `git diff --cached --check` | Không lỗi whitespace | Không có chẩn đoán | Đạt |

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| FE-03, CUST-TRANSFER, guide local, tracker | Đã cập nhật cách hiển thị và kiểm thử hai lỗi. Giữ nguyên GAP. |
| Review UI và tích hợp | Chờ duyệt, chưa chạy browser hay API thật cho bản sửa. |
| Commit và bàn giao | Người dùng chốt trong chat ngày 14/12/2026 “Vậy sửa frontend sau đó commit, để tôi tự push”. Commit local, không push, không mở PR, không merge. |

## 6. Kết quả lần chạy

Đạt ở mức kiểm tra frontend local. Mã FE được kiểm thử có Git tree `90060a4550b41d02f429b34b6e627720f21ff2e1` cho thư mục `digitalbanking-frontend` trong cùng commit với phiếu. Chạy `git log -1 --format=%H -- digitalbanking-docs/docs-frontend/evidence/FE-03-01-TRANSACTION-PIN/2026-12-14-1c4d9530/run-02.md` để lấy SHA commit sau khi lưu. GitHub Actions chưa chạy cho bản sửa. Chưa nghiệm thu FE-TEST-03 hay xác minh runtime Cloud.

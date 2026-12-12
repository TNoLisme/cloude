# Phiếu FE-04-01-COMPLETED-HISTORY / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-04-01 / COMPLETED-HISTORY |
| FE/BE SHA | f9e549f7d5a82c0afb23f8a18129bc32873c7333; working tree dirty có sẵn auth code/tests, DECISIONS, docs/tracker/evidence; giữ nguyên phần ngoài phạm vi |
| Contract | OpenAPI v1 1.9.0; listTransactions hỗ trợ status=COMPLETED; preview v2 giữ schema riêng |
| Mức chứng minh | Đọc source; checks sẽ bổ sung sau chạy; chưa browser/API hosted |
| Nguồn đã đọc | FE README/tracker FE-04-01, roadmap/lifecycle/template; FE-04, CUST-HISTORY, API/testing standards/local guide; common SRS FR-023/027–029, 07 §8.4, security/Modules contract đã đọc trong lượt điều tra; YAML listTransactions; HistoryView và dashboard/preview tests |
| Phạm vi được phép | Chat người dùng12/12/2026: “tôi muốn sửa fe là trong lịch sử giao dịch chỉ hiển thị các giao dịch đã hoàn thành không hiển thị các giao dịch thất bại hay đang được thực hiện chỉ hiển thị giao dịch thành công” |

## 2. Kiểm tra sẵn sàng

Đã có status filter trong API. Áp dụng yêu cầu mới cho danh sách customer HistoryView (v1 và preview dùng chung). Lọc server trước phân trang, cố định COMPLETED kể cả URL cũ FAILED/PENDING. Giữ API/schema/detail theo reference và staff lookup hiện có; không ghi BA/BE/Security đã phê duyệt thay đổi common. Chỉ đạo mới thay phạm vi danh sách customer trước đây; giữ trạng thái trong kết quả/detail.

## 3. Thay đổi và kịch bản

Đang thực hiện HistoryView, kiểm tra default/URL cũ/filter/page và cập nhật feature/design/tracker/DECISIONS. Không thay BE, dữ liệu hay workflow tiền.

## 4. Đối chiếu hoàn thành

Chưa chạy checks. Mục tiêu: mọi request danh sách customer có status=COMPLETED; không có control chọn FAILED/PENDING; filter/page giữ trạng thái cố định, phân trang theo response server; detail thành công mở được. Mock chỉ chứng minh UI/client, không chứng minh hosted.

## 5. Tài liệu và review

Chưa duyệt UI kết quả hoặc API/browser mới; không đóng task cha, không commit/push/merge/deploy.

## 6. Kết quả lần chạy

Đang thực hiện; sẽ bổ sung kết quả thật.

## Kiểm tra đã chạy — 12/12/2026 Asia/Bangkok

- `pnpm lint`: exit0.
- `pnpm api:check`: exit0, generated v1/v2 khớp YAML.
- `pnpm format:check`: exit0.
- `pnpm build`: exit0, gồm tsc -b + vite build. Rollup có cảnh báo annotation Zod và chunk >500kB, không chặn build.
- `pnpm test -- src/features/accounts/v1/V1CustomerDashboard.test.tsx src/mocks/CustomerPreview.test.tsx src/features/history/v1/history-read-api.test.ts`: exit1, 19pass/6fail. 6fail gồm 4 timeout20s (2 CustomerPreview, 2 M5) và 2 lỗi không tìm thấy “Chuyển tiền thành công” ở M5; không coi lượt chung đạt. Các ca mới COMPLETED/URL cũ đạt, history adapter3/3 đạt.
- `pnpm exec vitest run src/mocks/CustomerPreview.test.tsx --maxWorkers=1 --testTimeout=60000`: exit0, 12/12 đạt (45.10s tests, 74.66s total), gồm list/detail/masking, default/FAILED/PENDING URL, lọc account/direction/money/time, empty/error. Chỉ tăng budget qua CLI khi kiểm tra lại, không đổi timeout repo.
- Đang chạy lại v1 sau bổ sung assertions phân trang/reset filter; ghi kết quả phía dưới.
- `git diff --check`: exit0; chỉ có cảnh báo Git chuẩn hóa LF/CRLF.
- Lệnh ghi docs qua python không chạy được do WindowsApps python launcher/logon session (exit1), đã dùng Add-Content PowerShell thành công; không ảnh hưởng ứng dụng.

Thay đổi thực tế: HistoryView cố định COMPLETED cho API/query key/URL điều hướng; bỏ control trạng thái preview; thêm ca regression trong V1CustomerDashboard và CustomerPreview; cập nhật DECISIONS/feature/CUST-HISTORY/tracker. Không sửa adapter/API schema/BE/staff, không thêm handler hay thay fixture nghiệp vụ. Preview/MSW dùng handler hiện có với onUnhandledRequest:error; v1 component dùng fetch double, không gọi hosted. Chưa chạy browser, API thật hoặc full suite; không ghi nghiệm thu FE-TEST-03.

## Kết quả cuối — 12/12/2026 Asia/Bangkok

- `pnpm exec vitest run src/features/accounts/v1/V1CustomerDashboard.test.tsx --maxWorkers=1 --testTimeout=60000 -t 'completed M3'`: exit0, 3pass/7skip; xác minh URL mặc định/FAILED/PENDING, status request cố định, Trang sau và Lọc về trang đầu, điều hướng sang limits.
- `pnpm exec vitest run src/features/accounts/v1/V1CustomerDashboard.test.tsx --maxWorkers=1 --testTimeout=60000`: exit0, 10/10 đạt, 103.99s tests/124.82s tổng; M5 validation và hai receipt cũng đạt. Một ca profile mất22.416s vượt budget20s mặc định, giữ giới hạn timing, không ghi default/full gate xanh.
- `pnpm typecheck` sau sửa tests phân trang: exit0.
- `pnpm exec eslint src/features/accounts/v1/V1CustomerDashboard.test.tsx --max-warnings=0`: exit0; Prettier --write trên file cuối đạt.
- Tổng ba file liên quan đạt khi chạy tách: history adapter3/3, CustomerPreview12/12 và dashboard10/10. Lượt chạy chung ban đầu có6fail như đã ghi; chưa chạy full suite. Không thay timeout cấu hình repo.
- `git diff --check` cuối exit0; SHA nền vẫn f9e549f7, tree dirty; không commit/push/merge/deploy. Những thay đổi auth/release có sẵn vẫn giữ nguyên.

Trạng thái: đã triển khai và đạt kiểm tra source/component cho danh sách chỉ COMPLETED; chờ review UI/browser/API hosted mới. Không thay dữ liệu hoặc trạng thái transaction, không đóng task cha/FET-08 hay nghiệm thu toàn bộ.

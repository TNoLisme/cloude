# Phiếu chạy task FE-07-01-AUDIT-SEARCH / run-02

## 1. Định danh và đầu vào

03/12/2026 Asia/Bangkok, Codex. Chat người dùng: “giúp tôi mở UI task này”. Nền c1092cc, working tree dirty như run-01, chưa commit. Phạm vi: mở UI hiện có; không sửa source/contract hoặc chạy giao dịch. Đã đọc local guide, main.tsx, AuthApiApp và cấu hình Vite.

## 2. Kiểm tra sẵn sàng

BE QA tại 127.0.0.1:18090 trả health 200. FE5178 trước khi chạy không có listener. Không cần quyết định nghiệp vụ mới; UI/API acceptance vẫn mở.

## 3. Thay đổi và kịch bản

Từ frontend đặt VITE_ENABLE_MOCKS=false, VITE_API_BASE_URL=/api/v1, API_PROXY_TARGET=http://127.0.0.1:18090 rồi chạy `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5178 --strictPort`. Vite ready. Mở trình duyệt mặc định bằng `Start-Process 'http://127.0.0.1:5178/staff/audit'`, exit0. Giữ dev server để người dùng xem UI.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Actual | Kết quả |
|---|---|---|
| GET /staff/audit | HTTP200 | Pass HTTP |
| GET /src/features/audit/v1/AuditSearch.tsx | HTTP200, dev source mới | Pass HTTP |
| GET /api/v1/auth/session không cookie | HTTP401 | Cần đăng nhập staff trong browser |
| Điều khiển/quan sát browser | CUA getState và sky.list_apps timeout | Chưa xác minh màn hình; không có screenshot |

## 5. Tài liệu và review

Không sửa source hoặc baseline nghiệp vụ. Chưa review UI/PR hoặc xác nhận merge. Local guide vẫn mô tả route staff v1; URL chỉ được xác nhận đang phục vụ trong lượt này, không đảm bảo tồn tại sau khi tiến trình dừng.

## 6. Kết quả lần chạy

Dev server đã chạy và lệnh mở browser thành công. Người dùng cần đăng nhập tài khoản QA Auditor nếu browser chưa có phiên staff. Không dùng HTTP200 để ghi browser critical flow Pass hoặc nghiệm thu task cha. Không commit/push/merge.

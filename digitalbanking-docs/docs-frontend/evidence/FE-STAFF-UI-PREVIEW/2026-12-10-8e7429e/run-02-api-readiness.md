# Phiếu chạy FE-STAFF-UI-PREVIEW / run-02-api-readiness

## 1. Định danh và đầu vào

- Ngày: 10/12/2026 Asia/Bangkok, Codex.
- Task: hướng dẫn FE–BE local cho nhân viên; không thay code.
- SHA nền: 8e7429ebcb6baff0809710440c1277e829dce054; working tree dirty giữ nguyên từ lượt trước.
- Contract: OpenAPI v1 1.9.0; mức chứng minh: đọc cấu hình và health HTTP, không kiểm đăng nhập/browser flow.
- Nguồn: backend README, deployment/qa-backend-local.md, compose.qa.yaml, FE vite.config.ts/.env.example, local-development và local-sync run-02-pnpm. Nguồn quy trình/feature/design đã đọc ở run-01.
- Quyết định chat người dùng: “tôi muốn test fe be chứ không phải mocl”. Phạm vi: hướng dẫn API thật thay preview.

## 2. Kiểm tra sẵn sàng

- `docker ps --format 'table {{.Names}}\t{{.Ports}}\t{{.Status}}'`: sandbox ban đầu từ chối truy cập Docker; read-only escalation thành công.
- Container `cloude-manual-20261210-040816-backend-1`: healthy, cổng18080; SMS cùng project cổng18081; PostgreSQL15432 healthy.
- `Invoke-WebRequest http://127.0.0.1:18080/actuator/health`: HTTP200, UP. Cổng18083 không truy cập được.
- .env backend có APP_QA_PASSWORD/QA_SMS_TOKEN (không đọc giá trị ra output); PORT trong .env là18088/18089, khác container manual. Vì vậy không dùng .env để đoán cổng/credential runtime.
- Helper Advisory DPAPI không áp dụng: file credential không tồn tại và helper OTP trỏ18084.

## 3. Thay đổi và kịch bản

Không sửa source/config hoặc khởi động lại BE. Hướng dẫn FE `dev:api --host localhost --port 5173`, process env API_PROXY_TARGET=http://127.0.0.1:18080, VITE_ENABLE_MOCKS=false và VITE_API_BASE_URL=/api/v1. Mở /login, không gắn query preview. Dùng qa-admin theo seed QA; hướng dẫn người dùng lấy password/token vào biến/clipboard từ đúng container runtime, không in secret vào chat/log.

## 4. Đối chiếu hoàn thành

| Hạng mục | Expected | Actual | Kết quả |
|---|---|---|---|
| Xác định runtime | Cổng BE/SMS hiện hành | 18080/18081, backend healthy | Pass |
| Chế độ FE | Proxy API, mock tắt | Xác định script/config và lệnh cần chạy | Đọc source |
| Login/OTP/staff flows | API/browser thật | Không chạy trong lượt hướng dẫn | Chưa chạy |

## 5. Tài liệu và review

Không đổi feature/design/standards/tracker status vì chỉ kiểm runtime và hướng dẫn vận hành. Người dùng chưa duyệt UI/integration; không commit/push/merge.

## 6. Kết quả

Đủ căn cứ hướng dẫn FE nối BE local đang chạy. Không coi health UP là nghiệm thu chức năng hoặc xác minh image khớp toàn bộ source hiện tại.

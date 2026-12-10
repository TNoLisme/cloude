# Phiếu FE-REL-V1-LOCAL-SYNC / run-02-pnpm

## 1. Định danh và đầu vào

10/12/2026, Asia/Bangkok / Codex. Source 8e7429ebcb6baff0809710440c1277e829dce054. Người dùng báo PowerShell không nhận diện pnpm khi cài dependency và chạy FE. Phạm vi là sửa toolchain local; không thay chức năng FE/BE/API. Đã đối chiếu packageManager pnpm@10.34.9, Node>=22.14<23, FE README/tracker/local guide và phiếu đồng bộ run-01.

## 2. Sẵn sàng

Node.js22.14.0/npm đã có tại C:/Program Files/nodejs. User PATH đã chứa thư mục npm global, nhưng chưa có pnpm.cmd tại đó; pnpm của môi trường Codex nằm trong runtime riêng. Không cần thay ExecutionPolicy hoặc PATH lưu lâu dài.

## 3. Thực hiện

Cài pnpm@10.34.9 bằng npm CLI của Node22 vào npm prefix của người dùng (AppData/Roaming/npm), sau đó chạy pnpm.cmd install --frozen-lockfile trong digitalbanking-frontend.

## 4. Kết quả

| Check | Expected | Actual | Kết quả |
|---|---|---|---|
| pnpm global | Đúng phiên bản dự án | 10.34.9 | PASS |
| PowerShell Windows thông thường | Tìm và chạy được pnpm.cmd bằng Machine+User PATH, không dựa vào runtime Codex | Resolve AppData/Roaming/npm/pnpm.cmd; version10.34.9; Node22.14.0 | PASS |
| Dependency | Frozen lockfile không đổi | Already up to date; exit0 | PASS |
| Manifest/lockfile source | Không đổi | git diff package.json/pnpm-lock.yaml rỗng | PASS |
| Runtime FE/BE | Không suy ra ready từ install | Chưa khởi động trong lượt sửa pnpm | NOT RUN |

## 5. Tài liệu/review

Cập nhật tracker và local guide bằng ghi chú vận hành. Không đổi feature/design/API hoặc đóng task cha/UAT/main.

## 6. Cách tiếp tục

Mở PowerShell mới, dùng pnpm.cmd dev:api --host localhost trong digitalbanking-frontend cùng API_PROXY_TARGET=http://127.0.0.1:18080, VITE_API_BASE_URL=/api/v1, VITE_ENABLE_MOCKS=false, VITE_ADVISORY_SCENARIOS=true. URL proxy phải là http://, không có dấu gạch chéo ngược sau http.

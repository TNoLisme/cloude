# Phiếu chạy FE-REL-V1-M4 / run-03

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 28/11/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-REL-V1-M4, kiểm duyệt trình duyệt các lát GET staff |
| FE SHA / working tree | Nền `b3688886c3bf77d1b5da81d07cbaec5a122edd9d`; dirty từ run-01/02, chưa commit |
| BE SHA / môi trường | BE dev2@`740ab5f` đã ghép và sửa `SessionRoleProjection` chưa commit; QA Docker project `banking-qa-m4-browser`, API localhost:18086, Vite localhost:5174 |
| Contract | OpenAPI v1.1.0, hash đã ghi trong run-02; common 07 và Security §5.1 |
| Mức chứng minh | Chuẩn bị môi trường; browser chưa chạy được trong run này |
| Nguồn đã đọc | AGENTS.md; FE README; tracker M4/GAP-07; roadmap 04; lifecycle/template; plan 09; guide local; BE QA local; run-01/02; standards FET-10/11/13. Feature/design, common 07/Security/OpenAPI đã đối chiếu trong run-01/02; không thay scope hoặc contract. |
| Phạm vi được phép | Người dùng yêu cầu 28/11/2026: “bạn có thể thực hiện phần kiểm duyệt trên trình duyệt giúp mình được không”; quyền dùng credential QA tổng hợp ở localhost đã chốt trong chat trước và ghi run-02. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ và ảnh hưởng | Quyết định / nguồn | Có được tiếp tục? |
|---|---|---|---|
| GAP-07 lát GET | Common 07, handoff 12/13 và run-02 | Giữ role/menu chỉ điều hướng, BE quyết định GET; không mở mutation | Có |
| Công cụ browser | `cua.getState()` báo “Local browser access is unavailable for this chat”; cửa sổ Chrome native báo AX unavailable, sau đó phát hiện user input và `get_window_state` timeout | Quan sát tool trong run-03; không phải lỗi FE/BE | Chưa thể kiểm browser an toàn trong run này |

## 3. Thay đổi và kịch bản

Không sửa FE/BE. Dựng QA synthetic bằng compose và Vite API mode để thử AUDITOR direct URL/cache, fraud filter và approval detail với dữ liệu. Không gửi credential vì chưa tới màn login. Không tạo screenshot hoặc ghi kết quả browser giả.

## 4. Đối chiếu hoàn thành

| Đầu ra / FET | Expected | Actual | Trạng thái | Evidence |
|---|---|---|---|---|
| FET-10/11/13 browser còn thiếu từ run-02 | AUDITOR role/direct URL/cache, fraud filter, approval detail có dữ liệu | Chưa thao tác được UI ứng dụng; không có quan sát sản phẩm mới | Chưa chạy | `cua.getState`, `cua.getApp`, `getScreenshot`, `pressKey` và `getAXStateAndScreenshot` trong run này |
| QA readiness | BE và FE local đáp ứng | `docker compose ... up -d --no-build --wait` exit 0 sau khi được cấp quyền; backend/PostgreSQL/SMS healthy. Vite API mode ready; `Invoke-WebRequest /login` HTTP 200 từ host. | Pass chuẩn bị | Lệnh thực tế trong run này; không thay browser gate |

## 5. Tài liệu và review

| Hạng mục | Kết quả |
|---|---|
| Feature / design / guide | Không thay code hoặc UI, không cần đổi đặc tả |
| Tracker / GAP | M4 giữ “Đang kiểm chứng”; bổ sung link run-03, không đóng GAP |
| Review UI/integration | Chưa có review browser mới; run-02 là evidence gần nhất |
| Readiness / xác nhận merge | Chưa đủ browser gate; chưa commit/push/merge M4 |

## 6. Kết quả lần chạy

Browser QA không thực hiện được trong chat này vì tab access không khả dụng; cửa sổ Chrome native đang có user input nên công cụ ngừng điều khiển, lần đọc trạng thái tiếp theo timeout. Không chuyển sang công cụ UI khác để vượt kiểm soát. FET-10/11/13 và approval detail FE vẫn mở như run-02. QA disposable được dọn sau lần thử; không ghi pass browser từ HTTP 200.

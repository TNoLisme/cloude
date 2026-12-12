# Phiếu chạy task DOC-ROOT-README / run-04

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-10, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `management/03-work-tracker.md` |
| FE SHA / working tree | Tiếp tục thư mục làm việc của run-03; không kiểm tra Git/SHA. Lượt này sửa README, tracker và evidence. |
| BE SHA / môi trường | Không sửa mã BE; không gọi AWS/API. Hạ tầng AWS theo xác nhận trực tiếp của người dùng trong chat hiện tại. |
| Contract | OpenAPI v1 1.5.0; không sửa |
| Mức chứng minh | Đọc source/workflow/evidence; thông tin runtime AWS do người dùng xác nhận |
| Nguồn đã đọc | Root `README.md`; `.github/workflows/cd.yml`; FE README, tracker, lifecycle, template, roadmap, architecture standard; OpenAPI v1; cloud deployment docs/runbook và smoke evidence FE-REL-03 ngày 08/12/2026; backend code/config đã được tham chiếu trong run-03 |
| Phạm vi được phép | Yêu cầu chat 10/12/2026: “CHỈ mô tả những gì đang thực sự tồn tại trong mã nguồn hiện tại và hạ tầng đang chạy thực tế trên AWS”; xóa Cloudflare DNS/Nginx/Let's Encrypt; mô tả frontend S3→CloudFront, backend ECR→EC2 (`banking-backend`, port 8080), RDS PostgreSQL 16 private, và OTP qua `APP_NOTIFICATION_SMS_ENDPOINT` tới `sns-bridge` cùng EC2; rút gọn §§1–4; giữ nguyên các phần được chỉ định, không lộ secret/IP. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Mâu thuẫn hiện trạng Cloud giữa tài liệu cũ và xác nhận hiện tại | Workflow CD triển khai FE lên S3/CloudFront và đẩy BE lên ECR; bước SSH EC2 có điều kiện. Cloud docs cũ đánh dấu topology khác là Proposed; smoke 08/12 chỉ ghi manual SSM deploy/health và bridge hoạt động. Không dùng các tài liệu đó để phủ nhận xác nhận runtime mới của người dùng. | Người dùng xác nhận topology thực tế trong chat 10/12/2026, đồng thời yêu cầu loại bỏ hoàn toàn các phần không triển khai. | Có; cập nhật README theo xác nhận hiện hành, không ghi địa chỉ/resource identifier hay bí mật. |
| Các đoạn miễn trừ lặp lại §§1–4 | README có cảnh báo về runtime/contract/mock và release readiness; yêu cầu hiện tại là chỉ giữ mô tả kỹ thuật trực tiếp, đồng thời bảo toàn bảng API, sơ đồ và bảo mật. | Người dùng yêu cầu làm gọn giọng văn trong chat 10/12/2026. | Có; bỏ các câu rào đón, giữ thông tin chức năng/cấu hình. |

## 3. Thay đổi và kịch bản

- Viết lại §2.2 và sơ đồ Mermaid theo topology AWS người dùng xác nhận: GitHub Actions CD → S3/CloudFront cho SPA; GitHub Actions CD → ECR → EC2/container `banking-backend:8080`; container kết nối private RDS PostgreSQL 16; adapter HTTP `APP_NOTIFICATION_SMS_ENDPOINT` → `sns-bridge` cùng EC2.
- Xóa tham chiếu Cloudflare DNS, Nginx và Let's Encrypt khỏi README; giữ sơ đồ local nguyên trạng.
- Rút gọn các đoạn rào đón trong §§1–4; giữ Tech Stack, advisory sequence/table, local diagram, ER/API, và security controls; xóa câu schema trùng ở §2.3.
- Cập nhật task row và kiểm tra link tương đối/Mermaid sau sửa.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| §2.2/sơ đồ AWS | Chỉ thành phần người dùng xác nhận; không nêu thành phần cấm hoặc secrets/IP | README ghi frontend S3/CloudFront, backend ECR/EC2, private RDS và HTTP notification bridge; không có từ khóa bị loại hoặc giá trị nhạy cảm | Pass — đối chiếu nội dung | Kiểm tra tĩnh README, 10/12/2026 |
| Giọng văn §§1–4 và phần phải giữ | Bảo toàn các phần yêu cầu giữ; bỏ disclaimer lặp và câu schema trùng | Tech Stack, advisory sequence/table, local diagram, ER/API và security controls được giữ; xóa câu schema lặp ở §2.3 | Pass — đối chiếu nội dung | Kiểm tra tĩnh README, 10/12/2026 |
| Relative links và bốn khối Mermaid | Relative links resolve; mọi Mermaid block parse | 27 relative links, 0 đích thiếu; 4 blocks (`sequenceDiagram`, hai `flowchart LR`, `erDiagram`) parse thành công bằng Mermaid 11 | Pass | JS link validator; Mermaid `parse()` trong Node với jsdom, 10/12/2026 |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Không thay đổi FE/API; cập nhật README tổng quan theo workflow/CD và yêu cầu hiện hành. |
| Tracker / GAP | Cập nhật dòng `DOC-ROOT-README`, giữ trạng thái `Chờ review`. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Chưa có; chỉ thay đổi tài liệu. |
| Readiness / xác nhận merge | Không yêu cầu commit/merge trong task này. |

## 6. Kết quả lần chạy

README đã được cập nhật theo topology AWS người dùng xác nhận và rút gọn §§1–4. Kiểm tra sau chỉnh sửa: 27/27 liên kết tương đối resolve; cả bốn khối Mermaid parse thành công với Mermaid 11; không còn Cloudflare DNS, Nginx hoặc Let's Encrypt trong README. Workflow/evidence tĩnh dùng để đối chiếu cấu hình repo; topology AWS runtime là xác nhận trực tiếp của người dùng ngày 10/12/2026. Không ghi credential, token, IP công khai hoặc định danh resource vào README.

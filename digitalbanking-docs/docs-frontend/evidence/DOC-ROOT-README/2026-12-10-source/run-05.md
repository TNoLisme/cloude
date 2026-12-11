# Phiếu chạy task DOC-ROOT-README / run-05

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-11, Asia/Bangkok; Codex |
| Task cha / con | DOC-ROOT-README — `management/03-work-tracker.md` |
| FE SHA / working tree | Không kiểm tra Git/SHA; README và tài liệu evidence/tracker được cập nhật trong working tree. |
| BE SHA / môi trường | Không sửa/chạy backend; không gọi AWS/API. |
| Contract | OpenAPI v1 1.5.0; không sửa. |
| Mức chứng minh | Đọc source/configuration; kiểm tra cấu trúc tài liệu. |
| Nguồn đã đọc | `digitalbanking-backend/gradle/libs.versions.toml`, `digitalbanking-backend/build.gradle.kts`, `digitalbanking-backend/compose.yaml`, `digitalbanking-backend/Dockerfile`, `digitalbanking-frontend/package.json`, `digitalbanking-frontend/.node-version`, `.github/workflows/ci.yml`, `.github/workflows/cd.yml`; FE README, tracker, lifecycle/template, roadmap, standards/design; docs-common stack/architecture/security; OpenAPI v1. |
| Phạm vi được phép | Yêu cầu người dùng ngày 2026-12-11: ghi đè `README.md` theo bố cục 7 mục; lượt này chỉ có tiêu đề, mô tả 2 dòng, 6 badges, mục lục 7 mục và nội dung mục 1; bảng công nghệ lấy theo cấu hình source. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Phiên bản stack và phạm vi nội dung | Yêu cầu chỉ mô tả cấu hình/code hiện có, chưa viết mục 2–7; các manifest/workflow trực tiếp cung cấp phiên bản và hành vi CI/CD. | Người dùng chốt rõ phạm vi trong chat ngày 2026-12-11. | Có; chỉ ghi đúng các nguồn đã đọc và không điền nội dung mục 2–7. |

## 3. Thay đổi và kịch bản

- Ghi đè `README.md` bằng tiêu đề `# Digital Banking — Cloud-Native MVP`, mô tả ngắn, badges Java/Spring Boot/React/PostgreSQL/AWS/GitHub Actions, mục lục 7 mục và duy nhất nội dung mục 1.
- Bảng stack ghi Java 21, Spring Boot 4.1.3, PostgreSQL 16 từ Compose, API OpenAPI 3.1/springdoc 3.1.1, các dependency/runtime frontend đúng theo `package.json` và `.node-version`, CI/CD theo workflows.
- Không thêm nội dung các mục 2–7; không sửa code, OpenAPI hay cấu hình triển khai.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| Bố cục README | Tiêu đề, mô tả ngắn, 6 badges, TOC 7 mục, chỉ có mục 1 | Đạt: đúng 2 H2 (`Mục lục`, mục 1), 6 badges, 7 liên kết TOC có slug khớp tiêu đề; không có mục 2–7. Validator ban đầu bỏ số thứ tự khỏi slug; đã sửa validator và chạy lại đạt. | Pass | Node.js inline static validator kiểm title/badges/TOC/headings/phạm vi, 2026-12-11. |
| Tech Stack | Phiên bản đối chiếu trực tiếp với manifest, Compose, Dockerfile và workflows | Đã đọc các nguồn nêu tại §1; PostgreSQL 16 xác nhận từ `postgres:16-alpine`. | Pass — đọc source | Kiểm tra tĩnh các file cấu hình, 2026-12-11. |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Không đổi hành vi FE/API/UI; cập nhật README tổng quan theo yêu cầu hiện tại. |
| Tracker / GAP | Liên kết phiếu này trong dòng `DOC-ROOT-README`; trạng thái vẫn Chờ review. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Chưa có; chỉ cập nhật tài liệu. |
| Readiness / xác nhận merge | Không yêu cầu commit/merge. |

## 6. Kết quả lần chạy

README được ghi đúng phạm vi mục 1 và mục lục 7 mục. Node.js inline static validator đạt: title, 6 badges, 7 anchor khớp, chỉ mục 1 và các phiên bản stack được yêu cầu. Lượt validator đầu có lỗi trong công thức dựng slug do bỏ số thứ tự; lần chạy đã sửa công thức đạt. Mức chứng minh là đọc source/configuration và kiểm tra cấu trúc tài liệu; không chạy build/tests vì chỉ đổi README. Task DOC-ROOT-README giữ trạng thái Chờ review.

# Phiếu chạy task FE-REL-03 / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 2026-12-08 / Codex |
| Task cha / con | FE-REL-03 — cloud smoke; không đóng task |
| FE SHA / working tree | Baseline `b6f220f2`; trước lần chạy có sẵn thay đổi ở `management/03-work-tracker.md` và untracked `FE-FND-01/2026-12-07-b6f220f/`; không sửa/xóa các phần đó ngoài cập nhật tracker liên quan |
| BE SHA / môi trường | Image tag `sha-016a0a7` (source SHA chưa xác minh); demo EC2 `i-0e9c67fd8effbd988`, `us-east-1` |
| Contract | Local `digital-banking-v1.yaml` không có path advisory; `/v3/api-docs` trên instance trả 404 |
| Mức chứng minh | API/deployment smoke thật qua SSM Run Command |
| Nguồn đã đọc | Tracker FE-REL-03; FE-RUN; `docs-backend/deployment/README.md` §§3–4; `common-readiness.md` §§1,4; `configuration.md` §§1–3; OpenAPI v1 |
| Phạm vi được phép | Người dùng yêu cầu cập nhật duy nhất `banking-backend`, không làm ảnh hưởng `sns-bridge`/`/tmp/otp-to-ntfy.py`. Người dùng xác nhận trong chat 2026-12-08 cho phép ngoại lệ dùng image `latest` dù runbook ghi Cloud NO-GO và cấm tag mutable; giữ AWS principal hiện tại để gọi SSM. Không có path advisory bổ sung được chốt. DEC-OPS-001 ghi ngoại lệ có phạm vi cho lần chạy này. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| Cloud release gate | `common-readiness.md` §1 giữ NO-GO cho tới khi hoàn tất tích hợp, Flyway V1–V10, hạ tầng/secret, immutable artifact và backup/restore evidence. `configuration.md` §1.3 cấm `latest`/mutable artifact. | Người dùng chọn ngoại lệ triển khai `latest` trong chat ngày 2026-12-08; chỉ áp dụng cho lần này, không thay đổi trạng thái release gate. | Có, trong phạm vi restart một container; không được tuyên bố release/go-live đạt. |
| Repository ECR | Repository `banking-backend` không tồn tại; `describe-repositories` chỉ trả `digitalbanking-backend`. | Người dùng yêu cầu image backend ECR; dùng repository có thật trong cùng account/region và xác nhận latest digest trước pull. | Có. |
| Path advisory | Local OpenAPI không có advisory path; `/v3/api-docs` trả 404. Image JAR có class `AdvisoryAssessmentController` chứa mapping literal `/api/v1/admin/advisory-assessments`. Unauthenticated request nhận 401 Problem JSON; log `route=UNMATCHED` và không có session nên handler response có auth chưa được xác minh. | Người dùng không cung cấp path khác trong form ngày 2026-12-08; path lấy từ class trong image mới. | Có thể chạy unauthenticated smoke; authenticated behavior/contract còn mở. |

## 3. Thay đổi và kịch bản

Không sửa application code. Instance đang chạy Docker container trực tiếp, không có Compose labels: `/app`, user `banking`, entrypoint `java -jar /app/app.jar`, network `banking-net`, port `8080:8080`, restart policy `unless-stopped`, không có mount. Environment values được giữ nguyên nhưng không ghi vào evidence.

- ECR login trên EC2 dùng instance profile `digitalbanking-demo-ec2`; login thành công.
- Pull image `376129867108.dkr.ecr.us-east-1.amazonaws.com/digitalbanking-backend@sha256:31c1f527e760bf13aa2b9bb2b8667b65d0ab8a6f9abe74931d7d1fd335f2a00e` (tag `latest`, pushed 2026-12-08 20:23:49 +07; ECR tag `sha-016a0a7`).
- Recreate duy nhất `banking-backend`, giữ network/port/env/runtime settings. Container trước giữ dừng, tách network để rollback: `banking-backend-prev-20261208T141005Z`.
- SSM command IDs: inspect `96ac11b9-e2bd-4258-8804-4ebae3cf5695`; deploy `c27646d9-ef8a-45a7-b214-09d610e58981`; verification `b91602f6-7159-4cef-b628-28df6b00fae7`.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| ECR authentication and pull | Login bằng role EC2; tải image mới nhất | `Login Succeeded`; digest trên được pull thành công | Pass | SSM `c27646d9-ef8a-45a7-b214-09d610e58981`; app log timestamp 2026-12-08T14:10Z |
| Restart duy nhất backend | `banking-backend` hoạt động bằng image mới | Container mới `a75531c1...`; image ref là digest trên; port `8080`; old container dừng và detached | Pass | `docker ps`/`inspect` qua SSM verification |
| Không ảnh hưởng `sns-bridge` và OTP worker | Bridge và `/tmp/otp-to-ntfy.py` vẫn chạy | `sns-bridge` `Up 5 days`; script file tồn tại; PID 206126 (`python3`) còn chạy | Pass | SSM verification |
| Spring/Flyway startup | Health UP, không có lỗi startup/migration | `/actuator/health` trả 200 `{"status":"UP","groups":["liveness","readiness"]}`. Tail 100 có Flyway `DbValidate`/`DbMigrate` ở INFO, không thấy ERROR/FATAL; Spring security phát WARN `UserDetailsServiceAutoConfiguration`. JSON log encoder không hiển thị message cụ thể hoặc migration version. | Pass có giới hạn | `docker logs --tail 100 banking-backend`; verification command nêu trên |
| Advisory endpoint | 200/401/403 JSON và path đúng | Image JAR chứa `banking/fraud/adapter/in/AdvisoryAssessmentController.class` với literal `/api/v1/admin/advisory-assessments`; GET path này trả 401 `application/problem+json`, `AUTH_SESSION_EXPIRED`. `route=UNMATCHED` trong request log và thiếu session khiến handler/runtime authorization chưa được kiểm chứng. `/v3/api-docs` 404, local OpenAPI không khai báo path. | Pass — status/path literal; auth/handler behavior chưa verify | `curl -i http://localhost:8080/api/v1/admin/advisory-assessments`; log correlation `30149e65-5fec-43b0-a8f1-5d92cc2e04e2`; scan class files trong `/app/app.jar` |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Image có class mapping advisory; local OpenAPI không có contract tương ứng. Không tự bổ sung/suy đoán schema hoặc permission. Runbook release gate không đổi do ngoại lệ một lần. |
| Tracker / GAP | FE-REL-03 được cập nhật trạng thái đang kiểm chứng; cloud release gate vẫn NO-GO. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Chưa có. |
| Readiness / xác nhận merge | Chưa có; deployment không phải sign-off, không đóng task cha hoặc GAP. |

## 6. Kết quả lần chạy

Backend image đã được cập nhật và health probe đạt. Recheck lúc 2026-12-08T14:15:02Z xác nhận `banking-backend` `Up 4 minutes`, port `8080`, health `200 {"status":"UP"}`; `sns-bridge` vẫn `Up 5 days`, `/tmp/otp-to-ntfy.py` tồn tại và PID `206126` (`python3`) còn chạy. Không có ERROR/FATAL trong tail logs; Flyway validate/migrate chỉ có log INFO. Image JAR có `AdvisoryAssessmentController.class` chứa literal path `/api/v1/admin/advisory-assessments`; unauthenticated GET trả 401 Problem JSON như mong đợi, nhưng request log `route=UNMATCHED` và không có authenticated session nên controller-level behavior chưa kiểm chứng. Cloud release/readiness gate còn mở; old container `banking-backend-prev-20261208T141005Z` được giữ stopped/detached để rollback có kiểm soát.

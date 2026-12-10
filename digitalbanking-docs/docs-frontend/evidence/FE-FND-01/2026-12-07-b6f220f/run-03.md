# Phiếu chạy task FE-FND-01-TOOLING / run-03

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 07/12/2026, Asia/Bangkok; Codex |
| Task cha / con | FE-FND-01 / FE-FND-01-TOOLING; [tracker](../../../management/03-work-tracker.md) |
| FE SHA / working tree | `b6f220f2143a3c71d77ad8ed4799d453b389eadd` (`audit-E2E`); clean trước khi chạy theo `git status`. Workflow commit được cherry-pick/push riêng lên `main` là `a13155ee`. |
| BE SHA / môi trường | Backend image build từ `b6f220f`; GitHub Actions `ubuntu-latest`; target ECR/EC2 theo repo configuration. EC2 SSH deployment bị skip. |
| Contract | Không áp dụng cho workflow run; không kiểm tra API contract hoặc ứng dụng sau deploy. |
| Mức chứng minh | CI/CD GitHub Actions; deploy frontend S3/CloudFront và build/push backend image. Chưa có post-deploy API/browser smoke. |
| Nguồn đã đọc | FE README; tracker; roadmap; lifecycle/template; FE architecture/testing/design; common technical stack §5.7 và deployment infrastructure §7; OpenAPI README. |
| Phạm vi được phép | Theo yêu cầu người dùng ngày 07/12/2026: cherry-pick riêng `b6f220f` lên `main`, rồi dispatch `cd.yml` trên `audit-E2E` với frontend/backend bật. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP / câu hỏi | Căn cứ và ảnh hưởng | Quyết định người dùng, ngày và nguồn | Có được tiếp tục? |
|---|---|---|---|
| EC2 SSH deployment configuration | Workflow chỉ chạy bước deploy EC2 khi `EC2_SSH_PRIVATE_KEY` không rỗng; step SSH bị skip trong run. Không ảnh hưởng build/push image hoặc frontend deployment. | User yêu cầu dispatch CD; không có xác nhận cấu hình EC2 SSH secrets. | Có cho phần FE và build/push ECR; EC2 deploy chưa thực hiện. |

## 3. Thay đổi và kịch bản

- `git status --short --branch`: clean trên `audit-E2E` trước fetch/cherry-pick.
- `git fetch origin`; `git checkout main && git pull --ff-only origin main`; `git cherry-pick b6f220f`; `git push origin main`; quay lại `audit-E2E`.
- Cherry-pick tạo commit `a13155ee` (`ci.yml`, `cd.yml`, xóa `frontend.yml`); push `main` thành công.
- Sau 5 giây: `gh workflow run cd.yml --ref audit-E2E -f deploy_frontend=true -f deploy_backend=true`.
- Run: [GitHub Actions #47734648272](https://github.com/TNoLisme/cloude/actions/runs/47734648272), head SHA `b6f220f2143a3c71d77ad8ed4799d453b389eadd`.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected | Actual | Pass/Fail/Blocked/Chưa chạy | Evidence / command / timestamp |
|---|---|---|---|---|
| CD workflow dispatch | Workflow trên `audit-E2E` hoàn tất, cả frontend/backend được yêu cầu | Run conclusion `success`. `deploy-frontend` success: install, build, AWS credentials, S3 sync, CloudFront invalidation. `deploy-backend` success: ECR login, immutable tag, build and push image. `Deploy latest image to EC2 over SSH` skipped do điều kiện SSH key không thỏa. | Pass có giới hạn | `gh run watch 47734648272 --exit-status`; `gh run view 47734648272 --json conclusion,status,headSha,jobs,url`; bắt đầu 2026-12-07 09:17:58 +07, kết thúc 09:19:37 +07. |
| Post-deployment health/API/browser smoke | `/api/v1/health` UP và luồng nghiệp vụ smoke theo DEPLOY-08 §7 | Không chạy/không có bằng chứng trong run này. | Chưa chạy | Không thuộc kết quả workflow run. |

## 5. Tài liệu và review

| Hạng mục | Kết quả / liên kết |
|---|---|
| Feature / standards / design / local guide cần đồng bộ | Không đổi UI, feature, API hoặc design; ghi CI/CD evidence tại đây. |
| Tracker / GAP | Tracker FE-FND-01-TOOLING liên kết phiếu này; task cha/tích hợp Cloud smoke không được đóng bởi kết quả này. |
| Review UI của người dùng | Không áp dụng. |
| Review tích hợp / PR | Push workflow commit `a13155ee` lên `main` thành công; chưa có review/PR. |
| Readiness / xác nhận merge | Không áp dụng; chưa tuyên bố release acceptance. |

## 6. Kết quả lần chạy

CD run xanh ở mức job, với frontend đã sync/invalidate và backend image đã build/push ECR. EC2 runtime deploy không chạy vì cấu hình SSH private key trống/không được cấp trong job. Run ghi annotation cảnh báo action AWS credentials đang chạy Node.js 24 do Node.js 20 deprecated; không làm job fail. Chưa kiểm tra `/api/v1/health`, hành vi backend đang chạy, API thật hoặc browser; không dùng kết quả này để đóng FE-REL-03/Cloud smoke hoặc nghiệm thu sản phẩm. Tiếp theo: nếu cần EC2 deploy thì cấu hình riêng các SSH deployment secrets/variables mà workflow yêu cầu, rồi chạy lại; post-deploy health/browser smoke cần thực hiện riêng.

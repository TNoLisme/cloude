# PR #24 / audit-E2E — kết quả phát hành 10/12/2026

| Mốc | Kết quả |
|---|---|
| Candidate | f9e549f7d5a82c0afb23f8a18129bc32873c7333 |
| PR | https://github.com/TNoLisme/cloude/pull/24 |
| CI trước merge | #23, run48505046622, success; changes/frontend/backend đều success |
| FE CI | 452 passed,2 skipped; lint/typecheck/OpenAPI/format/build đạt |
| BE CI | gradlew clean check success15m49s; Docker build success |
| Merge | 1f117d62d9c927b6289716da34a8d186ef4e8c93, 15:48:47 Asia/Bangkok10/12 |
| CD | #4, run48508202821, workflow success |
| FE deploy | Sync S3 success; CloudFront invalidation request success, status InProgress khi tạo |
| BE artifact | ECR sha-1f117d6 và latest đã push; digest sha256:9964442fa19b1da7e9e4c394a3b8f8354fc89a68b46a1dcaeea495d5f8ed9c66 |
| EC2 deploy | SSH step skipped; workflow này chưa cập nhật container EC2 |
| CI sau merge | #24, run48508202834, success; changes/frontend/backend đều success |

## Phần cần người vận hành

Actions Secrets của repository chưa có EC2_HOST, EC2_USER, EC2_SSH_PRIVATE_KEY, EC2_SSH_KNOWN_HOSTS; Actions Variables chưa có EC2_DEPLOY_PATH. Kiểm qua metadata tên secret/variable, không lấy giá trị bí mật. Workflow hiện yêu cầu các cấu hình này để deploy qua SSH.

Người dùng đã chọn trong chat10/12/2026: **“Chốt FE và ECR; quản trị viên sẽ deploy EC2 riêng”**. Lượt này hoàn tất phạm vi FE/ECR; quản trị viên chịu phần EC2. Không gửi private key trong chat. Không tự tạo credential, cấp quyền mới, đổi workflow để bỏ kiểm SSH hoặc thực hiện DB migration thủ công.

CD success ở đây chứng minh frontend đã sync và backend image đã publish; không chứng minh EC2 đã deploy, health UP, migrationV40 đã chạy, CloudFront invalidation đã Completed hoặc browser/business E2E AWS đã nghiệm thu.

## Bằng chứng

- CI PR: https://github.com/TNoLisme/cloude/actions/runs/48505046622
- CD: https://github.com/TNoLisme/cloude/actions/runs/48508202821
- CI sau merge: https://github.com/TNoLisme/cloude/actions/runs/48508202834
- merge-receipt.json, pr-ci-summary.json, cd-receipt.json và run-01.md cùng thư mục.

Biên bản được ghi sau khi candidate đã merge; các cập nhật evidence local không làm thay đổi source đã kiểm/deploy.

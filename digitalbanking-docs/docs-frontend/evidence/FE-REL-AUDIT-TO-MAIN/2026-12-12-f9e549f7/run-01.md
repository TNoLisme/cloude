# Phiếu chạy FE-REL-AUDIT-TO-MAIN / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | FE-REL-AUDIT-TO-MAIN |
| Local SHA / working tree | f9e549f7d5a82c0afb23f8a18129bc32873c7333; dirty trước lượt này: chỉnh login 12/12, DECISIONS, tracker, evidence phát hành và untracked logs/bin/store. Giữ nguyên các thay đổi đó. |
| Remote source / target | audit-E2E@1f117d62d9c927b6289716da34a8d186ef4e8c93 → main@bea52f66cb9ccc65b5a665f3471046cef7959909 |
| Contract / môi trường | Source audit đã phát hành PR #24, OpenAPI v1 1.9.0; không sửa nghiệp vụ/API trong lượt này |
| Mức chứng minh | GitHub API metadata/source/CI; không suy ra UI/API/browser nghiệm thu |
| Nguồn đã đọc | FE README, tracker release/login, lifecycle, roadmap, template; DECISIONS; release PR #24; common/contracts/security và FE-01/design/standards từ lượt login; GitHub compare hai chiều, main CD workflow |
| Phạm vi được phép | Chat người dùng 12/12/2026: “đưa code nhánh audit e2e qua nhánh main”. Cho chuẩn bị PR và merge sau checks/review bắt buộc; không thay thế lịch sử main hoặc đưa dirty login local vào audit. |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Kết quả | Quyết định / nguồn | Tiếp tục |
|---|---|---|---|
| Phân kỳ | main có14 commit riêng, audit có53 commit riêng; merge base016a0a74 | GitHub compare trực tiếp; merge giữ lịch sử hai phía | Có |
| PR trùng | GET pulls open base=main/head=audit-E2E trả [] | GitHub API | Có |
| Protection | API branch protection403 thiếu quyền integration; rulesets trả[] | Không giả định không có protection; PR/GitHub enforce, không bypass | Có để tạo PR/đọc trạng thái |
| CD | main/.github/workflows/cd.yml chạy push main/audit-E2E, FE S3/CloudFront + ECR + SSH có điều kiện | Workflow hiện có; giữ bàn giao EC2 riêng từ10/12 | Theo dõi kết quả thực tế, không sửa config |

## 3. Thay đổi và kịch bản

Tạo PR audit-E2E→main, kiểm mergeability/conflict, CI và review; merge khi đủ gate. Source login sửa local12/12 chưa commit/push, không thuộc PR này. Không checkout/reset workspace dirty. Các quyết định và kết quả ghi tại đây cùng tracker/DECISIONS local.

## 4. Đối chiếu hoàn thành

Đang chuẩn bị PR; chưa merge, chưa có CI cho kết quả merge mới. CI PR #24 trước đây chỉ làm căn cứ lịch sử.

## 5. Tài liệu và review

Task release không sửa feature/design. Ghi quyết định chat và tracker. Chưa ghi UI cuối hoặc phê duyệt BE/BA/Security.

## 6. Kết quả lần chạy

Đang làm; receipt PR/checks/merge/CD bổ sung sau khi thao tác thành công.

## Chuẩn bị merge sau conflict

PR #25 draft audit-E2E→main có conflict tracker; chưa merge. Worktree riêng từ main, merge audit không thay source FE/BE. Hai block tracker: giữ FE-REL-01/02 đã có evidence của audit, FE-REL-03/EC2 có evidence của main, nối cả nhật ký README11/12 và release08–10/12. Không có conflict nghiệp vụ. Branch mới codex/audit-to-main-20261212 sẽ dùng PR thay thế và CI trước merge.

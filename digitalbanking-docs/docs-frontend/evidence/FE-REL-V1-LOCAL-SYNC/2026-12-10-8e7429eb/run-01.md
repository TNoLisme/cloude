# Phiếu FE-REL-V1-LOCAL-SYNC / 2026-12-10-8e7429eb

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026, Asia/Bangkok / Codex |
| Task cha / con | FE-REL-V1-M7 / FE-REL-V1-LOCAL-SYNC |
| Workspace / branch | C:/project/cloude / codex/fe-be-v1-integration |
| Commit trước | c1092cc9a42cec2896980ddcb3c55aacc10a8280 |
| Commit sau / upstream | 8e7429ebcb6baff0809710440c1277e829dce054 |
| FE / BE / contract | Source cùng commit8e7429eb; OpenAPI1.9.0, FlywayV1–V40 |
| Working tree | Trước:127 file tracked thay đổi và733 file untracked trong phạm vi snapshot; cache/tmp tách riêng. Sau pull:app/contract khớp HEAD, còn cache và nhật ký thao tác local. |
| Mức chứng minh | Git/source comparison; không chạy lại API/browser trong lượt đồng bộ này |
| Nguồn đã đọc | AGENTS; FE README; tracker/M7; roadmap/lifecycle/template; local guide và contract version. Không sửa hành vi nghiệp vụ. |

Nguồn chat10/12/2026: người dùng yêu cầu “hãy giúp tôi pull code của nhánh tích hợp về để thực hiện test thủ công”. Phạm vi là đồng bộ local với remote và giữ công việc cũ; không phải nghiệm thu hoặc sửa các lỗi QA đã báo.

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / câu hỏi | Kết quả | Có tiếp tục? |
|---|---|---|
| Lịch sử local/remote | HEADc1092cc9 là ancestor của remote8e7429eb | Có, fast-forward |
| Chỉnh sửa chưa commit | Đã chụp bản sao860 file và kiểm SHA256 từng file; sau đó stash đủ127 tracked +733 untracked | Có |
| Cache, nested worktree, secrets | .tmp và .pnpm-store không đưa vào stash, không có file upstream dưới hai thư mục; .env và backend/.env giữ nguyên byte | Có |
| Runtime/DB manual test | Lượt này không khởi động lại server, chạy migration hay thay dữ liệu DB | Người dùng chạy thủ công trên môi trường đã chuẩn bị |

## 3. Thay đổi và bản sao

Fetch remote, tạo backup branch, stash công việc local, pull --ff-only rồi đặt upstream. Không apply lại stash lên code mới.

- Backup branch: codex/local-before-integration-pull-20261210-20261209T184913513Z
- Stash SHA: 8d6bb475d99422bdc8891e60a59e81f872db4c4e
- Stash label: codex preserve local changes before integration pull 20261210-20261209T184913513Z
- [Manifest bản sao ngoài Git](C:/Users/ADMIN/AppData/Local/Temp/cloude-before-integration-pull-20261210-20261209T184913513Z/snapshot-manifest.json)
- Bản sao file gốc nằm dưới C:/Users/ADMIN/AppData/Local/Temp/cloude-before-integration-pull-20261210-20261209T184913513Z/files, đủ860 file đã đối chiếu hash. Cache/tmp và env gốc vẫn tại chỗ.

Nếu cần khôi phục công việc cũ, dùng backup branch/stash trên nhánh riêng từ c1092cc9; không ghép tự động vào bản đang test. Không xóa stash hoặc backup trong lượt này.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Expected | Actual | Kết quả |
|---|---|---|---|
| Fetch / pull | Không tạo merge commit hoặc ghi đè công việc chưa lưu | Fast-forward c1092cc9→8e7429eb; HEAD=upstream | PASS |
| Snapshot | Giữ đủ dữ liệu cũ | 860 file raw copy kiểm hash; stash third parent chứa733 file untracked | PASS |
| Source ứng dụng | FE/BE/OpenAPI khớp commit mới nhất | Tracked diff0 và untracked application files0 | PASS |
| Env | Giữ cấu hình cá nhân | .env và digitalbanking-backend/.env không đổi SHA256 | PASS |
| Functional test | Không tự chuyển kết quả lịch sử thành lần test mới | Không chạy trong lượt pull; các lỗi đã báo trên8e7429eb vẫn cần xử lý/review | NOT RUN |

Lệnh thực tế: git fetch origin refs/heads/codex/fe-be-v1-integration:refs/remotes/origin/codex/fe-be-v1-integration; git merge-base --is-ancestor; git branch backup; git stash push --include-untracked với pathspec loại .tmp/.pnpm-store; git pull --ff-only origin codex/fe-be-v1-integration; git branch --set-upstream-to; git diff/git ls-files kiểm source. Log stash/pull được giữ cùng thư mục backup ngoài Git.

## 5. Tài liệu và review

Cập nhật tracker, DECISIONS và local guide về đồng bộ10/12. Không đổi feature/design/standards/API vì không có thay đổi triển khai thủ công. Người dùng chưa thực hiện/duyệt manual test trong lượt này; task cha/FE-TEST-03 và mốc main còn theo review riêng.

## 6. Kết quả / bước test thủ công

Đã đồng bộ code tại C:/project/cloude lên commit8e7429eb. Các thay đổi cũ được giữ riêng. Các server/container đang chạy cần được rebuild/restart theo cách đang dùng để nạp mã mới; lượt pull không cập nhật process BE đang giữ JAR cũ.

FE thật dùng mode API trong digitalbanking-frontend:

~~~powershell
pnpm install --frozen-lockfile
pnpm dev:api --host localhost
~~~

Hai lệnh trên là hướng dẫn tiếp theo, chưa được chạy trong lượt pull. Script pnpm dev mặc định dùng mode mock, không dùng để chứng minh FE→BE thật. Cần dùng origin/port được cấu hình CORS và backend target đúng theo local guide; không thay .env theo giả định.

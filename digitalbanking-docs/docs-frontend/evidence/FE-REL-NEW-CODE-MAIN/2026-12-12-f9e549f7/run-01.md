# Phiếu FE-REL-NEW-CODE-MAIN / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | Xuất bản code mới lên main; FE-01-01, FE-03-02, FE-04-01 |
| FE SHA / working tree | f9e549f7d5a82c0afb23f8a18129bc32873c7333; dirty với FE/docs/evidence có sẵn, cache .pnpm-store, .tmp và backend/bin không đưa vào commit |
| BE / contract | Không sửa BE/API; OpenAPI v1 1.9.0 |
| Mức chứng minh | Đọc source và evidence cũ; kiểm tra mới ghi bên dưới, không suy ra nghiệm thu API thật |
| Nguồn đã đọc | AGENTS.md; FE README, tracker, roadmap, lifecycle, template; FE-01/03/04, AUTH-LOGIN/CUST-HISTORY/CUST-RESULT/CUST-TRANSFER; API/testing standards; common 07, security, Modules contract và YAML v1; phiếu sửa login/history/receipt |
| Phạm vi được phép | Chat người dùng 12/12/2026: “push code mới lên nhánh main giúp tôi” |

## 2. Kiểm tra sẵn sàng

Yêu cầu hiện tại cho phép commit/push và đưa các sửa FE mới lên main sau checks. Không thay xác nhận chuyên môn BE/BA/Security hoặc nghiệm thu FE-TEST-03. Profile phone vẫn chờ contract và không có implementation để xuất bản. Main remote 16884b60 có tài liệu/stress-test riêng, phải giữ các thay đổi đó khi ghép; không force push.

## 3. Thay đổi và kịch bản

Xuất bản thay đổi login messages, customer history chỉ COMPLETED, transfer review/receipt và tài liệu/evidence liên quan đã có trong workspace. Giữ lịch sử main và loại cache/build output. Không đổi endpoint, payload, permission hoặc module contract. Main kích hoạt CI/CD hiện có; phạm vi EC2 do quản trị viên triển khai theo quyết định ngày 10/12 tiếp tục giữ.

## 4. Đối chiếu hoàn thành

Checks và receipt thực tế sẽ bổ sung sau khi chạy. Evidence trước đó có timeout default; không ghi gate xanh dựa trên rerun tăng timeout.

## 5. Tài liệu và review

Design/feature đã được đồng bộ trong các task nguồn. Lượt xuất bản cập nhật DECISIONS/tracker/phiếu này; không đóng task cha hoặc ghi UI được duyệt từ chỉ đạo push. PR/check/revision sẽ ghi thực tế.

## 6. Kết quả lần chạy

Đang kiểm tra. `git fetch origin` ban đầu bị sandbox chặn ghi FETCH_HEAD; chạy với quyền mở rộng thành công. `gh` không có trong PATH; dùng GitHub connector cho PR/checks.

## Kiểm tra và xuất bản nhánh — 12/12/2026

- Commit FE e39ae255 và merge main 64333190274a7711ba3e075fd7d48aa5e49d7b56; đã push origin/codex/fe-main-update-20261212 bằng git push thông thường. Không force push.
- Merge origin/main@16884b60 có 3 conflict tài liệu: DECISIONS nối các quyết định FE mới với các quyết định DOC trên main; tracker giữ cập nhật main ngoài conflict và nhật ký FE đầy đủ hơn; phiếu audit-to-main giữ receipt kết quả thực tế thay đoạn chuẩn bị cũ. Source FE/BE không có conflict.
- git diff origin/main...HEAD --check -- . ':!*.log': exit0. Raw logs cũ có blank line EOF; giữ nguyên bằng chứng. Không diff backend/OpenAPI/workflows so với main.
- pnpm check: exit1; lint/typecheck/api:check/format:check đạt; test 458 pass, 5 fail, 2 skip / 67 file. Bốn fail timeout20s (AuthPreview, CustomerPreview, dashboard profile, MakerChecker), một TransferPreview không tìm thấy combobox trong findByRole. Build chưa chạy trong lệnh này vì test fail. Log .tmp/fe-main-publish-check.log local. Đang chạy full suite tuần tự --maxWorkers=1, giữ timeout mặc định20s.
- GitHub connector create_pull_request: 403 Resource not accessible by integration, chưa tạo PR. Cách gọi API dùng credential Git hiện có bị auto-review từ chối vì chưa được người dùng chấp thuận rõ việc dùng credential cho API mutations; chưa chạy lệnh/script đó. Đã hỏi người dùng cho phép dùng phiên Git tạo/merge PR; đang chờ. Không bypass rejection, không merge/push main.

Nguồn chat cùng lượt 12/12/2026: người dùng trả lời câu hỏi quyền API “Cho phép dùng phiên Git để tạo/merge PR”. Sau chấp thuận, script .tmp/fe-main-publish.cjs dùng Git Credential Manager chỉ trong memory, không ghi/in credential; tạo draft PR #27 thành công: https://github.com/TNoLisme/cloude/pull/27 ; head64333190274a7711ba3e075fd7d48aa5e49d7b56/base16884b6094877810b5b96f35764bd18a2cd914c3. API branch cho thấy main chưa bật protection; vẫn giữ gate CI/review, không tự bỏ checks. Chưa merge.

`pnpm build` sau merge main: exit0, Vite build17.52s; giữ warning bundle>500kB/Zod annotation. CI PR #27 run48963605838 đang chạy; changes success, backend skipped vì không thay BE/API/workflows. Các ca fail ban đầu (dashboard profile, CustomerPreview, MakerChecker, AuthPreview, TransferPreview) đã đạt trong lượt tuần tự mặc định20s; chưa kết luận toàn suite cho tới khi lệnh kết thúc.

## Readiness trước merge

`pnpm exec vitest run --maxWorkers=1`: exit0, 65 files pass/2 skipped; 463 tests pass/2 opt-in skipped/0 fail, duration523.35s, timeout mặc định20s không thay cấu hình. Không sửa source/tests để đạt rerun. Cộng lint/typecheck/API/format trước đó và build riêng đạt; giữ kết quả pnpm check mặc định ban đầu fail ở trên.

GitHub CI PR #27 run48963897257 trên head4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412: changes success, frontend success (pnpm check), backend skipped theo path. Quyền merge mốc main từ yêu cầu đầu và quyền dùng API từ câu trả lời cùng chat. Đang xác minh SHA/review/checks lần cuối bằng script; chưa ghi merge thành công trước receipt.

## Kết quả xuất bản

PR #27 đã chuyển ready và merge thành công; merge commit main9e6692ef4a0f1efa2989f09c294810fd60248edd. Gate ngay trước merge: head4ddaf17c/base16884b60 đúng, mergeableState clean, CI/checks success (backend skipped đúng path), không changes requested. Không force push hoặc bypass review/checks.

`git fetch origin main` exit0; `git merge-base --is-ancestor 4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412 origin/main` exit0; `git diff --quiet origin/main HEAD -- digitalbanking-frontend/src` exit0. Code mới đã ở main remote, giữ lịch sử và tài liệu riêng main. CI/CD push main tự khởi chạy; không suy ra AWS/EC2/runtime nghiệm thu từ việc merge.

Workspace giữ branch codex/fe-main-update-20261212, cache/build output untracked như đầu lượt; receipt kết quả sau merge trong phiếu/tracker/DECISIONS còn local, không tạo lượt release mới chỉ để bổ sung receipt. Yêu cầu xuất bản code đã hoàn tất; task cha/GAP phone/UI/API thật giữ trạng thái nguồn.

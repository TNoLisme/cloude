# Phiếu thực thi ghép FE và BE vào nhánh tích hợp

## 1. Định danh và đầu vào

Ngày 08/12/2026, Asia/Bangkok. Codex thực hiện FE-REL-V1-M7. Nguồn FE frontend@01ec3d1b, BE audit-E2E@016a0a74, main@a13155ee và nhánh tích hợp c1092cc9. Worktree mới tại C:/Users/ADMIN/.codex/worktrees/fe-be-mvp-merge/cloude sạch trước khi ghép. Worktree gốc đang dirty.

OpenAPI 1.5.0, Flyway V39. Nguồn đã đọc gồm README/tracker/roadmap/lifecycle, kế hoạch run-02 ngày08/12, feature/design và standards API/Auth/FE-TEST-03/04. Common API, Security, Modules contract và DESIGN-ADV-06 đối chiếu trên audit hiện hành.

## 2. Kiểm tra sẵn sàng và chỉ đạo

Chat người dùng ngày08/12/2026 yêu cầu “thực hiện merge vào nhánh tích hợp giúp tôi, có vấn đề gì cần chốt thì đưa câu hỏi tôi trả lơid”. Cho thực hiện mốc tích hợp theo kế hoạch. Các xung đột được xử lý theo contract và quyết định đã ghi. Review UI cuối, Cloud/HTTPS và mốc main tiếp tục theo task nguồn.

## 3. Thay đổi và kịch bản

- Nhánh chuẩn bị codex/fe-be-mvp-merge từ audit mới. Đồng bộ main tại 9a6e1b05, giữ quy tắc repo/gitignore/CD audit và thêm CI cho nhánh tích hợp. Tái sử dụng cây xử lý đã stage của worktree review bằng commit tổng hợp46a7f380 với cha b6f220f2 và01ec3d1b. Ghép tại8b829347 rồi sửa hồi quy theo các commit sau.
- Giữ staff account status, retention/hold, role/limit proposal/decision, fraud, audit và maintenance. Ghép StaffLookup và AuditSearch mới, giữ URL bộ lọc qua detail/back/reload và reference sang giao dịch. Khôi phục /staff/roles qua bootstrap sau khi browser phát hiện chuyển hướng sai.
- Form Banking Essential giữ purpose/advisory draft, panel cảnh báo, cùng key/body cho step-up/retry và biên nhận có timestamp. DeviceWorkspace và công cụ maintenance có entry thật từ auth host.
- Parser v1 giữ đủ loại phê duyệt, account status, timestamp terminal và metadata audit allowlist. Caller gửi stepUpChallengeId theo API client. Sinh lại types từ OpenAPI1.5.0.
- Runner E2E theo blur xác minh người nhận, nút Tiếp tục, receipt, điều hướng lịch sử và retry mới. Đổi actor chờ204 logout trước reload. Contract runner kiểm nội dung YAML chuẩn hóa LF, ghi cả byte hash và canonical hash. JAR Windows có5213 CRLF, checkout Linux có0, nội dung chuẩn hóa bằng nhau. Cách chẩn đoán cũ tạo diff buffer rất lớn và làm Node hết heap.

## 4. Đối chiếu kiểm chứng

| Kiểm tra | Actual / kết quả | Evidence |
|---|---|---|
| Git source | frontend và audit đều là tổ tiên HEAD. BE tree c46fc2b695dd5a97a199fea2608353da6524c0c6 và YAML v1 khớp audit. | git merge-base --is-ancestor và git diff --exit-code theo scope |
| FE gate đầu | pnpm check đạt395 test,1 opt-in skip, lint/typecheck/API/format/build đạt trên686b97fd. | [CI11](https://github.com/TNoLisme/cloude/actions/runs/48092559745) |
| BE full gate | Gradle clean check bằng JDK21 và Docker build đạt trên686b97fd. BUILD SUCCESSFUL sau20m5s, build Docker hoàn tất. BE source giữ cùng tree ở các revision sau. | [CI11 backend](https://github.com/TNoLisme/cloude/actions/runs/48092559745/job/147570051480) |
| FE sau sửa route/audit | pnpm check đạt397 test,1 opt-in skip, đủ lint/typecheck/API/format/build trên92790219. FE src/BE/YAML giữ nguyên từ92790219 tới1d978995. | [CI12](https://github.com/TNoLisme/cloude/actions/runs/48097400366), so sánh Git theo scope |
| Hồi quy local |57/57 trong5 suite bị ảnh hưởng. Auth flow16/16 sau sửa roles. Audit search19/19 sau sửa URL. | frontend-regression-03.log, role-route-regression.log và audit-navigation-regression-02.log trong worktree |
| Browser QA trước lượt cuối | Limit maker–checker và fraud review đạt ở lượt01. Roles và audit search/detail/export/URL/reload đạt ở lượt02. Transfer đã đạt201 COMPLETED,428/OTP cùng key/body và ledger balance trước khi runner dừng ở selector cũ. Các lượt đỏ giữ trạng thái riêng. | /tmp/cloude-mvp-e2e-01 và02 trên WSL, sẽ thu artifacts sau lượt cuối |
| Full FE Linux cuối | Chạy lint, typecheck, api:check, format:check, test --maxWorkers=2 và build trên1d978995. Đang thu kết quả cuối. | /tmp/cloude-mvp-frontend-final.log |
|16 browser/API journeys cuối | Đang chạy trên1d978995, cùng JAR SHA25682277184c359ddd6242569dc6b951bc7e18134d4c3188c8e0810770d6cf21a6f. Rule advisory bật, SystemOne tắt, seed synthetic, MSW tắt. | /tmp/cloude-mvp-e2e-final |

Toolchain local Node22.14.0, pnpm10.34.9, Python3.12 và Playwright1.62.1. Browser Chrome thực trên WSL ghi version trong từng report. Cài pnpm mặc định đầu tiên dùng Node24/pnpm11 gặp EPERM symlink, đã chuyển sang toolchain repo và linker hoisted trên Windows, pnpm mặc định trên Linux. Full BE Windows có lỗi PostgreSQL Testcontainers ở LimitAdminHttpIT và được dừng để dùng full gate Linux đạt ở CI11.

## 5. Tài liệu và review

[PR22](https://github.com/TNoLisme/cloude/pull/22) vào codex/fe-be-v1-integration. Connector GitHub trả403 khi tạo PR, đã dùng tài khoản Git đã kết nối để tạo draft PR. Chỉ đạo và kết quả ghi tại DECISIONS/tracker, feature/design/guide của phần ghép được đồng bộ. Chưa có human UI sign-off mới trong lượt này.

## 6. Kết quả lần chạy

Đang kiểm chứng lượt cuối trước merge. Kết quả CI, browser, SHA merge và xác minh nhánh đích sẽ được bổ sung theo thao tác thực tế. FE-REL-V1-M7/FE-REL-03 và mốc main tiếp tục theo điều kiện nghiệm thu và Cloud riêng.

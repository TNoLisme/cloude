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
| Full FE Linux cuối | Trên1d978995 đạt397 test,1 opt-in skip; lint, typecheck, api:check, format:check, test --maxWorkers=2 và build đều đạt. | [frontend-final-summary.json](frontend-final-summary.json) |
|16 browser/API journeys cuối |16/16 PASS, cleanup0; cùng FE/BE/OpenAPI tree và JAR SHA25682277184c359ddd6242569dc6b951bc7e18134d4c3188c8e0810770d6cf21a6f. Rule advisory bật, SystemOne tắt, synthetic, MSW tắt. | [e2e-matrix.json](e2e-matrix.json) và artifacts từng scenario |
| PR gate cuối | CI15 trên PR head24fe59b2 hoàn tất success ở changes, frontend và backend, gồm pnpm check, backend checks và Docker build. | [CI15](https://github.com/TNoLisme/cloude/actions/runs/48099714666) |

Toolchain local Node22.14.0, pnpm10.34.9, Python3.12 và Playwright1.62.1. Browser Chrome thực trên WSL ghi version trong từng report. Cài pnpm mặc định đầu tiên dùng Node24/pnpm11 gặp EPERM symlink, đã chuyển sang toolchain repo và linker hoisted trên Windows, pnpm mặc định trên Linux. Full BE Windows có lỗi PostgreSQL Testcontainers ở LimitAdminHttpIT và được dừng để dùng full gate Linux đạt ở CI11.

## 5. Tài liệu và review

[PR22](https://github.com/TNoLisme/cloude/pull/22) vào codex/fe-be-v1-integration. Connector GitHub trả403 khi tạo PR, đã dùng tài khoản Git đã kết nối để tạo draft PR. Chỉ đạo và kết quả ghi tại DECISIONS/tracker, feature/design/guide của phần ghép được đồng bộ. Chưa có human UI sign-off mới trong lượt này.

## 6. Kết quả lần chạy

Gate kỹ thuật trước merge đạt. BE đã fast-forward lên nhánh tích hợp tại e2aa6219d91bb7aebd33fa333562f996b9175a99. PR22 ghép FE trên baseline này, head24fe59b2bd07e4fb26b65a0c09e97d3a905fd134. PR22 đã merge thành công bằng merge commit320af77775365928943f9d3e27e6b7401989593e. API GitHub trả merged=true; remote được fetch và ghép bình thường vào nhánh chứa QA/evidence, không force. FE-REL-V1-M7/FE-REL-03 và mốc main tiếp tục theo điều kiện nghiệm thu và Cloud riêng.

## 7. Định danh kiểm chứng cuối và phạm vi

Frontend tree2b397ccb889ef22c2dcaaafc706469d13168df90, backend treec46fc2b695dd5a97a199fea2608353da6524c0c6 và OpenAPI blob7e701e3dedb4e373ec225ab23d121554d00a98f0 bằng nhau giữa PR head24fe59b2, full FE1d978995 và các lượt browser đạt. Các commit7197c990,3b3a82b0,992538cd và43479275 chỉ sửa runner QA theo workspace tải xong, blur xác minh, CSRF preflight/logout và dropdown aria-controls.

16 scenario đạt gồm smoke, auth, responsive, transfer, cutover, limits, reads, roles, fraud-boundary, fraud-review, audit-denials, audit, notifications, contract, lockout và admin-denials. Ma trận ghi source SHA thực từng lượt, các lần fail cũ và mapping FET theo phạm vi. Không đổi kết quả fail thành pass. Collector kiểm cùng tree/JAR, cleanup0 và rà secret từ config QA riêng trước khi sao chép artifact. Không lưu config/secrets QA vào repo.

Browser chạy Vite API mode qua local HTTP, dữ liệu tổng hợp và CSS zoom200% smoke. Production build đạt riêng; native browser zoom, HTTPS/Cloud, SystemOne hosted, review UI tổng thể và UAT còn mở cho mốc release/main. Cảnh báo bundle AuthApiApp trên500kB được ghi trong summary. Auth kiểm thứ tự GET refresh200 rồi một POST logout204, hai tab401 và offline logout giữ cảnh báo đúng phiên server còn200.

Lệnh thu artifact thực tế `wsl -d Ubuntu -- python3 /mnt/c/project/cloude/.tmp/collect-mvp-evidence.py` trả16 journeys,397 test passed,1 skipped và đúng JAR hash. File JSON/JSONL/CSV và ảnh chọn từ lượt thực chạy nằm trong e2e/. Không tự đóng task cha, GAP hoặc ghi human/BE/BA/Security sign-off.

## 8. Receipt merge ngày08/12/2026

PR22 chuyển ready rồi merge với expected head24fe59b2bd07e4fb26b65a0c09e97d3a905fd134. Kết quả GitHub `Pull Request successfully merged`, SHA320af77775365928943f9d3e27e6b7401989593e. Sau fetch, ghép origin/codex/fe-be-v1-integration vào branch chuẩn bị để giữ QA runner và hồ sơ16/16. Git diff --exit-code theo FE/BE/OpenAPI giữa PR head và cây cuối đạt, các nguồn FE/audit/main là tổ tiên. Push kế tiếp công bố cây đã có PR merge, runner QA và evidence lên cùng nhánh tích hợp.

Working tree gốc C:/project/cloude giữ nguyên các thay đổi có sẵn và local branchc1092cc9; không checkout/reset ở đó. Cây kiểm chứng và merge ở C:/Users/ADMIN/.codex/worktrees/fe-be-mvp-merge/cloude. Main remote khi merge vẫna13155ee13a03f1d1f997a42b5499b56bb47fbb2. CI15 trước merge đạt toàn bộ; CI push sau merge nếu đang chạy là lượt tự động mới, không ghi là đã đạt.

# Phiếu FE-REL-SELF-NUMBERS-CLOUD / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task | Xuất bản các chỉnh mới lên main và theo dõi cloud CI/CD |
| FE/BE SHA / tree | 4ddaf17c78ebe5e0c6e80684d3ebab3b99a83412; dirty gồm quick login, transfer OTP, history collapse, header security và self phone/accountNumber + docs/evidence |
| Remote main | Sau fetch: 9e6692ef4a0f1efa2989f09c294810fd60248edd; source FE/BE ngoài các sửa mới khớp baseline |
| Contract | OpenAPI1.10.0; DB không migration mới |
| Nguồn đã đọc | AGENTS, FE README/tracker/roadmap/lifecycle/template/testing; feature/design/standards/common/security/module/OpenAPI và phiếu các task vừa thực hiện trong chat; deployment cloud-cicd-artifact và CI/CD workflows |
| Phạm vi được phép | Chat12/12/2026: “push code lên nhánh main giúp tôi và theo dõi quá trình deploy lên cloud” |

## 2. Kiểm tra sẵn sàng

Chỉ đạo cho phép commit/push nhánh release, PR vào main, merge khi checks/review bắt buộc đạt, theo dõi CI/CD cloud. Giữ lịch sử main, không force push/bypass. Quyền dùng phiên Git để tạo/merge PR đã được người dùng cho phép rõ trong cùng chat; credential chỉ memory, không in/lưu. Connector create PR đã403 ở lượt trước, có fallback Git API đã được cho phép. Chốt phạm vi self không thay owner sign-off/FE-TEST-03.

## 3. Thay đổi và kịch bản

Gom các sửa UI và self phone/STK đã yêu cầu cùng tài liệu/evidence. Loại cache .tmp/.pnpm-store/backend-bin. Giữ workflow triển khai hiện hành: FE S3/CloudFront, BE ECR; SSH EC2 chỉ khi đã cấu hình, giữ bàn giao quản trị ngày10/12 nếu bước SSH skipped. Không tự thêm credentials/biến deploy hoặc thay policy/DB.

## 4. Đối chiếu hoàn thành

Baseline checks task self: BE86/86 và FE targeted56/56, static/build và browser mock1440/768/360 đạt. Lượt full FE rộng có fail/timeout và đã dừng; không dùng targeted để ghi full gate xanh. Lượt xuất bản dùng GitHub CI full FE/BE/Docker trên revision PR rồi mới merge; receipt CI/CD thực tế bổ sung bên dưới.

## 5. Tài liệu và review

Các feature/design/contract đã đồng bộ trong task nguồn. Lượt này thêm DECISIONS/tracker/phiếu xuất bản, PR description và receipt theo SHA. Không ghi UI/human/BE/BA/Security/hosted nghiệp vụ đã nghiệm thu chỉ từ CI/CD.

## 6. Kết quả lần chạy

Đang chuẩn bị commit và PR. update_running_summary không khả dụng trong tool list phiên này. Fetch origin thành công, không có update main ngoài receipt merge9e6692ef.

## Xuất bản nhánh / PR

Commit6a722a53 gồm112file/2077insertions/276deletions (BE/FE/contract/docs/ảnh/log synthetic); merge main9e6692ef vào branch thành317980356c22004fb369ea2d8fad19ae276eeab7, không conflict. git diff --cached --check (ngoại trừ raw *.log) đạt; source/docs tracked clean sau commit, chỉ cache .tmp/.pnpm-store/backend-bin untracked được giữ ngoài commit. Push origin/codex/self-numbers-release-20261212 thành công.

Tạo draft PR #28 https://github.com/TNoLisme/cloude/pull/28 thành công bằng phiên Git đã được cho phép: head31798035/base9e6692ef. Main protection=false, vẫn giữ gate full CI/review trước merge. Dùng connector read CI và attach PR vào chat.

Kiểm tên cấu hình deploy bằng API (không đọc giá trị secret): EC2_HOST/EC2_USER/EC2_SSH_PRIVATE_KEY/EC2_SSH_KNOWN_HOSTS đều chưa có, EC2_DEPLOY_PATH chưa có; AWS_REGION có. Do vậy CD hiện hành chỉ FE S3/CloudFront và BE ECR; SSH EC2 dự kiến skipped và do quản trị theo chốt10/12, không tự thêm cấu hình. Chưa merge/CD trong mốc này.

## CI PR #28 — đang theo dõi

Run48977902717 (CI #32), head31798035: changes success và frontend success (full pnpm check, không bypass/tăng timeout trong repo); backend vẫn Run backend checks khi ghi. Chưa merge main. Full FE GitHub gate hiện đạt, độc lập với giới hạn full-run local được giữ trong các phiếu task nguồn.

CI #32 cập nhật: frontend full gate đạt65files/464tests pass,2opt-in skip; build6.83s. Backend Run backend checks success, đang Build backend Docker image. Chưa merge trong mốc này. Thử tải log job backend khi in_progress trả404 BlobNotFound vì log archive chưa có; không coi đó là test failure.

## Readiness trước merge

CI PR #28 run48977902717 trên head317980356c22004fb369ea2d8fad19ae276eeab7 đã success cả changes/frontend/backend; backend full checks và Docker build đều success. Frontend65files/464pass/2opt-in skip, toàn pnpm check đạt. Chỉ đạo push main/theo dõi deploy trong chat hiện tại là xác nhận mốc merge; không thay human UI/BE/BA/Security sign-off. Đang kiểm SHA/base/review/checks lần cuối trước ready/merge bằng API, không bypass protection.

## Merge main thành công

PR #28 merged main d43fa690560e1932f3265e7655664dac8587fdd9. Gate trước merge head31798035/base9e6692ef đúng, mergeable clean, full CI/checks success, không changes requested; ready rồi merge bằng expected SHA, không force/bypass. Backend PR log ghi full Gradle BUILD SUCCESSFUL18m38s và hai build Gradle trong Docker success42s/30s, image CI export thành công. Không suy số lượng full BE tests khi log không có tổng.

Fetch main sau merge exit0; git merge-base --is-ancestor31798035 origin/main exit0; git diff --quiet HEAD origin/main -- digitalbanking-frontend digitalbanking-backend digitalbanking-docs/openapi exit0. Main đã có toàn bộ source release và contract1.10.0. Đang theo dõi CI/CD push d43fa690; chưa ghi Cloud deploy thành công trước receipt.

## Cloud FE đã kiểm chứng

CD #21 run48979953138 jobdeploy-frontend150650233628 success: build5.49s, S3 sync và CloudFront invalidation tạoIARFO4OE7W4ORDDU83N8ODT6UG (InProgress tại thời điểm tạo). Không tự ghi invalidation toàn cầu Completed từ job tạo request.

Probe GET ẩn danh13:31:09UTC/20:31:09AsiaBangkok: /login200 HTML, root JS/assets/index-HP_T-mLi.js200 text/javascript, khớp asset trong log build/upload CD #21; capabilities200, session401 AUTH_SESSION_EXPIRED đúng anonymous. cloud-http-probe.json lưu kết quả; không login/read PII hoặc suy ra BE image mới/hosted business acceptance. BE CD còn build/push khi ghi.

## CD #21 kết thúc

Run48979953138 completed/success cả deploy-frontend150650233628 và deploy-backend150650233863. BE image push ECR sha-d43fa69 và latest có cùng digest sha256:a946e5ffe362cf5413570a4da75bc3596152143b7b61f29c9a6b743d81bf22ac. SSH step skipped vì thiếu cấu hình như readiness, không có thao tác cập nhật/health/migration/E2E EC2 được ghi đạt. release-summary.md bàn giao tag/digest cho quản trị theo chốt cũ. CI push main #33/run48979953148 vẫn in_progress khi ghi.

## CI main và kết quả cuối

CI #33/run48979953148 trên main d43fa690 đã completed/success cả changes150650233990/frontend150650275294/backend150650275253. Full pnpm check:65files/464tests pass,2opt-in skip; build7.52s. Backend ./gradlew clean check --no-daemon BUILD SUCCESSFUL19m16s, Docker build/export success (hai Gradle stage40s/30s). Không suy tổng BE tests khi log không có tổng. Connector fetch_commit_workflow_runs xác nhận cả CI #33 và CD #21 completed/success; không rerun/bypass.

Đã hoàn tất xuất bản main và theo dõi các workflow của release. FE đã phục vụ asset mới, BE image đã lên ECR; EC2 vẫn chờ quản trị deploy tag/digest theo release-summary.md. Không đóng hosted integration/human acceptance/task cha. Receipt cuối là cập nhật local sau merge, chưa commit/push; không phát sinh release mới chỉ để lưu receipt. Source/contract được kiểm tra riêng với origin/main, cache giữ ngoài commit.

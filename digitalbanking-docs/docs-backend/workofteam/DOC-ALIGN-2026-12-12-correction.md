# DOC-ALIGN — sửa tại chỗ và khôi phục nội dung

- Ngày: 12/12/2026, Asia/Ho_Chi_Minh.
- Nguồn code/tài liệu gốc: remote main `9c52b055b2070665058eaf2ff04ae88e5e850c2e`.
- HEAD trước sửa sai: `02a50ef6`; bản lưu: `codex/docs-before-correction-20261212`.
- Chỉ đạo người dùng: “Tôi cần bạn sửa những chỗ conflict mà, sao bạn xoá hết đi rồi”.

## Phạm vi và cách khắc phục

Các commit trước đã thay nhiều nội dung chi tiết bằng bản tóm tắt. Lượt này lấy lại nội dung gốc của 307 tài liệu đã bị sửa và gỡ 25 file được tạo bởi chính lượt cập nhật trước; sau đó sửa từng câu, ô bảng và ví dụ sai đã đối chiếu. Không xoá file có trong baseline, không viết lại chương/ERD/schema, không đánh dấu lại lịch sử nghiệm thu. Không thay code, migration, YAML OpenAPI, workflow hoặc frontend. File untracked và stash local của người dùng được giữ nguyên.

## Các conflict đã sửa và nguồn đối chiếu

| Tài liệu / nhóm | Sửa tại vị trí cũ | Nguồn code hiện hành |
|---|---|---|
| BRD, SRS, API §8.1, OpenAPI README | Password luôn qua OTP; legacy passcode fail-closed, WebAuthn dùng credential/UV; giữ các ID yêu cầu và trace | PasswordLoginService, PasscodeController, FidoController, TrustedDeviceController/Service |
| OpenAPI README, index docs | Version 1.9.0, 53 operations, 48 ErrorCode; phân biệt danh sách bàn giao cũ với API hiện tại | digital-banking-v1.yaml, các contract test |
| Technical stack | Java 21, Boot 4.1.3, Gradle 8.14.3; CI/CD theo workflow thật | gradle/libs.versions.toml, wrapper, build.gradle.kts, ci.yml/cd.yml |
| Backend/module index, PROGRESS, common CURRENT-STATE/TKCT | Bỏ blocker thiếu provider đã được ghép; đúng Session snapshot, CSRF V2; giữ kết quả report gốc | IdentitySessionAuthenticator, SessionAuthenticator, TransferCompositionConfiguration, migrations |
| Modules contract | Customer application API/projection, Account/Audit providers, Approval REST đã có | CustomerQueryService, CustomerDeliveryContact, AccountStatus/Admin/Audit services/controllers |
| Database §7.7.3, deployment configuration | Recovery scheduler opt-in và thông số thật; ngưỡng legacy không thay Limit enforcement; advisory 4500 ms/4 giây | TransferRecoveryJob/Configuration/Candidate, application.yml, AppProperties, LimitPolicy |
| Deployment infrastructure, Cloud Runbook và các tài liệu cloud liên quan | S3/CloudFront, ECR/EC2, optional SSH, GitHub AWS secrets; không khẳng định OIDC/SSM/Secrets Manager/Trivy đã hiện thực; giữ các phương án và mẫu local | .github/workflows/ci.yml, cd.yml, README cloud, compose.yaml |
| Root README stress table | Không suy p99, chuyển tiền thành công, PENDING=0 hoặc invariant DB từ HTTP; ghi rõ chênh lệch notebook/summary | Notebook và plots/summary.md/.csv đang lưu; không chạy tải mới |

## Kiểm chứng thực tế

Chạy từ `digitalbanking-backend` với Java 21:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home bash ./gradlew --no-daemon --max-workers=1 test --tests '*IdentityOpenApiContractTest' --tests '*AdminOpenApiContractTest' --tests '*TransferApiContractTest' --tests '*ErrorContractTest' --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest' --tests '*ModuleBoundaryArchTest' --tests '*AuditBoundaryArchTest' --tests '*TransferBoundaryTest' --tests '*AdminAlertRulesTest' --console=plain
```

Kết quả mới: BUILD SUCCESSFUL, 31 giây; JUnit XML có 9 suites, 52 tests, 0 failures/errors/skips. Đây là kiểm tra chọn lọc contract/migration/architecture, không phải full regression, browser E2E, cloud deploy hoặc D5.

Kiểm tra tree/diff so với `9c52b055`: tất cả file gốc tồn tại; không file gốc bị xoá; các ID FR/NFR/AC trong tài liệu đã sửa được giữ; mỗi tài liệu gốc giữ ít nhất 94% số dòng; các heading đổi tên phản ánh trạng thái hiện hành, các chương chi tiết giữ nguyên. Chỉ Markdown ngoài frontend thay đổi. `git diff 9c52b055 --check` đạt.

Trước commit: main có các thay đổi phục hồi/sửa tại chỗ; 25 file do lượt trước tạo đang được gỡ trong index, các file untracked của người dùng còn nguyên. Không push hoặc deploy. Các report cũ giữ đúng revision và kết quả cũ; không tuyên bố owner đã duyệt từ việc code/test tồn tại.

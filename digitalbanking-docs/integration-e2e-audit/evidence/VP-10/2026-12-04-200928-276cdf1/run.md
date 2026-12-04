# VP-10 — Trần hạn mức và xử lý policy thiếu hoặc sai

## 1. Định danh và bản chạy

| Trường | Giá trị |
|---|---|
| Người thực hiện | Codex, 04/12/2026, Asia/Ho_Chi_Minh |
| Baseline | `audit-E2E@276cdf16ff0cb2c142720e81d4d44973af672cd5`, working tree sạch lúc nhận task |
| Bản sửa | Backend và generated types v1 trên working tree cùng baseline, chưa commit. SHA-256 diff code/contract sinh kiểu: `a70deaa354636a7af849c6643ef8704d8fa05bce4e25aa4bd718ea880eddc8c8`. Lượt cuối đọc bản sao source ở `/tmp/vp10-baseline` đã đồng bộ với working tree. |
| OpenAPI | v1 `1.2.0`, SHA-256 baseline `f34f002983b58d431a37e5d08d9a8f1a63d654c5d4a05cde4d14c599e5348b58`, sau đồng bộ `1deb775bfe5f107ba0d749eb67c8148ff2d94765a91a744fd756aa0d1ca66002` |
| QA và dữ liệu | Java 21.0.13.1, Gradle 8.14.3, Docker 29.8.0, Testcontainers `postgres:16-alpine`, Flyway V1–V26, profile test, HTTP loopback cổng ngẫu nhiên. Dữ liệu và actor tổng hợp. Suite HTTP Limit dùng capture transport OTP, giữ Identity verify và consume thật. |
| Nguồn | AGENTS.md, quy trình audit và lifecycle FE, DEC-AUDIT-002, API §5.6/§8.5, Modules contract §10/§12, Security §4.4/§5.3, Limit README, configuration §5.2.1, nhóm 05, FE-05 và API-DATA-01/FE-AUTH-03/FE-TEST-03. FR-032/033/051, AC-017/028, E2E-ADM-01C. |

## 2. Sẵn sàng và phạm vi

| Đầu vào | Đối chiếu | Quyết định / trạng thái |
|---|---|---|
| Checklist | Yêu cầu đầu tiên ghi đúng mã và đường dẫn VP-10, dùng tiêu đề VP-07. Đã hỏi checklist nào trước khi sửa. | Người dùng xác nhận trong chat ngày 04/12/2026: “à tôi prompt nhầm. Vp07 xong rồi,. Giờ chỉ chạy vp10 thôi”. |
| VP-01 / VP-02 | QA local và gate BE có evidence trước đó. Lượt này dùng PostgreSQL riêng, không dùng DB QA chung. | [VP-01](../../VP-01/2026-12-03-184921-bdee2c9/run.md) · [VP-02](<../../../vu phuong/VP-02-RESULT.md>) |
| Provisioning / UI | VP-11 sở hữu CUSTOMER provisioning và backfill. VP-13 sở hữu UI maker–checker và browser FET-09. | Phạm vi VP-10 là BE và contract hiện có. Review của owner/merge chưa có. |

## 3. Caller và thay đổi

| Đường gọi | Policy trước và sau |
|---|---|
| `LimitAdminController.create` → `ApprovalProposalService` → `reservePendingChange`; checker `decide` → `ApprovalDecisionService` → `applyApprovedLimitChange` | Trước sửa, `LimitPolicy` với hai key canonical bỏ qua trần thiếu và numeric binding có thể dừng startup. Sau sửa, đọc raw cấu hình khi khởi động. Hai pha dùng chung policy và trả 503 cho cấu hình thiếu hoặc sai. |
| `LimitChangeService` qua `LimitChanges.validateChange/prepare/approve` | Tra cứu source production không thấy caller ngoài triển khai API; suite `LimitChangesIT` vẫn dùng provider. Provider này chuyển sang cùng `LimitPolicy`, dừng đọc key hậu tố `-vnd`. Giữ API nội bộ và đường REJECT. |
| `rejectPendingChange`, GET `/api/v1/limits` và Transfer Limit | Dùng cấu hình đã duyệt và khoảng hiệu lực hiện có, độc lập với trần ghi cấu hình. |

Cấu hình chuẩn là `APP_LIMIT_POLICY_MAX_PER_TRANSACTION=50000000.00` và `APP_LIMIT_POLICY_MAX_DAILY=100000000.00`. Trần cấu hình thấp hơn được phép. Giá trị sai định dạng, không dương, đảo quan hệ hoặc vượt trần MVP được xem là policy không hợp lệ. Policy được nạp khi startup và kiểm lại tại mỗi APPROVE trên revision xử lý quyết định. Ca thay policy dùng hai Spring context độc lập trên cùng PostgreSQL test, mỗi context có policy startup riêng.

## 4. Kiểm chứng

### Tái hiện baseline

Bản sao `git archive HEAD` có thêm regression test HTTP, chưa có bản sửa policy. Ba cấu hình thiếu một hoặc cả hai trần trả 201 thay vì 503. Hai cấu hình sai định dạng hoặc đảo quan hệ dừng Spring startup. Lượt baseline đầu dùng property precedence sai ở fixture DB. Đã sửa fixture trước lượt baseline dùng cho kết luận. [JUnit baseline đã lọc](baseline-junit-summary.json).

### Backend, maker–checker và HTTP

Lượt suite đầu sau sửa đạt **186/186**, gồm LimitConfigMutation 15, AdminMakerChecker 30, LimitAdminHttp 28, LimitApprovalHttp 17, LimitChanges 33, TransferLimit 13 và các suite acceptance/contract/policy/architecture. [JUnit backend đã lọc](backend-junit-summary.json).

Các ca chính kiểm biên 50M/100M, vượt từng trần 0,01, proposal/APPROVE 503 với policy thiếu/sai, APPROVE 422 khi revision mới hạ trần, và REJECT vẫn hoạt động. Test đối chiếu approval/config, idempotency, usage, success audit và proof sau lỗi. Gate quan hệ tiền tiếp tục do DTO/domain kiểm trước khi ghi.

### Hồi quy chuyển tiền

Lượt cuối đạt **108/108** (HTTP LimitApproval 17, TransferT2 69, architecture 22). HTTP kiểm cả GET 200 và snapshot Limit version 1 dưới các cấu hình policy lỗi. TransferT2 kiểm cutover của config đã duyệt, Limit, trạng thái account, ownership, số dư, step-up và Fraud. Suite LimitAdminHttp kiểm thay config qua APPROVE, giữ usage và từ chối khi hết hạn mức; suite TransferLimit kiểm min theo scope và usage quanh cutover. [JUnit HTTP/T2 đã lọc](http-transfer-junit-summary.json).

13 cặp [request, Problem và snapshot](policy-http-snapshots.json) có 10 phản hồi 503 và 3 phản hồi 422. Mỗi cặp có snapshot trước/sau bằng nhau, và proof vẫn VERIFIED, chưa consume. Chỉ lưu payload tổng hợp và metadata phản hồi, không lưu OTP/token/raw key.

### Contract và cấu hình

`node scripts/check-api.mjs` tái sinh tạm và so types v1/v2 theo đúng phiên bản `openapi-typescript` trong repo. `docker compose --env-file .env.example config --format json` chỉ trích hai biến limit để đối chiếu và xác nhận cả hai giá trị tới service backend. Đồng bộ tài liệu cấu hình, API, OpenAPI v1 và generated types. Không có thay đổi màn hình, DTO schema, status code được khai báo, hay migration.

## 5. Lệnh và bàn giao

Các lệnh backend chạy từ thư mục `digitalbanking-backend` của checkout tương ứng, với `GRADLE_USER_HOME=/tmp/vp10-gradle`.

| Lượt | Thời điểm kết thúc, +07:00 | Exit / kết quả |
|---|---|---|
| Baseline và regression test bổ sung | 20:17:46 | 1, 5 ca VP-10 fail như trên, 22 architecture pass |
| Backend chọn lọc | 20:20:34 | 0, 186 pass |
| HTTP Limit/Approval và Transfer T2 ở bản kiểm cuối | 20:21:57 | 0, 108 pass |
| FE OpenAPI và TypeScript | 20:22 | `node scripts/check-api.mjs` và `./node_modules/.bin/tsc --noEmit` đều exit 0. Dùng generator cục bộ vì wrapper pnpm mặc định báo lỗi mở store. |
| Wiring Compose / vệ sinh diff | 20:22 | 0, giá trị env khớp và `git diff --check` đạt. |

```sh
./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*LimitApprovalHttpPostgreSqlIntegrationTest.badPolicyBlocksProposalAndApprovalButAllowsRejection'
./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*LimitPolicyTest' --tests '*LimitConfigMutationPostgreSqlIntegrationTest' \
  --tests '*AdminMakerCheckerPostgreSqlIntegrationTest' --tests '*LimitApprovalHttpPostgreSqlIntegrationTest' \
  --tests '*LimitAdminHttpIT' --tests '*LimitAdminMissingProviderIT' \
  --tests '*AdminAc028AcceptancePostgreSqlIntegrationTest' --tests '*LimitChangesIT' \
  --tests '*TransferLimitPostgreSqlIntegrationTest' --tests '*AdminOpenApiContractTest'
./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*LimitApprovalHttpPostgreSqlIntegrationTest' --tests '*TransferT2PostgreSqlIntegrationTest'
```

VP-10 đạt kiểm chứng BE/HTTP và chuyển sang **Chờ review**. Browser FET-09 theo VP-13, provisioning/backfill theo VP-11. Mốc review của owner và xác nhận merge còn mở.

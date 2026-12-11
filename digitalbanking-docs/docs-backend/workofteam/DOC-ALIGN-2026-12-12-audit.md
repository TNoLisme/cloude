# DOC-ALIGN — rà soát toàn bộ nguồn và sửa conflict tại chỗ

Ngày12/12/2026, Asia/Ho_Chi_Minh. Chỉ đạo: “Kiểm tra lại hết tất cả tài liệu và code, tôi thấy có quá nhiều chỗ còn conflict đấy”. Nguồn ứng dụng: remote main `9c52b055b2070665058eaf2ff04ae88e5e850c2e`; baseline tài liệu trước lượt này `80dbcc66`. Không thay Java/TypeScript/SQL/YAML/workflow, không sửa tài liệu frontend, không push/deploy.

## Phạm vi và cách đọc kết quả

Đã đọc/quét 455 Markdown ngoài frontend (hơn63.000 dòng), kiểm kê633 file source/resource backend và231 file source frontend. Phân loại98 tài liệu ứng viên hiện hành,357 task/report/kế hoạch lịch sử; các quyết định FINAL và tài liệu advisory hiện hành vẫn được đối chiếu dù nằm trong nhóm có ngày/task ID. Đây là kết hợp rà soát nội dung hiện hành với kiểm tra tự động, không tuyên bố đã chứng minh từng câu của mọi report lịch sử hoặc không còn mọi bug trong code.

Report/test evidence cũ giữ số liệu, revision và kết quả gốc. Những chỉ mục mô tả blocker cũ như hiện trạng được sửa; đặc tả/overview/schema/runbook sai được sửa đúng câu, bảng, node ERD hoặc method liên quan. Không thay toàn bộ tài liệu bằng summary. File gốc, chương và ID FR/NFR/AC/CT-API được giữ.

## Conflict đã sửa và nguồn kiểm

| Nhóm | Mâu thuẫn đã xử lý | Nguồn code/bằng chứng |
|---|---|---|
| Migration | Mapping V5 Audit/V7 Transfer/V8 Ledger, file SQL không tồn tại, gateV26 và chuỗi chỉV1–V10 | Hai bảng migration hiện khớp đủ40 filename/thứ tự V1–V40 |
| Customer | CIF/KYC/status giả định, CCCD/contact hash/last4 columns không có, permission CUSTOMER_READ_SELF và API getCustomerView/resolveNotificationDestination giả định | V5/V22/V32, CustomerQuery, CustomerDeliveryContact, CustomerProfileService, StaffCustomerDetailService |
| Limit | GLOBAL/scope_type/scope_id/max_single_amount/daily_amount, reservation ACTIVE và tên limit_reservation không khớp schema | V9/V12/V20/V28, TransferLimits, LimitChanges, JdbcLimitTransferStore; default5M/20M tách trần50M/100M |
| Transfer/Ledger/Fraud | Migration/candidate-only blockers, loại attempt_token/TTL, enum attempt_state, LedgerQuery/FraudEvaluationPort không phải provider hiện hành | V13/V14/V21/V24, TransferCompositionConfiguration, LedgerPosting.findEvidence, FraudEvaluation.evaluateTransfer |
| Audit/retention | hold_id/reason tự do/policy_id/retention_days và checkpoint purge/anchor được mô tả như schema đang chạy | V30: hold_ref UUID, scope/reason_code/version/approvals; policy năm immutable, purge=false; audit_archive_checkpoint |
| Schema chi tiết | Thiếu consent/CSRF/trust expiry/default provenance/canonical payload/purpose/draft/claim fields; nullable/type sai | PostgreSQL16 cô lập sau40 migrations; 289 dòng cột đơn khớp kiểu và nullable; các bảng/view bổ sung có index trong chương4 |
| Audit hash/roadmap | Công thức thiếu dấu phân cách; NOT NULL SQL bị lẫn với application validation; export manifest headers, daily anchor, subject_customer_id và purge function được coi đã có | AuditHashing/AuditController/V10/V17/V30; các phần roadmap giữ chi tiết và ghi rõ chưa có runtime |
| Identity/security | Password bypass OTP, route /fido/assertion/* không có, cap CUSTOMER3/STAFF1 không enforce, keyring rotation được coi đã hoạt động | PasswordLoginService, TrustedDeviceService, SessionAuthenticationFilter, PiiCryptoService/CryptoConfig |
| Admin/Account | Proposal/list/detail/provider thật còn ghi chưa có, staff scope/C3/lookup còn BLOCKED, numeric Limit policy còn mở | ApprovalAdminController, ApprovalStepUpService, LimitPolicy, StaffReadAccess, Account/Customer query và Audit providers |
| Advisory | Architecture/Fraud vẫn ghi v2 monotone/two-pass và binding workerV32 | v4 một COMBINED request, provider-led0.700/0.900, fallback rule, V39 read-time reference; budget4500ms/provider4s |
| Deployment | Nginx/SSM-only AWS, gate migration cũ, thiếu source/provider đã có, nhầm default fraud properties với DB rule policy | ci.yml/cd.yml, compose.yaml, application.yml; S3/CloudFront + ECR/optional SSH EC2; các mẫu VPS giữ đúng phạm vi fallback |
| Chỉ mục/module state | Count30 files/46 errors và checklist còn chờ ghép runtime; report cũ bị dùng làm backlog hiện tại | Common39 Java/48 ErrorCode; provider wiring/BE-INT; counts trong report lịch sử không sửa |

## Gap code/workflow còn hiện hữu

| Mã | Hiện trạng | Giới hạn sử dụng đã ghi trong docs |
|---|---|---|
| CODE-CORS-01 | SecurityFilterChainConfig chưa allow X-Advisory-Capability; FE v4 gửi header này | Direct cross-origin browser preflight bị chặn; same-origin/Vite proxy khác trường hợp này. Chưa sửa behavior code |
| CODE-COOKIE-01 | SessionAuthenticationFilter đọc cứng DB_SESSION trong khi cookie.name là thuộc tính cấu hình | Giữ tên DB_SESSION; chưa tuyên bố tên cookie tùy chỉnh được hỗ trợ (Cloud Runbook RSK-06) |
| OPS-CD-01 | CD là workflow độc lập CI; remote deploy pull latest, không có automatic backup/health/rollback gate | CI xanh không chứng minh CD được gate hoặc release digest cố định; kiểm revision/digest/health thực tại môi trường |

Không dùng số test xanh để đóng browser critical-flow/cloud/hosted-provider/D5/precision-FPR/owner sign-off. Rotation nhiều khóa, external daily anchoring và purge nguồn là phần chưa có runtime; các thiết kế chi tiết được giữ như roadmap.

## Kiểm chứng mới

1. Backend, Java21, từ digitalbanking-backend:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home bash ./gradlew --no-daemon --max-workers=1 clean check --console=plain
```

BUILD SUCCESSFUL trong15m6s; JUnit249 suites,2756 cases:2753 đạt,3 skipped,0 failure/error. Ba skipped là hosted SystemOne opt-in: SystemOneDiagnosticsTest.hostedConfiguredFallbackChainUsesSharedBudget/hostedPrimaryDetailedOutcome và SystemOneSyntheticClientTest.hostedSystemOneScoresFixedSyntheticScenarios. Không gọi provider thật thay cho skip.

2. Sau sửa API docs chạy lại IdentityOpenApiContractTest, AdminOpenApiContractTest, TransferApiContractTest và ErrorContractTest bằng --tests filter. BUILD SUCCESSFUL18s; XML6 suites/43 cases,0 failure/error/skip. Full-check XML được giữ local tại /tmp/cloude-full-doc-code-check-results; log tại /tmp/cloude-full-doc-code-audit-check.log.

3. Frontend kiểm tra chỉ đọc, Node22.14.0/pnpm10.34.9:

```sh
pnpm --config.use-node-version=22.14.0 install --frozen-lockfile
pnpm --config.use-node-version=22.14.0 check
```

Lint/typecheck/api:check/format:check/test/build đạt;65 test files đạt,2 skipped;452 cases đạt,2 live cases skipped. Build có cảnh báo chunk>500kB; không sửa bundle trong task docs. Không đổi lockfile, code hoặc docs frontend. Log local /tmp/cloude-fe-doc-code-check.log.

4. Áp dụng40 SQL migrations lên PostgreSQL16-alpine disposable, không public port/network, rồi truy vấn information_schema/pg_constraint:37 BASE TABLE,5 VIEW,458 cột kể cả view. Container đã xóa sau kiểm; không đụng shared/cloud DB. Đối chiếu controller annotations với YAML:53/53 operations, không thiếu/thừa method/path (chuẩn hóa tên path parameter); OpenAPI1.9.0/48 ErrorCode.

5. Kiểm file/diff: không xóa file baseline; không thay code/frontend/YAML/workflows; các ID FR/NFR/AC/CT-API có trước được giữ. Hai manifest migration khớp tên/thứ tự SQL thật;289 dòng schema cột đơn khớp type/nullable với catalog mới. Các link Markdown nội bộ trong nhóm tài liệu hiện hành đã quét có target tồn tại; đây không phải browser/link-network hoặc kiểm mọi anchor trong report cũ. git diff --check đạt.

Các lệnh ban đầu chưa chạy được đã được sửa trước kiểm: pnpm không nhận --use-node-version, dùng --config.use-node-version; lần dựng PostgreSQL đầu bắt nhầm readiness của init server, đã đổi chờ TCP127.0.0.1 và áp dụng lại đủ40 migrations thành công. Không ghi các lần này là PASS.


## Trạng thái Git và giới hạn đối chiếu remote

Lượt này sửa46 Markdown hiện có và thêm report này; trước commit, mọi thay đổi tracked đều là docs ngoài frontend. Không xóa file baseline; mỗi file sửa giữ ít nhất95% số dòng, mã FR/NFR/AC/CT-API giữ nguyên;350 relative Markdown links trong phần thay đổi có target tồn tại. File untracked và stash local của người dùng không đưa vào commit.

Code đang đối chiếu vẫn byte-identical với9c52b055; không suy docs commit là phiên bản code mới. Đã thử xác nhận lại SHA remote cuối lượt: git ls-remote origin refs/heads/main bị Permission denied(publickey); gh api cũng chưa có đăng nhập/GH_TOKEN. Vì vậy không tuyên bố đã xác nhận lại remote mới nhất trong lượt này, không push/deploy. Baseline9c52b055 là SHA remote đã chốt ở lượt trước và source local đang kiểm.

# DOC-ALIGN — sửa trực tiếp nội dung mâu thuẫn

Ngày12/12/2026, Asia/Ho_Chi_Minh. Baseline docs trước lượt này b6819b40; code đối chiếu9c52b055, không đổi behavior/SQL/YAML/workflow hoặc frontend. File untracked/stash người dùng không đưa vào commit.

## Chỉ đạo và điều chỉnh cách làm

Người dùng yêu cầu sửa hết conflict, không giữ ERD hoặc nội dung sai để bảo toàn cấu trúc/số dòng. Phạm vi gồm toàn bộ tài liệu hiện hành ngoài frontend. Không đặt ngưỡng giữ95% số dòng hoặc giữ nguyên hình/bảng như tiêu chí hoàn thành. Các ghi nhận trước đã gán sai yêu cầu “giữ ERD”; DECISIONS đã sửa cách diễn giải và giữ nguyên lời người dùng.

Lượt này sửa ngay phần chính, không chỉ thêm disclaimer cuối tài liệu. Đoạn đúng giữ lại; đoạn SQL/diagram/mô tả sai được chỉnh hoặc thay bằng flow/data model thực. Các chứng cứ lịch sử vẫn là quan sát ở revision gốc, không đổi số test cũ thành số mới.

## Nội dung đã sửa

| Phần | Thay đổi thực tế |
|---|---|
| Database ERDs và bảng quan hệ | Đối chiếu37 bảng/70 FK thật, gồm composite FK, PK/unique, nullable, đúng0..1/0..N; domain diagrams bổ sung các bảng tích hợp/default/trust/retention/advisory còn thiếu. ERD root vốn đủ37 bảng/70 FK được giữ các quan hệ đúng và chỉ sửa cú pháp NUMERIC gây parse lỗi; SRS sửa optional Account Limit và idempotency cardinality |
| Schema chi tiết | Cập nhật toàn bộ42 table/view schemas,458 cột: type/precision/key/null/default/CHECK đúng catalog; gộp2 row recovery metadata trùng; bảng khóa70 FK và index catalog142 index theo source, không chỉ đối chiếu289 cột đơn như lượt trước |
| Business/use case | BRD/SRS bỏ step-up FIDO/raw passcode, password bypass OTP, automatic trusted flag sau OTP, bù trừ/FAILED khi outcome chưa rõ; đúng rollback/fence/evidence/manual và SMS-only release scope |
| API examples và policy | Sửa7 nhóm lỗi schema/semantics: methods OTP trong428, WebAuthn UV required/TTL30s, base64url, role payload không gán CUSTOMER+OPERATIONS, replay có account refs, trần Limit đã enforce và503 thiếu config, metadata53 operations; PASSCODE/FIDO step-up là negative409 case |
| Audit/retention | Thay các bảng/cột/DDL không có trong main, fake query methods trên AuditModuleApi, role/function purge và source-delete instructions; đúng copy-only V30/archive witness, hold block-all, C2 cùng checkpoint, metrics thật và các job thực sự được đăng ký |
| Audit export | CSV16 cột, JSONL summary, bounded memory/max10000/read pages100, C2 trước trả file; bỏ giả định17 cột/full detail export/signed X-Audit manifest/stream DB1000 row |
| Architecture/configuration | Sửa topology AWS S3/CloudFront/ECR/EC2/RDS và ranh giới opt-in; WebAuthn native không phải simulator RPC, Fraud T2 in-process; bỏ module dependency Ledger→Account/Notification→Audit giả định và tên thư viện Bucket4j không dùng |
| Modules contract và provider readiness | Sửa trực tiếp các đoạn còn ghi thiếu Account/Limit/Audit/SMS/resend/Customer mapping; đúng native enrollment, V22 resend, staff single-bank exact-ID scope và404 khi customer không tồn tại; không dùng blocker snapshot cũ làm contract hiện hành |
| Locking và runbook | Audit writer dùng hằng AuditChain.CHAIN_LOCK_KEY=4707744067222718542, không hash chuỗi audit:chain; HTTP claim/Recovery dùng SKIP LOCKED sau guard và fence, approval dùng FOR UPDATE chờ; bỏ lệnh chạy AuditVerificationJob/metrics không có emitter khỏi runbook |
| Transaction/state diagrams | Money update thuộc Account, ledger posting thuộc Ledger, enqueue JOIN T2, dispatch ngoài TX sau commit, C1/C2 cuối, rollback/unknown outcome không báo terminal; method signatures trong overview khớp provider |
| Security/test plan/timeline | FIDO/Yubico runtime không chỉ hook; CSRF column V2 NOT NULL, COSE TEXT/userHandle VARCHAR86; test AC-002/003 đúng native/legacy/password+OTP; terminology milestone đồng bộ |
| SVG và HTML container | Sửa topology/nhãn/cạnh thật trong cả hai file, không giữ hình Nginx/simulator cũ; screenshot headless Chrome kiểm chữ/box/arrow, đã sửa scraper phải gọi backend Actuator thay vì DB |

## Kiểm chứng mới, phạm vi cụ thể

- Dựng PostgreSQL16-alpine disposable network-none, không publish port; apply40 migration SQL cùng role banking_app/migrator. Catalog:37 business tables,5 views,458 columns,70 FK,142 indexes,14 user triggers. Không gồm Flyway metadata vì script apply DDL trực tiếp; CanonicalMigrationChain test kiểm Flyway thật riêng. Container đã xóa.
- Đối chiếu toàn bộ458 dòng cột schema với catalog, cả type/precision/key/nullable/default/CHECK;70 FK trong quan hệ và ERD tổng thể khớp, mọi node/field của domain diagrams có thật. Root diagram37 tables/70 FK và109 field declarations đều hợp lệ theo schema.
- Mermaid11.12.2 parse71 khối ngoài docs frontend, evidence/report/tasks, integration evidence và docs-draft lưu trữ:71 đạt,0 lỗi. Đã sửa semicolon trong sequence/state labels và NUMERIC(19,2) không hợp grammar ER attribute.
-44 JSON examples API parse được;43 ví dụ request/response/payload có mapping tới OpenAPI1.9.0 pass JSON Schema2020-12 và format checks. Ví dụ còn lại là canonical hash payload nội bộ, không gán nhầm request schema. Các field/generation/phase còn phải tuân guard nghiệp vụ; schema pass không chứng minh signature hoặc provider real success.
- Render SVG/HTML bằng headless Chrome profile riêng, xem ảnh /tmp/cloude-container-current.png. Đây chỉ là kiểm artifact tài liệu, không phải app/browser E2E hoặc AWS verification.

Backend chạy mới, từ digitalbanking-backend với Java21:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home bash ./gradlew --no-daemon --max-workers=1 test --tests '*ErrorContractTest' --tests '*IdentityOpenApiContractTest' --tests '*AdminOpenApiContractTest' --tests '*TransferApiContractTest' --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest' --tests '*RetentionLifecyclePostgreSqlIntegrationTest' --tests '*AuditQueryContractTest' --tests '*AuditQueryServiceTest' --console=plain
```

BUILD SUCCESSFUL45s; JUnit10 suites/65 tests,0 failure/error/skip. Không ghi đây là full regression/hosted provider/browser/money-flow cloud/D5. Full checks của lượt trước giữ đúng report trước, không cộng/chuyển thành kết quả mới.

Lượt kiểm thêm cho locking/OTP, cùng thư mục/Java:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home bash ./gradlew --no-daemon --max-workers=1 test --tests '*AdminConcurrencyPostgreSqlIntegrationTest' --tests '*TransferSettlementCandidatePostgresTest' --tests '*OtpDeliveryPostgreSqlIntegrationTest' --tests '*OtpChallengePostgreSqlIntegrationTest' --console=plain
```

BUILD SUCCESSFUL 1m30s; JUnit 6 suites/78 tests,0 failure/error/skip (gồm architecture checks do Gradle bổ sung). Hai lượt có suite trùng; không cộng thành143 test khác nhau. Summary lượt đầu/lượt sau giữ tại /tmp/cloude-first-semantic-test-summary.json và /tmp/cloude-second-semantic-test-summary.json; log lượt sau /tmp/cloude-doc-correction-lock-otp-tests.log.

Kiểm diff cuối:30 file tài liệu/diagram hiện hữu được sửa và báo cáo này được thêm;0 file baseline bị xóa. Không có link local mới hỏng trong Markdown sửa, không mất ID FR/NFR/AC/CT-API. Source app, FE kể cả docs, OpenAPI YAML và workflow không đổi so với9c52b055; backend README từ lượt trước là tài liệu, không được tính là code mutation. Working tree trước commit có các sửa docs này trên main và file untracked của người dùng; sau commit chỉ để lại các file untracked đó. Không stage hoặc sửa stash người dùng.

Local verification outputs: /tmp/cloude-current-model-verification.json, /tmp/cloude-mermaid-validation.json, /tmp/cloude-api-examples.json và /tmp/cloude-doc-correction-semantic-tests.log. Các script kiểm chứng nằm /tmp, không thêm inventory/code phát sinh vào repo. Không push/deploy hoặc xác nhận SHA remote mới khi authentication chưa có.

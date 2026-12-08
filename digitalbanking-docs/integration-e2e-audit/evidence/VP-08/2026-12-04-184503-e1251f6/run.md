# VP-08 — Đồng thời, ledger và rollback

**Kết quả: kiểm chứng VP-08 đạt, chờ review tích hợp.** Bộ cuối183/183 Pass; năm vòng stress độc lập30/30 mỗi vòng; lượt đo bổ sung30/30. Không có Fail/Error/Skip, không sửa production code. Người chạy Codex ngày04/12/2026 Asia/Ho_Chi_Minh.


## Định danh bản chạy

Baseline `audit-E2E@e1251f6` (SHA đầy đủ trong [manifest](manifest.json)); worktree sạch lúc nhận task. Remote đã fetch vẫn `0a41ee5`, commit VP-07 local được giữ. Test/runner/helper mới là delta của baseline, đã lưu tại commit `d11277576ae7e34a75119f7a721c0a98291597b4` sau kiểm tra với source hash không đổi; source hashes trước/sau sửa probe trong manifest và [pre-profile-source](pre-profile-source.json). Production Java/resources/migrations, build.gradle và FE không đổi. JAR hash cuối và image ID PostgreSQL ở manifest; không giả gán binary hash này cho từng lượt cũ.

JavaTemurin21.0.1, Gradle8.14.3, Docker29.5.3, PostgreSQL16/Testcontainers, profile test. DB/transaction độc lập, dữ liệu synthetic; không reset stack chung. Timezone nghiệp vụ Asia/Ho_Chi_Minh, DB UTC. T2 fixture giữ Hikari maximum24/minimumIdle0, step-up11M/50M, limit40M/lệnh90M/ngày đã có trong baseline; stress dùng amount100k và số dư1M/2M. Không lấy fixture làm policy sản phẩm. Runtime lock timeout2000ms/statement timeout5000ms giữ nguyên. Lệnh macOS có caffeinate guard theo VP-02.

## Phạm vi

AC-007–013/034, NFR-009–012; E2E-TRF-05A/C, D1–D3. Không mở rộng sang D5, process restart VP-09 hoặc full release gate VP-25. Browser không phải tầng chứng minh khóa/rollback/atomicity; các ca này chạy provider thật trên PostgreSQL16 qua transaction độc lập và đọc lại bằng observer connection.

Nguồn: Test plan §§3.2/5/7.2–7.4; Modules contract §§4/7/9/10/11; design/02; Ledger BE-LED-03; VP-02 và audit nhóm03. Không phát sinh contract hoặc quyết định nghiệp vụ mới.

## Ma trận yêu cầu

| Nhóm | Kỳ vọng / kiểm chứng |
|---|---|
| T-CON-01/02, INT06-03 | 20 executor với barrier, funded10/20. Giữ phân bố 10 COMPLETED/10 FAILED hoặc20/0, source0, số dư hai cột và destination đúng, không âm. Mỗi terminal có đúng idempotency/reservation/usage/audit/outbox. |
| T-CON-03/04 | A→B, B→A và cặp độc lập cùng chạy; không deadlock; số dư cuối và ledger đúng từng account. |
| Shared customer daily | Hai account nguồn cùng customer tranh cap4000 với hai lệnh2000 và2000,01; đúng một COMPLETED, một FAILED, usage count1. |
| D2 | 10 HTTP duplicate cùng key/body và duplicate executor + HTTP retry; một intent/effect, 409 Retry-After khi đang xử lý, replay exact201. VP-07 giữ phạm vi actor/hash/422 riêng. |
| Credit savepoint usable | Credit trả0 sau debit; money rollback về savepoint, FAILED PROCESSING_ERROR có audit/outbox, không ledger/usage effect. |
| T2 abort | Mười điểm fault: sau debit; sau cả credit trước movement witness; sau insert ledger1/2; duplicate/readback; usage; terminal; outbox; C1. Toàn money/ledger/usage rollback, PENDING còn từT1, retry409 không tự chạy T2. |
| C2/C1 và Tfail | Fault giữa C2, C1 sau C2 và BLOCK; chain/flag/money rollback. Credit SQL abort: Tfail chỉ sau rollback xác nhận và fence bền; nếu Tfail audit lỗi thì không tự terminal. |
| Commit chưa rõ | Mất ACK sau commit: đọc receipt bền và replay, không post lại. Mất connection trước commit: MANUAL/PENDING không đoán FAILED/COMPLETED. |
| Ledger pair | Kiểm seq/type/account/amount/currency/correlation; balanceAfter khớp immutable Account movement. Provider reject duplicate/partial/mismatch, rollback kể cả caller catch rồi cố commit. |
| Immutability/JOIN | Production chain chặn đổi terminal status/amount/accounts và sửa/xóa ledger; receipt không đổi. Ledger MANDATORY qua Spring proxy không commit riêng. ArchUnit không được bỏ qua. |

## Mức chứng minh

T2 dùng canonical FlywayV26 và provider Account/Ledger/Limit/Fraud/Audit/Notification thật, seam lỗi chỉ trong test. LedgerPosting component dùng candidate schema và fault store/projection để mô phỏng corruption bị schema chặn; không gán component fixture thành toàn money path. Composition bootstrap được kiểm riêng với provider thật.

Các ca recovery trong JVM/TX không thay process restart thật, giữ VP-09. Không sửa timeout/pool hoặc production config; Hikari24, fixture step-up11M/50M đã có từ baseline. Fixture amount100k cho stress không đổi policy sản phẩm.

## Kết quả và artifact

| Lượt | Kết quả | Bằng chứng |
|---|---|---|
| Baseline trước khi thêm test |130/130 Pass, exit0 |[summary](baseline/summary.json), [JUnit](baseline/junit/) |
| Sau thêm assertion/fault/immutability |181/181 Pass, exit0 |[summary](final/summary.json), [snapshot](final/snapshots/) |
| Stress vòng1 |30/30 Pass, exit0 |[summary](stress-01/summary.json), [JUnit](stress-01/junit/), [snapshot](stress-01/snapshots/) |
| Stress vòng2 |30/30 Pass, exit0 |[summary](stress-02/summary.json), [JUnit](stress-02/junit/), [snapshot](stress-02/snapshots/) |
| Stress vòng3 |30/30 Pass, exit0 |[summary](stress-03/summary.json), [JUnit](stress-03/junit/), [snapshot](stress-03/snapshots/) |
| Stress vòng4 |30/30 Pass, exit0 |[summary](stress-04/summary.json), [JUnit](stress-04/junit/), [snapshot](stress-04/snapshots/) |
| Stress vòng5 |30/30 Pass, exit0 |[summary](stress-05/summary.json), [JUnit](stress-05/junit/), [snapshot](stress-05/snapshots/) |
| Sau sửa quyền đọc statistics của probe, thêm composition bootstrap |183/183 Pass, exit0 |[summary](profiling-validation/final/summary.json), [JUnit](profiling-validation/final/junit/), [snapshot](profiling-validation/final/snapshots/) |
| Lượt đo bổ sung, cùng sáu vector stress |30/30 Pass, exit0 |[summary](profiling-validation/diagnostic/summary.json), [snapshot](profiling-validation/diagnostic/snapshots/) |

Bộ cuối gồm T2 **69**, TransferLimit **13**, LedgerPosting PostgreSQL **29**, Ledger contracts **34**, migration candidate **12**, composition bootstrap **2**, ba architecture suites **24**. Sáu vector T2 mỗi vòng stress: funded10/20 (hai tham số), hai chiều/cặp độc lập, daily shared budget, 10 duplicate HTTP và duplicate executor. Mọi vòng đều chạy `--rerun-tasks`, không có kết quả Gradle up-to-date dùng thay vòng mới. [Đối chiếu lại snapshot](stress-invariants.json) và [metrics](metrics.json) giữ dữ liệu từng vector; không lấy tỷ lệ trung bình che vòng lỗi.

## Phân loại timeout và sửa probe

- M5 run-06 từng Fail55P03 tại customer advisory lock trong T2 sau claim; audit nhóm03 đã có một lượt không tái hiện. VP-08 giữ nguyên kỳ vọng funded10/20 và timeout, không đổi PENDING thành terminal hoặc dùng worker recovery để làm stress xanh.
- Năm vòng stress mới và lượt đo bổ sung không có exception SQLSTATE ở worker. Pool có waiter tức thời lúc minimumIdle0 mở thêm connection; không có pool/SQL timeout trong các ca này. Tuổi transaction đo được bao gồm thời gian chờ và xử lý, không phải thời gian giữ lock chính xác. Lấy mẫu50ms có thể bỏ qua lock ngắn; đây không phải benchmarkD5.
- Probe ban đầu dùng observer migrator, chỉ thấy pg_blocking_pids/pool/outcome nhưng không thấy state/xact_start của banking_app. [Kiểm quyền chỉ đọc](observer-visibility.json) xác nhận superuser test có pg_read_all_stats, migrator không có. Các giá trị age0/state null của lượt đầu là dữ liệu **không quan sát được**, không được diễn giải là không chờ khóa. Giữ nguyên artifact cũ và source hash.
- Sửa test helper để lấy thêm connection chẩn đoán bằng credentials của Testcontainers, chỉ thực hiện SELECT; kiểm quyền statistics trước khi đo. Không đổi role/quyền ứng dụng hay migrator, không sửa transaction tiền. Chạy lại183ca và một lượt sáu vector30ca sau sửa, thấy active/idle/idle-in-transaction, advisory wait và WALSync. Đây là lỗi observability của test, không phải lỗi money path.

| Vector lượt đo cuối | Worker chậm nhất (ms) | Tuổi transaction chờ lớn nhất được lấy mẫu (ms) | Pool active / waiter peak | SQLSTATE worker |
|---|---:|---:|---|---|
| funded-10 | 769 | 471 | 17 / 8 | Không |
| funded-20 | 915 | 753 | 20 / 1 | Không |

Ca timeout cố ý `TransferLimitPostgreSqlIntegrationTest.lockTimeoutRollsBackTheWaitingTransactionAndGuardIsReusable` giữ guard bằng connection riêng, hạ deadline **chỉ trong transaction fault fixture** xuống100ms, kiểm root SQLException55P03, rollback business probe và dùng lại guard thành công. Ca account lock timeout của T2 giữ deadline runtime và kiểm PENDING/không money effect. Phân biệt các lỗi chủ động này với stress tự nhiên. Không đủ trace cũ để khẳng định nguyên nhân hiệu năng của run-06; nếu tái xuất hiện, dùng chẩn đoán mới và giữ Fail, không thay assertion/timeout.

## Lệnh tái lập

[Runner và hướng dẫn](<../../../vu phuong/qa/vp08/README.md>). Mỗi summary lưu command chính xác, exit, elapsed, tên/time/status test và hash XML/log gốc. Từ backend, các lệnh Gradle có tiền tố:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home \
DOCKER_HOST=unix:///Users/dllv/.docker/run/docker.sock \
caffeinate -i bash ./gradlew --offline --no-daemon --max-workers=1 test --rerun-tasks
```

Baseline chọn T2/TransferLimit/LedgerPosting và ModuleBoundary/AuditBoundary/TransferBoundary. Bộ cuối thêm `*ledger.contract.*`, `*TransferCandidateMigrationPostgresTest`, `*TransferCompositionPostgreSqlIntegrationTest`. Stress chọn sáu vector trên với ba suite architecture; command đầy đủ trong từng summary. Thư mục evidence mới, không ghi đè vòng trước. Raw Gradle/MVC log chỉ ở private/tmp; JUnit lưu đã bỏ stdout/stderr/properties và nội dung failure nhạy cảm, giữ type/stack/hash gốc. Không ghi password/OTP/session/CSRF/raw key/full account vào báo cáo.

## Review và bàn giao

Self-review correctness/readability/architecture/security/performance không có phát hiện chặn phạm vi. Probe/helper/fault hook đều chỉ trong test, không thêm endpoint/dependency hoặc thay rule ArchUnit. Các fault mới tiêm bằng trigger test-only được tháo trong finally; snapshots đọc từ connection độc lập sau transaction. PostgreSQL lifecycle do Testcontainers dọn, không tác động volume QA khác.

Task/index và README Transfer/Ledger được cập nhật. Không phát sinh lựa chọn nghiệp vụ/dependency chưa có contract nên không đổi DECISIONS hoặc Modules contract. **Chờ review tích hợp của owner**, chưa có sign-off/merge/push. VP-09 vẫn phải chứng minh restart tiến trình thật; VP-25 chạy full gate; D5/HTTPS/DR không nằm trong claim này. Trạng thái các task khác giữ nguyên.

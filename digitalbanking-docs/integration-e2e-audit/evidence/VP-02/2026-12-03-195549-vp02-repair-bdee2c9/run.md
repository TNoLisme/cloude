# VP-02 — Sửa blocker và khôi phục gate BE

- Ngày chạy: 03/12/2026, Asia/Ho_Chi_Minh; người thực hiện: Codex theo yêu cầu trực tiếp trong chat.
- Trạng thái: **Hoàn thành phạm vi VP-02; full gate BE 2.439/2.439 Pass,0 Fail/Error/Skip**. Các lượt thất bại và kết quả điều tra lịch sử được giữ nguyên bên dưới.
- Baseline: `audit-E2E@bdee2c9d2a06868bf8ed817a38d4382f283d3a70`, working tree gồm policy/task pack/QA VP-01 và fixture VP-02 từ các lượt trước. [Manifest trước sửa](baseline.json), [hash input BE](source-manifest.json).
- Quyền thực hiện: người điều hành yêu cầu sửa cả module phụ thuộc cho tới khi hết blocker, kiểm lại BE, ghi kết quả trong `vu phuong`, commit và push nhánh hiện tại. [DEC-VP02-001](../../../../../DECISIONS.md).
- Môi trường: Java21, PostgreSQL16 Testcontainers disposable, profile test; runtime `banking_app`/migration `banking_migrator` ở các suite ứng dụng tương ứng. Không dùng/reset DB QA VP-01 hoặc DB chung. Browser không áp dụng cho sửa wiring và lỗi BE này.

## Nguồn và phạm vi

Đọc AGENTS.md, VP-02 và kết quả fixture trước đó; quy trình trong `vu phuong`; BE architecture/conventions; Modules contract §9/§11.3, API contracts và DEC-TRF-011; Ledger provider/config và transaction T2; Transfer runtime/application bootstrap và boundary rules; Identity challenge lifecycle, dispatcher/repository CAS, Device MFA, BE-ID-IMP-05/06; Admin maker–checker integration, step-up, HTTP metadata và failure trước đó. Không có provider mới cần mock hoặc quyết định nghiệp vụ chưa rõ để tự suy đoán.

Phạm vi sửa gồm VP02-F01 (boundary), F02 (OTP error mapping), F03 (điều tra/hardening transport kiểm Admin), giữ sửa fixture migration/Limit/Common của lượt trước. Không đổi policy runtime Limit/Fraud của VP-10/11/16; các giá trị đã chốt trong tài liệu vẫn phải triển khai/kiểm riêng. Đây là gate BE, chưa phải nghiệm thu toàn bộ FE–BE, D5, HTTPS hay release production.

## Nguyên nhân và thay đổi

1. **Transfer–Ledger:** `TransferRuntimeConfiguration` trong module Transfer import `ledger.config.LedgerPostingConfiguration`, vi phạm public API boundary thật. Chuyển import provider vào application composition root `banking.bootstrap.TransferCompositionConfiguration`, cùng cờ `app.transfer.enabled`. Transfer chỉ gọi `ledger.api`. Không nới ArchUnit. Test bootstrap PostgreSQL kiểm duy nhất một provider, một orchestrator, proxy thật và gọi Ledger ngoài transaction bị `IllegalTransactionStateException`; cờ tắt không bật Transfer/Ledger. Provider, SQL, quyền và MANDATORY/T2 không đổi.
2. **OTP 409/503:** dispatcher dùng verifier-fenced `cancelUnacknowledged` để invalidate generation chưa ACK thành CANCELLED. Verify gộp CANCELLED với VERIFIED nên trả generic409, làm mất lỗi dispatch503. Tách OTP verify CANCELLED về `OTP_DISPATCH_FAILED`, gồm reread sau CAS thất bại ở cả mã đúng/sai. Ownership/purpose/method, expiry/lock, buffer wipe và no-session/no-proof giữ nguyên. VERIFIED replay và consume CANCELLED vẫn409. Không revive state hoặc thêm lifecycle hủy thủ công. Expectation unit/provider cũ về verify CANCELLED được đồng bộ theo DEC-TRF-011; HTTP regression gốc expected503 giữ nguyên.
3. **Admin timeout:** dựng lại source từ HEAD + patch cũ, khớp hash input lịch sử, xác nhận stack line188 là xin **secondProof**, trước barrier hai checker; chữ firstProof trong báo cáo trước chưa chính xác. [Đối chiếu source](admin-stack-source.json). Completed HTTP có khoảng trống29,598s từ19:32:22,383 tới19:32:51,981 trong khi server latency báo1398ms; tổng lượt chạy chênh wall/monotonic134,709s. [Power log đã lọc](admin-power-events.json) ghi Idle Sleep19:32:20, Wake19:32:22 và DarkWake19:32:51; có thêm sleep/wake trong phần còn lại của lượt. [Timeline](admin-timeline.json) hỗ trợ suy luận máy ngủ gây gián đoạn môi trường/deadline. Không có start/correlation phía client lúc đó nên chưa chứng minh tuyệt đối từng request hoặc quy lỗi deadlock/maker–checker. Harness đổi từ HttpClient tạo/đóng từng request sang một client không cookie jar, connect timeout5s và request timeout20s giữ nguyên. Thêm correlation/route/elapsed và thống kê theo allowlist, không log credential/OTP/body; không tắt limiter. Runner macOS thêm `caffeinate -i` trong phạm vi tiến trình; full gate đang chạy được gắn guard theo PID sau khi phát hiện power log ([metadata](current-gate-idle-sleep-guard.json)). Không đổi cấu hình sleep lâu dài. Năm vòng độc lập sau hardening transport không tái hiện; không khẳng định transport churn là nguyên nhân đã được chứng minh.

Fixture trước đó vẫn dùng exact canonical resource/history/current/pending/checksum, ba negative PostgreSQL case, maker Limit riêng tránh bootstrap và hai WebMvc slice cô lập đúng phạm vi. Không sửa26 migration SQL đã phát hành.

**Fixture mới phát hiện ở full check:** test metric Notification bỏ qua kết quả `processBatch(1)` và giả định counter đã tồn tại. Worker hợp lệ trả0 khi chưa có row đến hạn; counter chỉ đăng ký khi claim được row. Enqueue đặt `nextRetryAt=Instant.now()` theo JVM, claim kiểm `clock_timestamp()` theo DB, nên một poll không bảo đảm đủ điều kiện. Không có timestamp row trước poll trong lượt full lỗi để định lượng clock skew lịch sử. Ca dùng fixture tương lai đã commit tái hiện đúng MeterNotFoundException; sửa test để điều khiển eligibility theo DB clock trong transaction: tương lai không claim/gửi/metric, đưa về quá khứ claim đúng1, giữ counter1 và kiểm không có tag identifier. Không đổi worker, retry/backoff, gateway hoặc metric production. SQL fixture phải commit vì pool auto-commit=false; thử nghiệm tương lai đầu tiên ngoài TX bị rollback và không tái hiện, được giữ nguyên để phân biệt với ca đỏ hợp lệ sau đó.

Lượt full tiếp theo phát hiện cùng điều kiện readiness ở context và direct-deliver guard (claim0). Chuẩn hóa14 nơi enqueue fixture cần chạy ngay qua `enqueueDue` và một fixture probe trong T2: đặt initial schedule bằng DB clock trong transaction, giữ nguyên các thời điểm retry/lease do từng ca cố ý điều khiển. Direct claim của guard cũng commit qua TransactionTemplate. Rà soát thấy ca `t2RollbackLeavesZeroNotificationRows` có body nhưng thiếu `@Test` từ baseline; khôi phục đăng ký. Ca T3 isolation thêm assert phải thật sự claim1 trước khi kiểm probe không đổi; probe này chưa tự chứng minh tiền/ledger E2E. Không nới assertion hoặc sửa production để bỏ điều kiện đến hạn. Lặp toàn nhóm trên5 DB/JVM mới rồi mới chạy full gate tiếp theo.

Full sau đó đã qua Notification16/16 nhưng dừng class JPA candidate vì SQLState08001/EOF tại `DriverManagerDataSource.getConnection`, trước migration. Rerun chưa sửa30/30 không đủ để kết luận đã xử lý. Đọc BE-TRF-02/candidate evidence, TransferCandidateFlyway và mã nguồn Flyway11.7.2 (`JdbcUtils.openConnection`, `FluentConfiguration`): retry mặc định0; connectRetries chỉ bao quanh việc lấy connection, không chạy lại statement nghiệp vụ. Bổ sung3 retry, khoảng chờ tối đa1s trong helper **test-only** dùng bởi ba suite candidate. Tiêm một SQLTransientConnectionException08001/EOF đầu tiên: cấu hình cũ Fail khởi tạo, cấu hình mới chạy đủ8 JPA +22 ArchUnit; fault được gỡ và hash class khôi phục. Không có log server/container lịch sử đủ để quy nguyên nhân TCP cụ thể; không khẳng định TLS sai hoặc đổi runtime datasource. Candidate vẫn có Account stand-in theo contract, không thay bằng chứng provider thật của Transfer T2/Ledger. [Fault proof](pg-startup-experiment.json).

## Kiểm chứng

[Runner](run-tests.py) ghi exact command, thời gian/exit code, test input hashes và JUnit từng phase; dùng `--rerun-tasks`, một worker, không bỏ architecture bằng init script. JUnit bỏ system-out/system-err; chỉ giữ diagnostic Admin allowlist trong summary. Không cộng các phase thành số test duy nhất vì có phần trùng.

| Phase | Kết quả thực tế | Artifact |
|---|---|---|
| blockers-before | Exit1;25 ca,23 Pass/2 Fail/0 Error/Skip; tái hiện đúng boundary và OTP expected503/actual409 | [summary](blockers-before/summary.json), [JUnit](blockers-before/junit/), [log](blockers-before/gradle.log) |
| blockers-after | Exit0;134/134 Pass,0 Fail/Error/Skip; toàn Device MFA, OTP service/persistence/delivery, boundary/bootstrap và22 ArchUnit | [summary](blockers-after/summary.json), [JUnit](blockers-after/junit/), [log](blockers-after/gradle.log) |
| admin-race-01…05 | Mỗi vòng24/24 Pass,0 Fail/Error/Skip, DB/JVM mới:2 race role/limit +22 ArchUnit; tổng90 HTTP request,0 timeout; max897ms, clock-gap tối đa1ms | [tổng hợp](admin-repeats.json), từng folder phase chứa JUnit/log/command |
| backend-check | Exit1;2.438 ca,2.437 Pass/1 Fail/0 Error/Skip,917,79s. Hai blocker gốc đã qua; Admin30/30,220 request/0 timeout/max371ms/clock-gap1ms. Fail mới ở fixture metric Notification thiếu counter sau một poll | [summary](backend-check/summary.json), [JUnit](backend-check/junit/), [log](backend-check/gradle.log) |
| notification-before | Rerun ca metric chưa sửa đạt23/23 (1 ca +22 ArchUnit); không coi rerun này là sửa gián đoạn | [summary](notification-before/summary.json) |
| notification-future-before | Exit0;23/23, chưa tái hiện vì UPDATE fixture ngoài TX bị rollback bởi pool auto-commit=false; không dùng làm bằng chứng sửa lỗi | [summary](notification-future-before/summary.json) |
| notification-future-committed | Exit1;23 ca,22 Pass/1 Fail/0 Error/Skip; fixture tương lai commit thật, worker trả0 và assertion counter cũ tái hiện đúng MeterNotFoundException | [summary](notification-future-committed/summary.json), [fixture patch](notification-future-committed/future-fixture.patch) |
| notification-after | Exit0;38/38 Pass,0 Fail/Error/Skip:15 ca PostgreSQL outbox,1 unit metric và22 ArchUnit; ca metric kiểm cả future/due với fixture đã commit. Lượt này trước sửa readiness toàn nhóm | [summary](notification-after/summary.json), [JUnit](notification-after/junit/), [log](notification-after/gradle.log) |
| otp-cas-mutant | Exit1 có chủ đích;23 ca,22 Pass/1 Fail/0 Error/Skip. Bỏ CANCELLED ở nhánh CAS mã đúng làm regression mới bắt đúng expected OTP_DISPATCH_FAILED/actual INVALID_STATE_TRANSITION; source được khôi phục byte-for-byte | [summary](otp-cas-mutant/summary.json), [mutation patch](otp-cas-mutant/mutation.patch), [hash khôi phục](mutation.json) |
| otp-restored | Exit0;58/58 Pass,0 Fail/Error/Skip:36 OTP service +22 ArchUnit, sau khi khôi phục source | [summary](otp-restored/summary.json), [JUnit](otp-restored/junit/) |
| backend-check-final | Exit1;2.438 ca,2.436 Pass/2 Fail/0 Error/Skip,855,87s. Hai ca Notification khác cùng fixture chưa sẵn sàng: context expected1/actual0 và guard claim expected1/actual0. Admin30/30,220 HTTP request/0 timeout/max253ms/clock-gap1ms | [summary](backend-check-final/summary.json), [JUnit](backend-check-final/junit/), [log](backend-check-final/gradle.log) |
| notification-due-01…05 | Mỗi vòng39/39 Pass,0 Fail/Error/Skip trên DB/JVM mới:16 PostgreSQL outbox,1 unit metric và22 ArchUnit | [Tổng hợp](notification-repeats.json), JUnit/log/command trong từng phase |
| backend-check-complete | Exit1;2.432 ca,2.431 Pass/1 Fail/0 Error/Skip,854,16s. Notification16/16 đã qua; một initializationError TransferJpaCandidate do SQLState08001/EOF khi mở kết nối Flyway,8 ca của class chưa chạy; vì vậy tổng giảm7 so với2439 dự kiến | [summary](backend-check-complete/summary.json), [JUnit](backend-check-complete/junit/), [log](backend-check-complete/gradle.log) |
| transfer-jpa-before | Rerun chưa sửa đạt30/30 (8 JPA +22 ArchUnit); không coi rerun là xử lý readiness | [summary](transfer-jpa-before/summary.json) |
| transfer-jpa-connect-before | Tiêm một EOF mở connection đầu tiên: Exit1;23 ca,22 Pass/1 initialization Fail,8 JPA chưa chạy | [summary](transfer-jpa-connect-before/summary.json), [fault patch](transfer-jpa-connect-before/fault.patch) |
| transfer-jpa-connect-after | Giữ cùng fault, thêm retry hữu hạn: Exit0;30/30 Pass,0 Fail/Error/Skip; sau đó gỡ fault, khôi phục hash class | [summary](transfer-jpa-connect-after/summary.json), [hash khôi phục](pg-startup-experiment.json) |
| transfer-candidate-after | Exit0;68/68 Pass,0 Fail/Error/Skip; cả ba suite dùng helper và22 ArchUnit, không còn fault | [summary](transfer-candidate-after/summary.json), [JUnit](transfer-candidate-after/junit/) |
| transfer-jpa-repeat-01…03 | Mỗi vòng30/30 Pass,0 Fail/Error/Skip trên DB/JVM mới, source khôi phục | [Tổng hợp](pg-startup-repeats.json) |
| backend-check-success | Exit0;**2.439/2.439 Pass**,0 Fail/Error/Skip,914.41s; toàn check, bootJar/test/JaCoCo và architecture theo build chuẩn | [summary](backend-check-success/summary.json), [JUnit](backend-check-success/junit/), [log](backend-check-success/gradle.log) |

FE `corepack pnpm check` exit0 trên Node22.14.0/pnpm10.34.9,43 file/252 test Pass, lint/typecheck/API/format/build đạt. Build còn cảnh báo annotation Zod và chunk>500kB như log; không coi đây là chứng minh hiệu năng D5. [Metadata](frontend-check.json), [log](frontend-check.log).

[Patch BE đầy đủ](changes.patch) gồm file mới; đã dựng lại trên archive HEAD trong folder disposable và đối chiếu đủ803 hash input BE cuối, không chỉ kiểm patch parse được. [Kết quả dựng lại](patch-reconstruction.json). Source manifest cuối khác các lượt full thất bại chỉ ở fixture đã ghi; các manifest trước Notification/readiness/kết nối candidate được giữ riêng. [Hash FE/OpenAPI](frontend-input-manifest.json) ghi sau FE check, không có chỉnh sửa FE trong lúc sửa BE; được so lại trước xuất bản.

Giữ nguyên [lượt VP-02 trước](../2026-12-03-190647-bdee2c9/run.md) với các failure/timeout thật. Không sửa lịch sử thành Pass. Xem báo cáo bàn giao trong folder được giao: [VP-02-RESULT](../../../vu%20phuong/VP-02-RESULT.md).

## Kết luận kiểm chứng cuối

Gate BE đã phục hồi tại `2026-12-03T22:17:17.767011+07:00`: **2.439/2.439**,0 Fail/Error/Skip.
Không dùng init script bỏ architecture hoặc filter cho lượt full. Truy vết các suite quan trọng trong summary:
Admin:30 ca; read:8; Transfer T2:63; TransferLimit:13; Ledger:29; negative migration:3; bootstrap:2; DeviceMfa:27; Notification outbox:16.
Full mới tăng1 ca do đăng ký lại body rollback T2 đã thiếu marker ở baseline; không bỏ ca hỏng.

Admin trong lượt full cuối có220 HTTP request,0 timeout, max540ms và clock-gap0ms theo diagnostic đã lọc trong summary.

Kiểm whitespace trước xuất bản áp dụng cho source/tài liệu ngoài evidence. Log thô, diff patch với context marker và script snapshot trong evidence giữ nguyên bytes đã ghi; chẩn đoán whitespace của nhóm này được ghi riêng trong verification.json, không đổi failure hoặc checksum artifact để làm đẹp định dạng.

Hai blocker boundary và OTP đã xử lý; Admin có điều tra/power timeline và hardening, các lượt race/full không timeout.
Không khẳng định tuyệt đối nguyên nhân từng timeout lịch sử khi thiếu trace client.
[Điều tra Admin](admin-investigation.md), [review](review.md), [kiểm nguồn/link/credential/JUnit](verification.json).

VP-08/20 còn acceptance riêng, VP-10/11/16 còn triển khai policy runtime; không đóng các task đó hoặc nghiệm thu toàn dự án từ gate này.
Người điều hành đã cho phép commit/push audit-E2E; chưa có merge/release approval hoặc reviewer độc lập.
Revision test là baseline + patch/hash đã lưu; commit xuất bản được đối chiếu qua Git/remote khi bàn giao.

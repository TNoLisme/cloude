# VP-25 · Hồi quy và bàn giao kết luận nghiệm thu

Ngày kiểm: **05/12/2026**, múi giờ Asia/Ho_Chi_Minh. Nhánh `audit-E2E`; ứng dụng nền `07112fff9e87bf929bb7cc09fee6dd400fa910ee`, test fixture cuối ở `10471b9`, QA helpers ở `4e1f4a2`.

**Kết luận sản phẩm: NO-GO.** Gate BE/FE đạt, nhưng còn lỗi High thiếu C3 cho POST Admin, hồi quy Notification và các yêu cầu Must chưa có đủ chức năng/contract. Báo cáo hồi quy đã hoàn tất, chờ owner review. Không có human sign-off, push, merge hoặc phát hành trong VP-25.

## 1. Phạm vi, revision và môi trường

[Baseline](baseline.json), [manifest 745 application/build inputs](application-source-manifest.json) và [catalog VP-01–24](task-evidence-catalog.json) ghim nguồn kiểm. Toàn bộ745 file ứng dụng và build được ghim, gồm Gradle scripts/wrapper, package.json, config và assets; tập file thêm/xóa được đối chiếu với baseline. FE, BE production, migration, Fraud rule và application config không đổi byte so với `07112ff`. VP-25 chỉ sửa ba fixture/expectation test BE, bổ sung QA, tài liệu và evidence. Full gate02 kiểm đúng test patch SHA256 `f3e606c5ed859bfaf5ac42224f2f05a7c35ff6b05862e4506381c70a76bfce34`; patch đó được commit ở `10471b9`.

Runtime ghi hash JAR riêng; SPA lấy từ build FE vừa kiểm. Gate02 rebuild JAR nhưng application inputs không đổi. Không gọi dirty working tree là một commit sạch hoặc dùng tag image JRE làm revision ứng dụng. Remote được fetch bằng HTTPS và vẫn ở `6304243`; không có commit mới. Worktree `cloude`/dev2 và thay đổi của người dùng ở đó được giữ nguyên.

Môi trường gồm Java21/Gradle8.14.3, Node22.19.0/pnpm10.34.9, Python3.12, Docker29.5.3/PostgreSQL16.15, Chrome158.0.8127.108/Playwright1.62.1. D4 dùng Nginx1.28.3 ghim digest, HTTPS localhost với CA QA, SPA đóng gói và Spring profile demo. Browser khác dùng Vite, API v1 và SMS HTTP QA thật, tắt MSW. Cờ role exact-ID chỉ phục vụ QA development. Dữ liệu hoàn toàn synthetic. Probe Notification chậm dùng delivery-port double và schema module tối thiểu; đây là kiểm module, không phải E2E qua HTTP gateway. Không suy kết quả local thành cloud/production hoặc browser khác.

## 2. Gate, hồi quy và các lượt đỏ

| Kiểm | Kết quả | Evidence |
|---|---|---|
| FE `corepack pnpm check` | exit0;45 files/272 tests; lint, typecheck, API drift, format và build đạt; còn cảnh báo bundle >500kB | [Invocation](frontend-full-01/invocation.json), [log](frontend-full-01/check.log) |
| BE full01 | exit1;2.470 total,2.460 Pass,10 Fail,0 Skip | [Summary](backend-full-01/summary.json), [JUnit](backend-full-01/junit/) |
| BE targeted02 | exit0;52/52; bằng chứng trung gian, không thay full gate | [Summary](targeted-02/summary.json) |
| BE full02 `check --rerun-tasks --offline`, max-workers1 | exit0;2.470/2.470,217 suites,0 Fail/Skip;931,656s; architecture và JaCoCo đều chạy | [Invocation](backend-full-02/invocation.json), [Summary](backend-full-02/summary.json), [JUnit](backend-full-02/junit/) |
| JaCoCo BE full02 | Line90,349%; instruction90,192%; branch73,828%. Không gọi branch coverage đạt80% | [Counters và hash report](backend-full-02/coverage.json) |
| Browser/API batch01 |13/13 scenario Pass, mỗi scenario dùng DB mới | [Manifest](journeys-01/journeys.json) |
| Auth bổ sung |9 checks Pass,33 HTTP,0 page error: cooldown/quota429, OTP mới, own transfer/receipt, logout đa tab/offline, keyboard/CSS zoom | [Result](journeys-04/auth/observations/result.json) |
| Dashboard đã tải dữ liệu |360/768/1440 không tràn ngang; CSS zoom200%;0 page error, MSWfalse | [Result](journeys-06/responsive/observations/result.json), [ảnh360](journeys-06/responsive/observations/loaded-360.png) |
| Recovery hai JVM |Full30/30, snapshot35/35, Chrome10/10; SIGKILL trước commit6/6, snapshot7/7 | [Full](recovery-full-01/result.json), [validator](recovery-full-01/snapshot-validation.json), [Chrome](recovery-full-01/browser/result.json), [precommit](recovery-precommit-01/result.json), [validator](recovery-precommit-01/snapshot-validation.json) |
| D4 demo11 nhóm và DR02 |exit0; clean restore bằng source snapshot; append-only, chain và clone tamper đạt; RTO29,867s/RPO cận trên2,621s; một marker sau backup mất chủ đích | [D4](https-dr-02/d4/result.json), [DR](https-dr-02/dr/restore.json), [wrapper](https-dr-02/summary.json) |
| D5 target01 |Fail, máy sleep trong cửa sổ tải:7.109/12.000 response201,4.890 missed,1 timeout; không đủ arrival20/s trong600s | [Load](load-target-01/load.json), [reconcile](load-target-01/reconciliation.json), [power events](load-target-01/host-power-events.json) |
| D5 target02 |Pass:12.000/12.000 response201 trong600s,0% lỗi; p95=46,25ms/p99=141,18ms;12.100 completed gồm warmup,24.200 ledger,0 mismatch/outbox/pending; chain35.802 rows Pass. DB mới, chống sleep bằng `caffeinate -dimsu` | [Load](load-target-02/load.json), [reconcile](load-target-02/reconciliation.json) |
| D5 mixed01 |200/200 đúng oracle;160 completed gồm100 warmup và60 mới;320 ledger;0 pending, negative balance hoặc mismatch; chain404 rows Pass; outbox0 | [Load](load-mixed-01/load.json), [reconcile](load-mixed-01/reconciliation.json) |
| Admin C3 mở rộng |Fail:4 POST403 đều0 C3, GET403 control có1 C3; Vite listener đúng PID vừa spawn | [Result](journeys-05/admin-denials/observations/result.json), [manifest](journeys-05/journeys.json) |
| Notification khỏe nhưng chậm |Fail:40 SENT,10 FAILED;10 row thất bại chưa gọi gateway;0 gateway error,40 distinct calls/50 | [Probe03](slow-notification-03/result.json) |

Mười lỗi full01 thuộc ba nhóm test: một positive Limit approval thiếu policy sau VP10; tám assertion OTP vẫn đọc formatted message cũ thay vì event/KV theo VP20; một Admin scope fixture lấy `created_at` từ DB và upper bound exclusive từ JVM, trả mảng rỗng. Chưa đo được clock skew trong lần đỏ, nên chỉ kết luận fixture phụ thuộc hai clock; không khẳng định đã chứng minh lệch đồng hồ hoặc lộ approval của actor khác. Fixture cuối đặt `created_at=JVMnow−60s` cho ca scope và giữ assert chính xác own-ID/404. Không nới policy production, bỏ kiểm fail-closed, architecture hoặc skip test.

Targeted01 lỗi compile khi thêm instrumentation thiếu import; instrumentation đã được bỏ. Targeted02 đạt, nhưng full02 mới kiểm đúng bản fixture cuối. Các lỗi runner cũng giữ nguyên: journeys02auth bị AntD chặn click underlying input, đã chuyển selector tới combobox; journeys03auth assert logout trước204, đã đợi response204 thật. Ảnh viewport auth04 còn loading, vì vậy journeys06 đợi account và balance hiển thị rồi kiểm lại. CSS zoom không thay native browser zoom hoặc review focus bằng người.

Slowprobe01 bắt nhầm trạng thái ready của Postgres init qua Unix socket; bản sau dùng TCP. HTTPS/DR01 hết Docker address pools khi tạo subnet restore; đã dọn đúng stack QA và chạy02 riêng, không prune network người khác. Target01 bị Idle Sleep lúc01:22:36 và Maintenance Sleep01:23:52–01:29:07 theo macOS, cùng maxStartDelay312.745ms. Tiền và chain của7.210 transfer vẫn khớp, nhưng505 outbox chưa drain và455 outboxMismatch; không biến lượt đó thành Pass hoặc dùng percentile của nó để nghiệm thu.

## 3. Kết luận theo nhóm 00–08

| Nhóm | Kết luận theo yêu cầu và E2E | Evidence chính |
|---|---|---|
|00 Baseline/release |Gate code đạt; sản phẩm chưa nghiệm thu vì High và Must còn mở |[Quality matrix](quality-matrix.md) |
|01 Auth/session |OTP, resend, session, logout và lockout đạt ở phần đã triển khai. Trusted-device FR002/003 Must giữ Blocked VP23C |[Auth](journeys-04/auth/observations/result.json), [lockout](journeys-01/lockout/result.json) |
|02 Customer/account/history/limit |Đọc và cutover đạt. Default durable5M/20M, backfill và Account status/C2 còn VP23D/F |[Reads](journeys-01/reads/observations/result.json), [cutover](journeys-01/cutover/observations/result.json) |
|03 Transfer/recovery |Own/intrabank, validation, step-up/replay, rollback, concurrency và JVM fencing đã kiểm đạt |[Receipt](journeys-04/auth/observations/03b-own-transfer-receipt.png), [browser restart](recovery-full-01/browser/result.json), [full gate](backend-full-02/summary.json) |
|04 Staff reads |Ops exact-ID/reference, scope,404 và direct URL đạt. Auditor profile/phone search cần chốt VP23A |[Reads](journeys-01/reads/observations/result.json) |
|05 Maker/checker |Limit/Role proposal, approve/reject/revoke đạt trên QA. Thiếu POST403 C3 mức High; nguồn staff target production còn VP23B |[Limits](journeys-01/limits/observations/result.json), [roles](journeys-01/roles/observations/result.json) |
|06 Fraud |Large-value50M inclusive, high-frequency, block/fail-open và bốn quyết định review đạt. Unusual device/time/new recipient chưa chạy |[Boundary](journeys-01/fraud-boundary/observations/result.json), [review](journeys-01/fraud-review/observations/result.json) |
|07 Audit/data/security |Query/export, hash, append-only, C1/C2/AUTH và nhiều read C3 đạt. Tổng chưa đạt do POST C3, anon format, retention/hold và CCCD |[Audit](journeys-01/audit/observations/result.json), [DR](https-dr-02/dr/restore.json) |
|08 Notification |Timeout/restart/log không đảo tiền đạt. Delivery chưa đạt tổng:10 row FAILED trước gọi gateway; inbox/kênh ngoài SMS còn VP23G |[Browser](journeys-01/notifications/observations/result.json), [probe](slow-notification-03/result.json) |

## 4. Truy vết và quyết định nghiệm thu

[53 FR/34 AC thành47 lát](acceptance-matrix.md), [32 NFR/15 FET/8 SEC/10 bất biến tiền/D1–D5](quality-matrix.md), [26 vector đỏ hoặc chặn gốc → sửa → kiểm lại](original-defect-vectors.md), [nguồn SRS](requirements-source.json). Review cuối phát hiện parser từng nhầm `NFR` thành `FR`; đã sửa theo token riêng, bổ sung nguồn SRS§2/§11.1 và guard trong validator. AC030–032 chỉ ánh xạ NFR/BR tương ứng, không tạo FR giả; SMS delivery chậm/inbox chỉ ảnh hưởng FR041, không gán Fail cho OTP FR042 hoặc masking FR043. FR025 về mô tả giao dịch chuyển về AC007/008: nhập mô tả và test length/control/unicode đạt, nhưng vế không lưu dữ liệu nhạy cảm chưa được kiểm đầy đủ, giữ Chưa chạy thay vì Pass. Phân loại FR052 cũng tách khỏi retention FR053. Mỗi endpoint/vector giữ kết quả trong artifact; không gộp403 thành Pass khi thiếu C3. Catalog lịch sử không thay kiểm fresh trên ứng dụng hiện tại.

SRS§10.1 là nguồn mã AC: Test plan§11.3 gọi AC002 là session nhưng SRS dùng AC002 cho trusted-device. Giữ FR002/003 Must Blocked; session ghi ở AC004. Giữ FR033/048 Must dù BR cấp trên Should. Không tự defer FR024/031/032/041/047 Should. AC032 đánh giá gói evidence có cả kết quả Pass/Fail; không thay sign-off SRS§10.4.

D1/D2/D3 có kiểm PostgreSQL, browser và process đúng mức. D4 runner11 nhóm demo đạt nhưng D4 tổng vẫn Fail vì các POST Admin thiếu C3 và SEC06 còn thiếu CCCD. Mười bất biến tiền đạt trong phạm vi đã kiểm; điều đó không chứng minh100% sensitive-action audit hoặc retention đạt. D5 target02 và mixed đạt trên demo local; không suy thành benchmark cloud.

Kết luận sản phẩm vẫn **NO-GO** theo SRS§10.4, Test plan§8 và FE-TEST-03: còn High, Must thiếu, checklist security chưa đầy đủ và chưa có human UI/Security/acceptance sign-off.

## 5. Việc còn mở, owner và điều kiện kiểm lại

| ID / loại / mức | Expected → Actual | Owner / điều kiện kiểm lại |
|---|---|---|
|R25-01 · code có trước VP18 · High |POST Admin403 phải ghi C3. Customer POST limits/roles và Ops không CHECKER approve hai loại đều403 nhưng0 row; GET control có1 row. `durableTarget` hiện chỉ nhận Fraud POST |BE Common/Audit/Admin, Security. Mở lại VP18; bổ sung durable C3 tại filter deny, kiểm PG bốn vector, control và audit fail-closed, rồi chạy D4/gate. [Repro](journeys-05/admin-denials/observations/result.json) |
|R25-02 · regression VP20 · Medium |50 notification đến hạn, gateway khỏe chậm4s; batch50/lease30s/maxAttempts5 làm10 row FAILED trước khi gọi port. Attempt tăng lúc claim cả batch, queued lease hết trước lượt gửi |BE Notification. Mở lại VP20; sửa claim/renew/attempt semantics và giữ fencing, kiểm lại probe khỏe/chậm cùng timeout/restart/idempotency và đối soát tiền/audit. [Repro](slow-notification-03/result.json) |
|R25-03 · contract · Medium |Audit OI-AUD05/15 chốt `anon:`+16 hex; phụ lục VP18/runtime dùng Base64URL toàn SHA256; filter entityId so sánh bằng |BE/Security phối hợp BA/Audit. Người dùng chọn **“Giữ mở, giao BE/Security chốt”**. Không đổi format hoặc audit lịch sử trong VP25; chốt canonical format và compatibility rồi kiểm lookup/masking. [Review](independent-review.md), [decision](../../../../../DECISIONS.md) |
|VP23A/B · contract/provisioning |Auditor profile/search scope và nguồn staff target production chưa có contract/caller đủ |BA/BE/FE/Security. Bàn giao matrix, authority và nguồn target rồi kiểm role/IDOR/C3. QA exact-ID không đóng feature production |
|VP23C · missing feature Must |Trusted-device passcode/FIDO thiếu enrollment/proof/RP/origin/UI |Identity/FE/BA/Security. Bàn giao thiết kế/contract/fixture rồi kiểm enrollment, revoke, fallback và replay |
|VP23D/F · lifecycle còn thiếu |Account status+C2, default durable5M/20M và backfill thiếu caller/authority/provenance |Account/Limit/Identity/BE/BA. Chốt lifecycle, triển khai transaction/audit/idempotency/backfill; không dùng SQL fixture thay runtime |
|VP23E · missing feature Must |Retention5 năm, archival/legal hold/checkpoint/anchor chưa vận hành |Audit/DB/Security/BA/DevOps. Chốt scope resolver/archive/secret/authority, triển khai và diễn tập retention/hold/restore |
|SEC06 CCCD · lệch nguồn |Security yêu cầu mã hóa CCCD nhưng Customer schema không có, đã ghi CUS-OI-01 |Customer/DB/BA/Security. Người dùng giữ mở, không thêm trong VP24. Chốt tài liệu/schema rồi kiểm provider thật |
|VP23G, unusual Fraud, native zoom · chưa đủ |Inbox/kênh ngoài SMS, unusual signals và native browser zoom/focus review chưa đầy đủ |Notification/Fraud/FE/BA. Chốt phạm vi hoặc defer Should tường minh, chạy các ca tương ứng; không defer Must ngầm |

[VP23A–G](<../../../vu phuong/tasks/VP-23-followups.md>) giữ chi tiết dependency. Không đổi public module contract hoặc dữ liệu thực để làm report xanh. Delivery-port double chỉ dùng trong slow probe; critical browser dùng API/SMS/PG QA thật.

## 6. Review, tái lập và bàn giao

[Review độc lập](independent-review.md) ghi phạm vi reviewer khác model: production diff276cdf1..07112ff, artifact lịch sử và bản QA/test cuối. Root chạy full gate/browser/runtime; reviewer không chạy lại full suite riêng. Đây là technical review, chưa phải human Security/BA/UI approval.

[README runner VP25](<../../../vu phuong/qa/vp25/README.md>) dẫn VP03/09/22/24 và lệnh chạy trên DB mới. D5 dùng Node arrival-rate runner được task VP22 cho phép; không gọi output là k6 report. [Runner validation](runner-validation-tests.json) kiểm collector từ chối exit0 không JUnit, mutation bỏ guard, own child bỏ SIGTERM được kill đúng PID và cleanup Notification lỗi phải trả nonzero. Các fixture QA đó không phải bằng chứng nghiệp vụ.

Journeys05/06 có positive Vite listener PID proof. Với14 lượt trước chỉ đối chiếu startup log riêng đã ready và không port fallback, không hồi tố việc thu PID. [Provenance](journey-provenance.json). JUnit đã bỏ stdout/stderr/message và tham số testcase, giữ method/index/result/time cùng hash nguồn. Không lưu password, OTP, cookie/session/CSRF, private key, HAR, backup dump hoặc secret config trong Git.

Backup/state nằm ngoài repo; khóa diễn tập xóa sau restore. Probe01/02 giữ anonymous PG volume; probe03 dùng named QA volume. Cleanup chỉ xóa container/network của đúng project, giữ volume/state để điều tra, không reset DB dùng chung.

Ảnh để reviewer xem: [receipt thật](journeys-04/auth/observations/03b-own-transfer-receipt.png), [dashboard360 đã tải dữ liệu](journeys-06/responsive/observations/loaded-360.png), [logout đa tab](journeys-04/auth/observations/04-multitab-confirmed-logout.png), [Unknown sau kill JVM](recovery-full-01/browser/01-unknown-after-commit-process-killed.png). Không tự ghi human sign-off hoặc ngày release.

[Kiểm nhất quán gói bàn giao](package-validation.json) kiểm nguồn, số liệu và link; [artifact manifest](artifact-manifest.json) ghi hash các tệp. Validator không chuyển gate sản phẩm Fail/Blocked thành Pass.

Kiểm cuối: validator đạt745 inputs,53FR/34AC/47 lát,70 quality axes,26 vector và340 link nội bộ. [Secret scan](secret-scan.json) đối chiếu188 giá trị private từ29 config với618 tệp evidence, không có match; đây là phép so chính xác trong phạm vi đã chạy. [QA source manifest](qa-source-manifest.json) ghim helper cuối. Test patch hash được pin `--abbrev=8` vì Git đổi độ dài object ID sau commit; khác biệt trước đó chỉ ở header index, không ở nội dung patch.

[Cleanup validation](cleanup-validation.json) xác nhận không còn container/network của các project được ghi trong gói; volume riêng được giữ lại. Không có push/merge hoặc thay đổi worktree dev2 trong lượt này.

[Đếm lại load từ gzip từng response](load-independent-recount.json) xác nhận target12.000 và mixed200 đều đúng oracle, percentile tính lại khớp report. Reviewer độc lập đọc gói cuối và không phát hiện sai lệch trọng yếu còn lại trong phạm vi đã rà; sản phẩm vẫn NO-GO.

# VP-09 — Recovery sau restart JVM và fencing

**Kiểm chứng đạt, chờ review tích hợp.** PostgreSQL120/120; runner hai JVM30/30; Chrome10/10; đối chiếu snapshot35/35. Ca SIGKILL riêng trước T2 commit đạt6/6 và snapshot7/7. Không thay production code, timeout, lease hoặc API. Runner/validator đã lưu tại commit `f25594de07c95d094f83c3e764e345c999f88998` sau kiểm tra; các source input trước/sau bổ sung mode được giữ riêng.

## Bản chạy và nguồn

| Hạng mục | Bản được kiểm |
|---|---|
| Task / người chạy | [VP-09](<../../../vu phuong/tasks/VP-09.md>), Codex,04/12/2026 Asia/Ho_Chi_Minh |
| Baseline | `audit-E2E@3aa2157e91f6bbf310cee3a89a1fd784fb5d82d7`; worktree sạch trước task. Remote vẫn0a41ee5; giữ các commitVP-07/08 local. |
| Binary/source | JAR từ Gradle trên baseline, mount read-only; image chỉ cấp Java21. Hash JAR/image/current QA sources trong [manifest](manifest.json); input script từng lượt trong process-01/02/03/04-sources.json và fixture-red-sources.json. Full process-03 dùng source trước khi bổ sung mode SIGKILL riêng, process-04 dùng source thêm mode đó; validator được kiểm riêng với hash cuối. |
| QA chính | `banking-qa-vp09-2b07c0b8`, [runtime lượt03](process-03/runtime.json) và [hai instance](process-03/instances-observed.json). Mọi lượt có project/DB/config mới, không reset DB chung. Lượt SIGKILL riêng [runtime04](process-04-precommit/runtime.json). |
| Database | PostgreSQL16.15, Flyway26, `primary=true`, DB UTC, clock DB/host cùng thời điểm; [kiểm runtime](process-03/database-runtime.json). Worker dùng banking_app, cùng primary; observer/fault operator dùng role riêng trong DB task. |
| Worker config | Recovery/notification worker bật ở cả hai JVM. Startup event và fixedDelay60s/initialDelay60s; min age300s, lease120s, retry tối đa5/15phút và backoff30/60/120/240+jitter giữ từ contract. Direct claim owner HTTP/count0; scheduler owner UUID/count1. Không phát minh worker-ID config mới. |
| Fixture | LocalQaSeed, nguồn mở đầu50M/đích0; CUSTOMER20M/lệnh50M/ngày là fixture sẵn có, không phải default sản phẩm hoặc evidence maker–checker. Amount mỗi lệnh2.000VND. Chỉ created_at của intent QA được đặt lùi6phút lúc INSERT; không rút ngắn lease/poll/min-age trong ứng dụng. |
| Toolchain | JavaTemurin21.0.1, Gradle8.14.3, Docker29.5.3; Python3.9/requests và psql; Chrome158.0.8127.108/Playwright1.62.1,1440×900, timezone Asia/Ho_Chi_Minh. HTTP local, MSW tắt, SMS mô phỏng. |
| Truy vết | E2E-TRF-05C/04C, D3, FET-07, AC-012/013/034; Modules contract§4/8/10, design/02§10, BE-INT-10, BE-TRF-06, QA local, DEC-TRF-003/006/010/014 và DEC-INT-019/023/024. |

## Ca kiểm và kết quả

| Ca | Mốc, kỳ vọng và actual | Bằng chứng / kết quả |
|---|---|---|
| Sau T1 commit, trước claim commit | Gate UPDATE claim; observer thấy PENDING/IDLE+RECEIVED và audit CREATED. SIGKILL A, boot hai JVM thật cùng DB. Startup scheduler xử lý một lần; count1/epoch1, một movement, hai ledger, usage/reservation/C1/outbox đúng. | Pass — [trước kill](process-03/startup-before-kill.json), [sau startup](process-03/startup-after.json), trace owner/clientIP. |
| Polling thật | B giữ nguyên tiến trình, kill A sau T1 của intent kế tiếp; không restart B hoặc gọi job. B tự discovery→claim→process sau58,44s từ mốc chờ; trace IP của B/count1, một effect tiền. | Pass — [trước](process-03/periodic-before-kill.json), [sau](process-03/periodic-after.json), instances và timeline. |
| SIGKILL trước T2 commit | Gate tại C1 audit cuối, SQL trong T2 đã kiểm ledger2/movement1. Kill JVM thật rồi boot A+B; host PID9900→10522. T2 không commit, ledger/money/usage/outbox0; claim cũ còn PENDING. Đợi lease thật hết, scheduler giữ MANUAL/epoch1/count0; replay409. | Pass — [trước kill](process-04-precommit/precommit-before-kill.json), [sau restart](process-04-precommit/precommit-after-restart.json), [sau hết lease](process-04-precommit/precommit-after-natural-expiry.json), [6 assertions](process-04-precommit/result.json), [7 snapshot checks](process-04-precommit/snapshot-validation.json). |
| Worker cũ tiếp tục sau mất quyền | Pause A đang ở audit cuối T2; terminate đúng PG connection của gate để rollback và giải phóng khóa. Giữ JVM pause qua lease120s. B đưa claim về MANUAL; sau đó unpause A, không ghi money/ledger/terminal bằng quyền cũ. | Pass — [trước pause](process-03/stale-before-pause.json), [B thu hồi](process-03/stale-after-owner-loss.json), [A tiếp tục](process-03/stale-after-old-jvm-resumed.json). Gồm fault connection thật + JVM pause/resume; không giả đây là API gọi worker cũ. Lời gọi stale epoch/token cụ thể được bổ trợ bởi suite PostgreSQL. |
| Proof thiếu/lệch | Fixture T1 thiếu basis hoặc policy version không khớp reservation; claim direct bị dừng có kiểm soát. Scheduler thật xử lý, giữ PENDING/MANUAL, không ledger/movement/usage/outbox, retry409 và incident. Không sửa row terminal sau đó để làm recovery đạt. | Pass — [missing](process-03/missing-after-scan.json), [mismatch](process-03/mismatch-after-scan.json), [incident log](process-03/backend-events.json). |
| Read error | Revoke SELECT Ledger chỉ trong DB task trước khi tạo intent, đợi scheduler rồi restore GRANT trong finally. Lỗi không được coi là evidence absent để chạy tiền; intent ở PENDING/MANUAL, không money effect. | Pass — [trước](process-03/read-error-before.json), [sau](process-03/read-error-after.json), incident OUTCOME_UNCERTAIN. |
| Đã commit, mất response và JVM chết | Proxy forward POST thật, nhận201 và snapshot commit; kill A trước khi trả response tới browser. Boot JVM mới, POST lại đúng raw key/body/cookie/CSRF còn ở memory nhận exact bytes201 và Idempotent-Replayed:true. Không intent/effect mới. | Pass — [commit](process-03/lost-response-committed.json), [sau replay](process-03/lost-response-after-replay.json), assertion và timeline trong [result](process-03/result.json). Không ghi raw request/credential vào evidence. |
| Browser sau restart / FET-07 | FE Unknown, giữ generic flag. Đợi BE healthy rồi reload: không POST và reference memory rỗng. Nhập reference đáng tin từ QA đã commit, GET trảCOMPLETED; mất binding nên flag không tự xóa. MSW không hoạt động. | Pass10/10 — [ảnh Unknown](process-03/browser/01-unknown-after-commit-process-killed.png), [reload](process-03/browser/02-reloaded-after-real-restart.png), [manual GET](process-03/browser/03-manual-get-terminal-warning-retained.png), [result](process-03/browser/result.json). |
| Full proof repair, partial/malformed/ACK/budget | Dùng provider thật/PG16 trong suite hiện có: T-REC-02 repair không post lại khi đủ proof, thiếu/lệch/malformed/read error fail-closed, stale fence/Tfail và ACK unknown/retry/purge. | Pass — [regression120](regression/summary.json), [JUnit](regression/junit/). Các ca nội bộ gọi worker trực tiếp/mô phỏng restart object được ghi đúng mức; không dùng chúng thay proof polling/JVM ở trên. |

Full process có **ba transfer COMPLETED tổng6.000VND** (startup, periodic, browser), mỗi transfer một cặp DEBIT/CREDIT đúng account/amount/currency/balanceAfter. Bốn intent còn PENDING/MANUAL không có money effect (stale, missing, mismatch, readerror). Validator độc lập kiểm cả hai cột số dư bảo toàn/không âm, movement/idempotency/reservation/usage/audit/outbox và owner/clientIP/incident. Ca SIGKILL riêng có một intent PENDING/MANUAL, tiền không đổi. [35 checks](process-03/snapshot-validation.json), [7 checks bổ sung](process-04-precommit/snapshot-validation.json).

## Timeline thực tế và giới hạn

Timeline lưu UTC; giờ nghiệp vụ/UI +07. Lượt03: kill sauT1 lúc12:32:34Z, startup terminal12:32:45Z; kill intent periodic12:32:46Z, B terminal12:33:44Z. Pause T2 và ngắt connection12:33:52Z; lease hết12:35:52Z; B quarantine12:36:44Z, unpause A12:36:45Z. Browser commit12:38:48Z, kill A12:38:49Z, replay sau boot12:38:56Z, browser xong12:38:57Z. [Timeline đầy đủ](process-03/result.json).

Đây là startup và scheduler60s thật, không gọi job từ harness và không sửa lease/expiry để rút thời gian. Observation bounds90s/205s là giới hạn chờ của kiểm thử quanh cấu hình này, không thành SLA sản phẩm. Hai JVM dùng cùng JAR/image/DB với host PID/owner/connection độc lập. Khi claim hết lease nhưng chưa có proof an toàn, **đúng contract là MANUAL**, không tự nhận quyền lại để làm test xanh. Full-proof repair trên anomaly legacy vẫn ở mức provider integration; không tạo trạng thái tiền/ledger giả trong live process để ép repair thành công.

## Lịch sử fixture và kiểm thử

- `process-01`: các ca restart/poll/fencing đạt nhưng runner dừng IndexError vì fixture amount reservation khác transfer bị composite FK rollback toànT1. Giữ snapshot/23 assertion đã đạt và trạng thái Failed; không gán đây là defect ứng dụng.
- `process-02`: chuyển sang policy mismatch nhưng đặt policy trước khi t1_date có giá trị, vi phạm CHECK cặp policy/date ngay lúc INSERT.20 assertion Pass/1 fixture assertion Fail; đã dừng và cleanup.
- `fixture-red`: probe cô lập tái hiện HTTP500/INTERNAL_ERROR, durableT1=false và **ck_transfer_recovery_basis**, không suy đoán từ timeout. [Bằng chứng](fixture-red/result.json), [constraint](fixture-red/constraint-diagnostics.json).
- Sửa seam chỉ đặt version lệch khi ngày đã có. `fixture-green` đạt2/2: cả missing/mismatch trả503 tại direct-claim seam và T1 tồn tại. Sau đó chạy lại từ DB mới `process-03` toàn flow,30/30; không lấy các phần Pass của lượt lỗi thay lượt chạy đầy đủ.
- Ca SIGKILL trướccommit bổ sung sau full flow có runner6/6 và snapshot7/7; không thay ca pause/resume bằng claim “restart object”.

Regression: `caffeinate -i bash ./gradlew --offline --no-daemon --max-workers=1 test --rerun-tasks` với filters T2, RecoveryCandidate, V24 và ba boundary suites. Exit0, **120 Pass,0 Fail/Error/Skip**: T2 69, Recovery26, V24 1, architecture24. Lệnh đầy đủ, tên/time/status từng ca và hash XML/log gốc trong summary; JUnit đã bỏ stdout/stderr/credential. Cảnh báo LibreSSL của Python requests chỉ xuất ở private log; các ca ở đây dùng HTTP loopback, không phải kiểm HTTPS.

[Hướng dẫn tái lập](<../../../vu phuong/qa/vp09/README.md>) gồm full runner, precommit mode, validator và cleanup. Không đổi expectation hoặc bỏ architecture checks. Không chạy full release gate thay VP-25.

## Review và bàn giao

Self-review theo correctness/readability/architecture/security/performance: seam chỉ nằm ở QA schema/script; provider ứng dụng vẫn thật, không thêm endpoint/failure hook/dependency production hoặc vòng gọi liên module. Đã kiểm ảnh kết quả browser. Secrets chỉ ở private state0600; không HAR/storage dump, raw key/body/OTP/session/CSRF trong artifact. Source versions và lệnh/exit được giữ, docs liên kết tới kết quả mới thay vì sửa evidence cũ.

Cleanup của mọi lượt đã dừng/xóa container/network đúng project task, giữ volume/config riêng để điều tra; không xóa volume chung. Thiếu policy/dependency mới không phát sinh nên không đổi DECISIONS/Modules contract. **Task chờ owner review**, không tự ghi sign-off/merge/push hoặc đóng M5 tổng/HTTPS/DR/D5/full release.

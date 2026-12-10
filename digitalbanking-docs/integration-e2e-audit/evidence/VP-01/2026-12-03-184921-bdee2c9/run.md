# VP-01 / 2026-12-03-184921-bdee2c9

## 1. Định danh và bản thực chạy

- Người thực hiện: Codex theo yêu cầu người điều hành trong chat: “Hãy bắt đầu thực hiện VP-01 trong folder vu phuong cho tôi, đọc đủ tài liệu liên quan và ghi lại kết quả kiểm chứng.”
- Bắt đầu 03/12/2026 18:49:21; kết thúc kiểm runtime và ghi phiếu 03/12/2026 19:02:44, Asia/Ho_Chi_Minh.
- Kết luận: **Hoàn thành phạm vi chuẩn bị QA local VP-01**. Các ca VP-01 bên dưới đạt. Không có xác nhận merge/release hoặc nghiệm thu feature mới trong lượt này; VP-02–VP-25 giữ phạm vi riêng.
- Worktree `/Users/dllv/Documents/GitHub/cloude-audit-E2E`, branch `audit-E2E`; FE SHA và BE SHA nền cùng `bdee2c9d2a06868bf8ed817a38d4382f283d3a70`.
- Khi bắt đầu đã có thay đổi chưa commit: các tài liệu policy/audit/task; OpenAPI v1 và generated TypeScript có thay đổi comment policy. Không đổi hành vi FE/BE trong VP-01, không sửa migration, không sửa fixture V25/V26 của VP-02. Working tree và hash từng file build được ghi [manifest](manifest.json); không gán kết quả cho SHA sạch.
- BE build mới từ Dockerfile/source của worktree, image ID `sha256:fe91b490ea17ac22e8126c1d6b5a94a836431c8dfdc71cae3840f879523f9d64`, JAR SHA256 `887666c120c134f7067dfb9b190d9dc4d5e2e6e8c4c321af0bc2e02ebb88b4a2`. Image build bỏ test theo Dockerfile hiện có; không coi build là BE regression Pass.
- FE dev server thực dùng Node22.14.0/Vite7.3.8; đã có production build từ `pnpm check`, artifact hashes riêng trong manifest. Browser sử dụng **dev API mode**, không tuyên bố đang phục vụ dist production.
- OpenAPI **1.2.0** trên `/api/v1`, SHA256 `f34f002983b58d431a37e5d08d9a8f1a63d654c5d4a05cde4d14c599e5348b58`. Policy docs mới không chứng minh runtime đã áp dụng.

## 2. Nguồn đã đọc và điều kiện chuẩn bị

Đã đối chiếu VP-01, README/WEEK-PLAN, RUNBOOK, nhóm00 E2E-ENV/SCOPE và TRACEABILITY; baseline chuẩn bị03/12; QA backend/local FE; AGENTS/DECISIONS (đặc biệt DEC-AUDIT-001/002); Modules contract §§5/6/7/10/11/16. Đọc các mục liên quan trong FE README/tracker/roadmap/lifecycle, feature auth/accounts, design challenge/customer-home và standards auth/testing trước khi kiểm browser. Đọc task VP-22/23/24 để bàn giao đầu vào. Source đối chiếu gồm Compose/Dockerfile/application config, LocalQaSeed/mailbox, crypto/schema canonical và correlation/request logging.

Truy vết: **E2E-ENV-01/A–C**, chuẩn bị **E2E-SCOPE-01**, subset **FET-01/03**, **AC-032** ở mức môi trường/evidence. Không đóng toàn bộ E2E-SCOPE-01 hoặc AC-032/D1–D5 bằng smoke này.

| Thành phần | Giá trị thực |
|---|---|
| Toolchain FE | Node **22.14.0**, pnpm **10.34.9**; tải Node riêng trong npm cache, PATH chỉ cho lệnh; host mặc định22.19.0 giữ nguyên |
| Java / Gradle host | Temurin **21.0.1**, chọn JAVA_HOME cho lệnh; Gradle **8.14.3** |
| Java container | Temurin **21.0.13.1+2 LTS**, image digest/ID trong manifest |
| Docker | Engine/client **29.5.3**, Compose **v5.1.4** |
| QA | Project `banking-qa-vp01`; profile `local`; business timezone Asia/Ho_Chi_Minh, DB UTC |
| Ports | BE18180, PostgreSQL15532, mailbox18181; FE5181, đều loopback |
| Data | PostgreSQL **16.15**, Flyway V1–V26; runtime connection **banking_app**; [snapshot sau smoke](database-after-smoke.json) |
| FE origin | `http://127.0.0.1:5181`; proxy BE `http://127.0.0.1:18180`; VITE_API_MODE=api, VITE_ENABLE_MOCKS=false, API_BASE=/api/v1 |
| Worker | Recovery, notification SMS và notification worker **true** trong container thực; không coi đây là proof restart/retry |
| Secrets | Disposable, ngoài repo, folder0700/file0600; manifest chỉ export allowlist, không có password/token/OTP/cookie/CSRF/key thô |
| Browser | Playwright **1.65.1**, Chromium **159.0.8154.6**, 1440×1000, profile mới |

## 3. Dữ liệu và scope actor

[Snapshot fixture](fixtures.json) ghi ID thật của DB QA, role, privilege, account status, balance, Limit ID/version và checksum migration.

- Hai customer: sender user`9000000000000011`/customer`1`, receiver user`9000000000000012`/customer`2`.
- Sender account`1`/masked`0011` ACTIVE có opening balance synthetic50M; account`3`/masked`0013` ACTIVE có0 — dùng cho cùng chủ. Receiver account`2`/masked`0012` ACTIVE có0; account`4`/masked`0014` LOCKED có0 — dùng cho khác chủ/khóa.
- `qa-maker` user`...0021` OPERATIONS; `qa-admin` `...0022` ADMIN; `qa-checker` `...0023` ADMIN + CHECKER; `qa-auditor` `...0024` AUDITOR. Maker/checker là hai user khác nhau, đã kiểm role/privilege qua session thật.
- Hai Limit CUSTOMER ACTIVE version1 hiện được LocalQaSeed tạo **20M/lệnh,50M/ngày**, dưới ceiling50M/100M. Giữ nguyên fixture, không cấp trần đại trà. Metadata maker/checker từ seed **không chứng minh approval hoặc audit đã chạy**; không gọi đây là default sản phẩm5M/20M. VP-10/11/12 kiểm riêng.
- Account bổ sung bằng operator QA provisioning trên DB riêng theo schema/crypto hiện có; không dựng lifecycle API hoặc sửa runtime module. Phương án thay thế ghi Modules contract§16; không chứng minh transition/audit account.

## 4. Lệnh và kết quả mới trong lượt này

Từ root worktree, dùng [QA guide và runner đã lưu](<../../../vu phuong/qa/README.md>). Lệnh FE chạy từ `digitalbanking-frontend`; JAVA_HOME21/PATH Node22.14 chỉ áp dụng cho lệnh tương ứng.

| Ca | Lệnh / bước và kỳ vọng | Thực tế | Kết quả / artifact |
|---|---|---|---|
| VP01-A | `git branch --show-current`, `git rev-parse HEAD`, `git status --short`; ghi build/contract/source hashes | Branch audit-E2E, nền bdee2c9, dirty tree có nguồn; image/JAR/FE build và lock hashes đã ghim | Pass — [manifest](manifest.json) |
| VP01-B | `corepack pnpm install --frozen-lockfile`; `./gradlew --offline --no-daemon --version`; kiểm Docker | Exit0; Node22.14.0/pnpm10.34.9/Java21/Gradle8.14.3; lockfile không đổi | Pass — [install](frontend-install.log), manifest |
| VP01-C | `python3 .../qa/stack.py up`; Compose QA riêng build mới, health và seed | Exit0; BE/PostgreSQL/mailbox healthy; 6 actor đã commit, worker flags true | Pass — [build](compose-build.log), [final up](compose-final-up.log) |
| VP01-D | `stack.py reset --confirm-reset=banking-qa-vp01` rồi `up`; kiểm project khác | Exit0; volume được tạo lại, 12 container khác giữ nguyên. Reset thiếu xác nhận exit2 đúng kỳ vọng và giữ volume | Pass — [reset verification](reset-verification.json), [reset](compose-reset.log), [recreate](compose-recreate.log), [guard](reset-guard.log) |
| VP01-E | `node .../qa/fixtures.mjs <fixtures.json>`; chạy lại không nhân đôi | Exit0; 6 actor/2customer/4account/2config; fixture rerun snapshot giống hệt | Pass — [fixture command](fixture-command.log), [rerun](fixture-rerun.log) |
| VP01-F | `JAVA_HOME=<Java21> python3 .../qa/validate-migration.py <log>` dùng Flyway validateWithResult trên PostgreSQL15532 thực | Exit0; **validationSuccessful=true, validateCount=26**; runtime dùng banking_app, 26 row history success | Pass — [validation cuối](migration-validation-final.log), [DB snapshot](database-after-smoke.json) |
| VP01-G | `corepack pnpm check` với Node22.14.0 | Exit0: lint/typecheck/api:v1-v2/format, **43 file,252/252 tests**,29.05s; build4.00s | Pass — [full gate](frontend-check.log) |
| VP01-H | `node .../qa/smoke.mjs <run-dir>` qua FE proxy thật; health và Origin allow/deny | Exit0; healthUP; origin ngoài allowlist403; 6actor login202/OTP200/session200/scope reads/logout204/session401; **39 HTTP vectors** đều expected=actual | Pass — [report](http-smoke.json), [command](http-command.log) |
| VP01-I | `node .../qa/browser-smoke.mjs <browser-dir>`; login→OTP→accounts→reload | Exit0; UI thật/2account đúngscope; không page error; ServiceWorker controller=null, registrations=[]; không response nào từ SW | Pass — [browser report](browser/browser-smoke.json), [command](browser-command.log), ảnh bên dưới |
| VP01-J | Ghép correlation/request ID của response browser với log backend | **6/6 request** khớp method/status/correlation/request ID, gồm anonymous session401 và 5 request thành công | Pass — [log đối chiếu](browser-backend-correlation.json) |
| VP01-K | Snapshot DB sau smoke; không gửi tiền để dựng bằng chứng chuẩn bị | Transfer0,ledger entries0,tổng balance50M, giữ opening balance QA; không coi là proof invariant khi có giao dịch | Pass — [DB sau smoke](database-after-smoke.json) |
| VP01-L | Liệt kê đầu vào load/fault/scope/HTTPS/DR, phân môi trường và vai trò cần nhận | Inventory có trạng thái hiện tại, owner theo vai trò chưa giả nhận việc, điều kiện mở lại | Pass phạm vi bàn giao — [readiness](readiness.md) |

**Ảnh chụp trực tiếp từ browser:** [login trước nhập secret](browser/01-login.png), [challenge trước nhập OTP](browser/02-otp-challenge.png), [accounts sau OTP](browser/03-customer-accounts.png), [accounts sau reload](browser/04-reloaded-accounts.png). Đã xem trực tiếp ảnh challenge/accounts để kiểm nội dung và không lộ credential/OTP. Cookie chỉ ghi thuộc tính: DB_SESSION/HttpOnly/SameSiteStrict/Path=/, Secure=false đúng HTTP local; không lưu value.

## 5. Sai lệch khi chuẩn bị và cách xử lý

- Launcher lần đầu dùng Path.open(opener=...) không hỗ trợ; sửa sang builtin open tạo file0600 rồi dựng lại đạt. Không container/DB nào bị reset bởi lỗi này.
- Fixture extension gọi trước khi ApplicationRunner seed commit: đọc actor=null; lượt đó không insert account vì SELECT parent rỗng. Bổ sung precondition 6actor và gate đợi seed trong `stack.py up`; chạy fixture/rerun đạt, không nới assertion để qua.
- Browser lần đầu thiếu Chromium đúng revision1255 của Playwright1.65.1: [lỗi giữ nguyên](browser-attempt01-command.log). Cài browser đúng package rồi chạy lại đạt; [install log](browser-install.log).
- Validator Java đầu tiên gọi nhầm field migrationsValidated; compile fail trước khi kết nối DB, [giữ log](migration-validation-attempt01.log). Đối chiếu javap API thực `validateCount`, sửa helper và chạy lại validator đạt26; không sửa migration/checksum/Flyway history.
- `pnpm install` cảnh báo build-script MSW bị bỏ qua; API mode không dùng MSW. Build có warning PURE annotation Zod và chunk>500kB; exit0, không ghi đây là lỗi money hoặc bỏ qua gate.

## 6. Bàn giao và giới hạn

- QA còn chạy: [login FE](http://127.0.0.1:5181/login). Reset/dừng/seed/validation/smoke theo guide; secret chỉ đọc tại file local ngoài repo. Baseline branch gốc dev2 và các stack khác giữ nguyên.
- VP-01 chuẩn bị đủ local runtime. **Không chạy full BE regression trong lượt này**; lỗi fixture V25/V26 lịch sử không được chuyển thành Pass. Có thể bắt đầu VP-02 trên baseline đã ghim; chỉ VP-01 được giao triển khai trong chat này.
- Chưa kiểm D1–D5, step-up/transfer/ledger concurrency, restart recovery, approval, Fraud policy50M, default Limit5M/20M, retention/hold, HTTPS/DR. Đầu vào VP-22/23/24 có [inventory](readiness.md), không giả môi trường/owner đã được giao.
- Self-review scope, guard reset, secret allowlist, canonical crypto/schema, evidence và liên kết đã thực hiện; kiểm tĩnh và quét secret được ghi [verification](verification.json) khi hoàn tất. Không có PR/merge/release approval; thay đổi còn uncommitted.

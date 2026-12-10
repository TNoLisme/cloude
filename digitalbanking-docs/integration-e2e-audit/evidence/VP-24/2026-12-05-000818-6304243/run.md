# VP-24 · HTTPS/D4 và restore demo

## 1. Định danh và phạm vi

VP-24 đã kiểm trên demo Docker cô lập, **chờ review**. Chrome D4 đạt **11 nhóm**, BE cuối **180/180**, FE `pnpm check` **272/272**. Restore thật đạt **RTO 29,953 giây**, **RPO cận trên 2,788 giây**. SEC-CHK-06 còn phần CCCD theo quyết định người dùng; không tuyên bố AC-030/AC-029 hoặc Cloud release đạt toàn bộ.

| Trường | Giá trị |
|---|---|
| Người chạy / ngày | Codex, 05/12/2026, Asia/Ho_Chi_Minh |
| Git / working tree | Remote `audit-E2E@6304243787b6d8d62618f8279b24d128ec5ff38b`, fast-forward15 commit; sạch trước sửa. Khi chạy: baseline + source/test/runner VP-24 chưa commit, `sourceDirty=true`. Không gán artifact cho baseline sạch. Commit bàn giao ghi ở cuối phiếu. |
| Quyết định môi trường | Người dùng trả lời trong chat **“Dùng demo Docker cô lập hiện có”**. Quyết định lưu DECISIONS.md. Phiếu dở của đồng nghiệp tại `../2026-12-04-234556-ed71086/run.md` giữ nguyên. |
| Artifact | [Manifest SHA/toolchain](manifest.json), JAR/SPA/image ID trong [D4 runtime](d4-acceptance/result.json). Java runtime image cũ chỉ cung cấp JRE; JAR mount là bản build mới, không dùng nghiệp vụ của image cũ. |
| OpenAPI | 3.1.0/info1.2.0; SHA256 `ae2708afcde955d9970ea2b0176340a8b718eb5e1bd6e0f5290461a272945d67` |
| Topology | `banking-qa-vp24-61a45433` và project `-restore`, Nginx1.28.3 ghim digest, PostgreSQL16.15/Flyway27 UTC, business date Asia/Ho_Chi_Minh. Ingress HTTPS18443/HTTP18089 chỉ loopback; DB/BE/SMS không publish. Spring demo duy nhất, seed tắt sau pha local khởi tạo. [Controls đã lọc](deployment-controls.json). |
| Dữ liệu | LocalQaSeed:6 actor tổng hợp,2 account, mở đầu sender50M/receiver0; limit fixture20M/50M không là bằng chứng cấp default. D4 chuyển10M sau OTP; marker2000,02 sau backup cố ý mất khi restore. Không dùng dữ liệu/tiền thật. |
| Browser | Chrome158.0.8127.108/Playwright1.62.1,1440×900, vi-VN/Asia_Ho_Chi_Minh. SPA build API mode, MSW tắt,0 service worker. Node kiểm CA và hostname localhost; Chrome chỉ ghim SPKI cert riêng. Không chứng minh CA công cộng/production. |
| Nguồn | VP-24; Security §§4/6/8/10.2; Deployment §§5/6/8/9/11; Test plan §7.5/D4; Modules contract §§5/11/12; common-readiness; group07; FE-AUTH/FE-TEST/FET-01/13/15. Truy vết AC-023/024/028/029/030/032/033, NFR-007/013–023. |

## 2. Thay đổi và kết quả kiểm

- Nginx chỉ nhận TLS1.2/1.3; TLS1.0/1.1 và CBC bị từ chối. Bổ sung HSTS includeSubDomains, CSP, cache no-store cho API. Ghi đè forwarding tại proxy và giữ app `forward-headers-strategy=none`; probe spoof header vẫn chung quota.
- FE đọc nonce do ingress thay trong meta HTML, truyền cho Ant Design; Zod chạy `jitless`. CSP không bật `unsafe-inline`/`unsafe-eval`, chỉ thêm nonce CSS và `img-src self data:` cho component. Không đổi contract auth, quyền hay luồng tiền. [Ảnh account đã xem trực quan](d4-acceptance/account-mask.png).
- Runner bổ sung kiểm CSP thực/nonce của style, TLS cũ/CBC, quota429, step-up binding mới, hash runtime, snapshot tài chính có expected độc lập. GnuPG dùng homedir ngắn; verifier Java biên dịch ở host và chạy read-only trong mạng Docker kín. Không mở cổng DB để lách kiểm chứng.
- Assertion Flyway của `TransferT0T1PostgreSqlIntegrationTest` còn26 dù migration V27 đã có từ VP-16; sửa thành27 và chạy lại nguyên suite. Không sửa migration đã phát hành hoặc mã nghiệp vụ BE.

| Kiểm tra / lệnh | Thực tế | Bằng chứng |
|---|---|---|
| Gradle `bootJar --offline --no-daemon --max-workers=1` | exit0; đóng gói JAR hiện tại | checksum trong runtime |
| BE security/crypto/transport/role/log + verifier regression | **141/141**,0 fail/skip, exit0, `--rerun-tasks` | [summary](regression/summary.json),[log lọc](regression/gradle.log), JUnit trong cùng thư mục |
| BE TransferT0T1 + AuditModule PostgreSQL | Lần đầu30Pass/1Fail ở assertion V26; sau sửa **31/31**, exit0 | [đỏ](proof-audit-red/summary.json),[xanh](proof-audit-green/summary.json) |
| Customer PII PostgreSQL | **8/8**, exit0: email/name/phone ciphertext, decrypt/IV/masking/tamper/rollback bằng provider thật | [summary](customer-pii/summary.json) |
| `pnpm check` | lint/typecheck/API drift/format/test/build đều exit0;45 files/**272 tests** | manifest ghi SHA log riêng; warning bundle lớn có từ trước, không miễn gate |
| `node d4.mjs STATE OUTPUT` | **11 nhóm Pass**, CSP violation0; header/session/CSRF/428/ownership/role/self-approve/export/429/logout | [D4 cuối](d4-acceptance/result.json) |
| `python3.12 restore.py STATE D4 OUTPUT` | exit0; backup GPG AES256, pg_restore single TX, source503, DB mới, smoke HTTPS healthUP | [DR cuối](dr-acceptance/restore.json),[smoke](dr-acceptance/smoke/result.json) |
| Python compile / Node syntax / `git diff --check` | exit0 | kiểm lại trước commit; không dùng mock để kết luận tiền/audit |

Lệnh BE đầy đủ và từng testcase nằm trong summary. Java21 + DOCKER_HOST unix:///Users/dllv/.docker/run/docker.sock; Gradle offline và một worker. Hướng dẫn build/stack/D4/DR có thể tái lập ở [QA README](../../../vu%20phuong/qa/vp24/README.md). Mỗi D4 bắt đầu trên DB mới; không reset các counter/limit để làm test xanh.

## 3. Matrix SEC-CHK-01–08

| Mục | Trạng thái / mức chứng minh | Evidence và giới hạn |
|---|---|---|
|01 Password/OTP/lock | Pass cho password+OTP hiện có | DB Argon2id flags,5 lần sai →401×4/423, lockedUntil xấp xỉ10phút và AUTH_LOGIN_FAILED/AUTH_ACCOUNT_LOCKED bền. Provider regression có proof/attempt lifecycle; trusted device/FIDO vẫn VP-23C. |
|02 Session/CSRF | Pass demo HTTPS | Cookie DB_SESSION HttpOnly/Secure/Strict/Path=/Max-Age28800, không cấp cookie trước OTP; session/account deep link; thiếu/sai CSRF403 không có transfer; logout204 rồi401. Không thay QA HTTP cũ thành TLS Pass. |
|03 Step-up | Pass | 428 không có transfer →verify200 →201 →replay201 byte-exact; consumed_at có1, binding key/body mới nhận428 với challenge khác và vẫn chỉ1 transfer. Transfer lookup proof ở server theo actor/key/hash; header X-Step-Up-Challenge thuộc Admin sensitive action. T0/T1 PostgreSQL kiểm mismatch409/consume atomic. |
|04 Ownership | Pass | CUSTOMER đọc account khác403 AUTH_FORBIDDEN; SECURITY_ACCESS_DENIED C3 cùng correlation, không lộ PII. |
|05 RBAC/maker-checker | Pass cho lát hiện có | CUSTOMER admin403; checker tự duyệt proposal của mình409 ROLE_CONFLICT, approval vẫnPENDING, C3 bền; matrix PostgreSQL kiểm role/privilege. Không mở quyền tra cứu staff chưa chốt ở VP-23A/B. |
|06 Crypto/masking | **Chưa đạt toàn bộ** | Accounts/name/phone ciphertext+blind-index, API/account/CSV masking đạt; regression Crypto kiểm AES-GCM/HMAC/tamper. **emailFixtures=0**, schema không có `national_id_enc`; CUS-OI-01 đã ghi lệch nguồn. Người dùng chốt “Giữ CCCD mở, không thêm trường trong VP-24”, đã lưu DECISIONS.md. Email đã kiểm riêng qua CustomerPiiPostgreSqlIntegrationTest với provider/PG/crypto thật, không coi đó là fixture Chrome demo; cần owner chốt phần CCCD; không suy từ độ dài ciphertext thành đủ mọi PII. |
|07 Secret/log | Pass trong lượt và dữ liệu thử | Scan cả log BE/ingress nguồn+restore và artifact theo secrets runtime, full account/phone; không lưu OTP/cookie/CSRF/key/header nhạy cảm. Controls lưu hash và metadata đã lọc. Không phải chứng nhận không rò rỉ cho mọi input hoặc kiểm dependency release. |
|08 Immutable/chain | Pass trên DB restore riêng | App UPDATE/DELETE/TRUNCATE cả audit/ledger đều bị từ chối(6), owner DELETE có row bị append-only chặn(2); chuỗi audit **28/28 Pass**. Clone DB `vp24_tamper` sửa record_hash bằng superuser → canonical JDBC verifier **MISMATCH/RECORD_HASH**, DB sạch kiểm lạiPass. Không chỉnh lại chain hỏng, không phá dữ liệu run khác; không chứng minh external anchor/retention. |

## 4. DR và đối soát tài chính

Backup đo tại DB nguồn `17:23:40.574239Z`; dump+GPG hoàn tất17:23:41.415777Z. Marker mới commit sau backup; mốc DB trước fault17:23:43.362201Z. **RPO upper bound2,788s** dùng thời điểm ngay trước dump làm cận bảo thủ. Cố ý mất **1 marker transfer đã commit** khi restore; không tuyên bố zero data loss.

RTO từ17:23:43.370507Z (bắt đầu dừng BE nguồn) đến17:24:13.322942Z (HTTPS smoke đạt), monotonic **29,953s**, trong30phút. Đây là drill stop-service + pg_dump/restore nhỏ, không đo PITR/lịch backup hay DR đa vùng. [Timeline](dr-acceptance/restore.json).

[Before](dr-acceptance/before.json) = [restored](dr-acceptance/restored.json): sender40M, receiver10M, tổng50M không âm, available=ledger; đúng1 transfer COMPLETED10M,2 ledger DEBIT/CREDIT đúng account/sequence/currency/correlation/balanceAfter; movement1; idempotencyCOMPLETED201; reservationSETTLED/effectCount1; CUSTOMER usage delta10M/count1; C1 CREATED+COMPLETED; outbox1 SENT với tài khoản đích masked. Ngoài equality, runner kiểm expected từng giá trị và tổng số row toàn DB. Marker chỉ có trong nguồn, vắng trong DB restore.

DB/schema, tiền và audit đã được kiểm **trước khi mở ingress restore**. Nguồn khi fault trả503 SERVICE_UNAVAILABLE, một X-Correlation-ID đúng và Retry-After2. Sau phục hồi, đăng nhập OTP qua HTTPS và API health200/UP, audit read có dữ liệu. Chỉ role app quyền hạn thấp được verifier dùng đọc dữ liệu; root container phụ chỉ chạy verifier mount read-only, không cấp thêm quyền DB.

| DVT | Kết quả |
|---|---|
|001/002/008 | Demo config/topology/least privilege/secret file controls đã lọc. Chỉ ingress bind loopback, key/config bên ngoài repo, state0700/config0600; không xác nhận secret manager hoặc chứng chỉ công cộng. |
|003 | API health503 khi backend dừng, health200/UP sau restore bằng auditor, không có success giả. |
|004 | Fresh Flyway27 và restore schema được validate bởi app; không sửa migration. Không thực hiện thêm một bài nâng cấp/rollback version cũ. |
|005 | **Pass drill demo** RTO/RPO như trên, backup tách volume/mã hóa, restore thực sự vào volume mới. |
|006 | DR không duplicate debit, financial snapshot/ledger/audit đúng. Các cửa sổ crash/recovery khác theo VP-09, không nhận là chạy lại chúng ở đây. |
|007 | Đã kiểm health/JSON HTTP events/log hygiene; chưa diễn tập alert vận hành đầy đủ. |
|009 | Có artifact SHA/migration/evidence và DR; chưa phát hành/rollback một phiên bản app cũ hoặc nghiệm thu cloud release gates. |
|010 | Không đo chi phí/scale ở VP-24; tải D5 theo VP-22. |

## 5. Lịch sử lỗi và giới hạn

| Run | Kết quả thực / nguyên nhân |
|---|---|
|d4-baseline | Runner cũ báoPass nhưng probe bổ sung thấy CBC được nhận và thiếu CSP/HSTS includeSubDomains: [header/cipher](baseline-ingress.json). Không dùng Pass cũ để tuyên bố đủ D4. |
|d4-strict-red | Runner mới trên Nginx cũ fail đúng do CBC được nhận; resultFAIL giữ nguyên. |
|csp-initial | Strict CSP chặn AntD style inline và probe eval của Zod: [violation](csp-initial.json),[ảnh](csp-initial.png). |
|d4-final-01 | Style nonce đã khớp nhưng data image của component bị chặn; bổ sung riêng img-src data:, vẫn cấm inline script/eval. |
|d4-final-02 | Assertion mở rộng của runner nhầm409 cho request transfer chưa có VERIFIED proof tương ứng; thực tế428 đúng lookup server theo API§8.3.1/Modules§5.2. Sửa test theo contract, không sửa app để ép409. |
|dr-baseline | pg_dump exit0/GPG exit2: homedir dưới /var/folders quá dài khiến gpg-agent Unix socket không tạo được. Probe cùng input có homedir ngắn exit0. |
|dr-verified | Assertion fixture mới nhầm maskedAccount là nguồn; payload runtime dùng đích masked. Kiểm lại semantics adapter, sửa expected đích. Không có biến động tiền do lỗi validator. |
|dr-02 | Backup/restore/financial equality đạt; owner DELETE WHERE false không chạm row nên không kích row trigger audit. Sửa probe DELETE có row trong transaction rollback. Diagnostic sau sửa: cả2 append-only chặn, canonical verifierPass. |
|d4-verified / d4-acceptance / dr-acceptance | Hai D4 trên DB mới đạt11 nhóm; DR acceptance mới từ đầu đạt sau các sửa trên. Chỉ dr-acceptance dùng kết luận RTO/RPO cuối. |

Không nâng timeout sản phẩm, nới quota hoặc tắt CSRF. Không thêm national ID/PII, public API, module contract hay migration mới. Retention/archive/legal hold/manifest/external anchor giữ **Blocked theo VP-23E**; trusted device/target/provisioning giữ VP-23 tương ứng. AC-030 không đạt toàn bộ vì SEC-06 còn mở; AC-029 không được đóng bởi backup drill. Review Security/DevOps và merge/push chưa được thực hiện.

## 6. Review và bàn giao

Đã đọc diff theo correctness/readability/module boundary/security/performance: chỉ FE CSP bootstrap + QA topology/runner + sửa assertion version. Browser kiểm nonce và không có CSP violation; crypto/transaction/role tests thực, không đổi production money path. Không thêm dependency. Cần reviewer xem phần môi trường local, hạn chế fixture PII và cấu hình nonce trước khi dùng ingress khác.

Cleanup exit0; [không còn container VP-24 chạy](cleanup.json). Log và artifact scan đã lọc đạt; private volume/state giữ ngoài repo. Source/QA/docs bàn giao tại `8c4f8b0dab6efeb80a8b1f93f24124bdc27601c2`; các source hash trong manifest khớp commit này. Evidence được lưu ở commit kế tiếp. Chưa push/merge. Các volume và private state giữ ngoài Git để điều tra; không publish backup, key, config hoặc log thô.

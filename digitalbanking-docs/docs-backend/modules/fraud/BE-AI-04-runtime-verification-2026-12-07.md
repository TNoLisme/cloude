# BE-AI-04 — Kiểm chứng runtime và khôi phục QA ngày 07/12/2026

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

> **Mốc tiếp nối run-04:** image hiện tại89f30dcb…/914class+SQLV32khớp source, SystemOneQAON qua proxy đã duyệt. API scenarios-v2 dùng kết quả provider để bổ sung reviewRecommended trong allowlist rule; hosted SUCCESS/TIMEOUT thật, false khi điểm chưa đạt0.400. V32 worker binding ghép trace qua restart, transferQA1M/refTXN23417730JP9D01P1VLQ9 và replay không trừ thêm; audit/ledger invariant đạt. [run-04](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md) ghi exactchecks/latency và phần browser/SLA/review chưa đạt. Run-03 bên dưới là lịch sử trước bước này.

## Trạng thái mới nhất — run-03 ngày07/12, 13:47–13:50 Asia/Bangkok

- Build lại Dockerfile chính thức thành công, không đổi TLS/proxy/trust configuration. Không xác định nguyên nhân lỗi TLS tạm thời trước đó. Sau review đã bổ sung guard history/third flag, owner lookup, từ chối snapshot trên account đã có activity/balance và kiểm shape/identity khi seed lặp.
- Image history `sha256:004c43f9342633ec79b002a3222976055bb0416c1bca2344cb7cec3151ae6560`;913 class khớp source compiled,0lệch. JAR SHA256 `d9bf442405aa7447a2440f9aab24880232f680a6d0c8bcb114c6b8426e0dba81`. Không chỉ suy từ tag/health. Lệnh artifact extraction đầu dùng `jar --dir` không hỗ trợ trên JDK21, đã đổi working directory để extract thành công; không thay source/image.
- `LocalQaSeedPostgreSqlIntegrationTest`:15tests pass,0fail/skip; gồm validator/writer audit thật và rollback toàn fixture khi audit lỗi sau append. Test dùng DB Testcontainers sở hữu riêng. Lượt compile sau đó test UP-TO-DATE, không cộng test hai lần.
- `Deploy-AdvisoryQa.ps1` dùng credentials DPAPI có sẵn, không tạo DB/đổi key; chỉ backend/SMS. Đã deploy vào `advisory_scenarios_qa_20261207`, giữ PG StartedAt/volume/DB cũ. SMS đã restart riêng do compose lần đầu thấy config không đổi và giữ process cũ; script sau đó dùng force-recreate riêng hai service để load allowlist đúng.
- Seed tạo9actor/5customer và9historical transfer. `Test-AdvisoryQaAccess.ps1 -VerifyHistory` login/OTP thật: nguồn0016→0017/0018,1M lần lượt C3/C4 WARNING, question null;999.999 ở mỗi đích NO_WARNING. Số dư nguồn17.3M không đổi bởi advisory. API không tạo transfer.
- Read-only Java probe `scripts/VerifyAdvisoryQaHistory.java` dùng `banking_app`, repeatable-read: full audit chain PASS,9fixture transfer/18ledger/9audit/0unbalanced. Audit occurred_at phản ánh seed thực tế, không phải thời điểm transfer lịch sử.
- Seed13:47:29.556511 ngày07/12; C3 deadline14:03:29.556512 cùng ngày; C4 deadline01:37:29.556512 ngày08/12, theo Asia/Bangkok với QA defaults/draft1M. Không refresh timestamp. Workflow tạo bộ fixture mới lâu dài chưa có.
- Browser qa-receiver thật đã kiểm post-fix C5/Không, unchanged-draft không hỏi lại, reset amount→NO_WARNING copy và đổi recipient→C1 banner-only. Sau user login qa-history-sender, browser13:54–13:55 đã kiểm0016→0017/0018 tại1M: banner C3/C4 đúng copy, không câu hỏi, confirm enabled;999.999 ở mỗi đích hiện NO_WARNING copy. Kiểm trước deadline, chỉ review, không tạo transfer. Không có network capture chứng minh số POST ở browser; source/component xác minh một request. SystemOne runtime vẫn OFF.

Bằng chứng chi tiết và giới hạn: [run-03](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md). Các phần run-01/run-02 dưới đây là lịch sử; task cha/review/merge chưa đóng.

> **Bổ sung sau run-01:** user bàn giao browser C1/C2/C5 đã chạy, gồm một transfer C2 mô phỏng; SystemOne hosted chỉ được kiểm riêng với payload tổng hợp. Phiên tiếp tục chưa chạy lại browser hoặc hosted provider. Xem [run-02](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-02.md). §7 bên dưới là trạng thái cũ run-01. Fixture lịch sử C3/C4 đã được duyệt nhưng chưa triển khai.

## 1. Revision và ủy quyền

HEAD `6b1ada9c5aa076f362df33dd015417579dd9f449`, working tree dirty gồm thay đổi scenario có sẵn và thay đổi QA của lượt này. Không stage/commit/push/reset/worktree/subagent. Ngày theo Asia/Bangkok.

User yêu cầu đối chiếu source/runtime, không suy từ tag/health, không đọc secret container, sửa hash hoặc xóa/reset volume. Sau khi xem phương án, user duyệt **DB mới cùng stack và fixture thứ ba**, tiếp đó cho agent chạy thiết lập. DB/volume cũ được giữ. Không coi user đã ký nghiệm thu nghiệp vụ/production/privacy.

## 2. Đối chiếu image trước khi sửa seed

- Container `advisory-shadow-qa-backend-1` dùng image ID `sha256:c588bd5c2c408de2c4fc438f137a5142b1d5e42f75a7d66ba5aec45c138758eb`, tag `digitalbanking-backend:advisory-scenarios-qa-c5-6b1ada9c`. Không có bind mount đè ứng dụng. Image không có labels hoặc build-info/git.properties chứng minh source revision.
- Copy riêng `/app/app.jar` để kiểm mã ứng dụng. JAR SHA256 `07b71b6c93b0238625ce57be00a8ec3bdfa87b72bd0498f20359b1288dbf07a6`.
- Sau Gradle `--rerun-tasks`, **910 class com/simulatedbank trong JAR khớp byte với class source freshly compiled, 0 lệch/thiếu**. Bao gồm scenario policy, orchestration, controller, SQL history và LocalQaSeed. Đây là bằng chứng class triển khai, không phải source manifest của toàn image/resources/dependencies.
- Runtime `/v3/api-docs` trả 200 và có parameter `X-Advisory-Capability` cho endpoint advisory. Đây là schema sinh từ controller, không thay contract YAML chuẩn và không chứng minh C5 positive.
- GET session và POST advisory chưa đăng nhập ở cả hai capability mode đều trả 401. Không tạo session giả để gọi route.

Lệnh mục tiêu từ backend với Java21:

```powershell
.\gradlew.bat test --tests '*AdvisoryScenarioPolicyTest' --tests '*TransferRiskAssessmentControllerTest' --tests '*TransferRiskAssessmentTest' --rerun-tasks --console=plain
```

Exit0, BUILD SUCCESSFUL 1m16s. Policy8 + controller14 + assessment7 = **29 test mục tiêu đạt**, kèm architecture22, không fail/skip. Đây là test source với class đã đối chiếu JAR, không phải browser test.

## 3. Nguyên nhân mất truy cập và thay đổi QA

`LocalQaSeed` thấy đủ fixture thì return, không rotate password. AuthController/OpenAPI runtime không có reset-password route. PasswordHistoryService là component cần caller đã xác thực và contract audit; không gọi trực tiếp để né login.

Seed ban đầu có sáu user nhưng chỉ hai customer; các account0012/0013/0014 cùng owner. Đã bổ sung tùy chọn `APP_QA_ADVISORY_THIRD_CUSTOMER=true`, tạo `qa-forward` với user ID `9000000000000013`, phone0900000013, account0015 và customer riêng. Guard chỉ nhận đúng tập sáu/bảy user ID/username đã biết; tập user lạ hoặc thiếu bị từ chối. Guard không tự chứng minh mọi dữ liệu trong mọi bảng đều synthetic. Ở lượt này, DB mới được tạo rỗng rồi migration/seed có kiểm chứng trước khi ghi transfer. Seed lặp không đổi hash, xóa tài khoản hoặc đổi số dư cũ. Cờ tắt không xóa fixture đã tạo.

SMS QA bổ sung số fixture thứ ba vào allowlist. Test mailbox chạy server riêng cổng động, kiểm phone mới nhận OTP qua mailbox token hợp lệ và phone ngoài fixture bị từ chối. Không dùng token/OTP thật trong test này.

Credential DB lấy đúng cấu hình dự án để đăng nhập bằng password PostgreSQL, không lấy secret từ container. Tạo QA password/SMS token mới, lưu SecureString qua Windows DPAPI trong `build/advisory-qa/credentials.clixml` trước khi sử dụng. Đường dẫn đã gitignore, không in giá trị. Các key PII/HMAC mới chỉ dùng DB mới. Không thay password/role của cluster hiện có.

Scripts được bổ sung:

- `Set-AdvisoryQaCredentials.ps1`: nhập trực tiếp hoặc `-UseProjectDatabaseConfiguration`; không ghi đè credential file đã tồn tại.
- `Restore-AdvisoryQa.ps1`: kiểm project/volume, xác thực ba role trước mutation, từ chối target DB đã tồn tại, tạo schema/quyền theo init hiện có; chỉ recreate backend/SMS với `--no-deps --no-build`.
- `Copy-AdvisoryQaPassword.ps1` và `Copy-AdvisoryQaOtp.ps1`: copy vào clipboard, không echo secret. OTP phải tương ứng login challenge mới nhất; không coi OTP cũ đã dùng là còn hợp lệ.
- `Test-AdvisoryQaAccess.ps1`: login/OTP đúng actor, kiểm account fixture và capability; `-ExerciseC5` có một transfer synthetic bền vững, dùng key cố định để replay khi chạy lại.

## 4. Test fixture và PostgreSQL độc lập

```powershell
.\gradlew.bat test --tests '*LocalQaSeedPostgreSqlIntegrationTest' --tests '*JdbcTransactionHistoryPostgreSqlIntegrationTest.incomingBoundaryAndMatchingAreScopedAndCompleted' --tests '*JdbcTransactionHistoryPostgreSqlIntegrationTest.c5RecognizesDifferentAccountsOfSameCounterpartyAndAmbiguousMatches' --tests '*AdvisoryAssessmentTracePostgreSqlIntegrationTest.scenarioTracePersistsAndRequiresStaffFraudPermission' --tests '*AdvisoryAssessmentTracePostgreSqlIntegrationTest.warningScenarioTraceStoresCaseCode' --console=plain
python -m unittest discover -s docker/qa -p test_sms.py
```

Gradle exit0, 1m43s: seed6 + SQL C5/window2 + trace/RBAC2 = **10 mục tiêu đạt**, kèm architecture22, không fail/skip. Đã đọc container setup: Testcontainers sở hữu riêng DB, Flyway clean/delete chỉ trên DB của test, không dùng15434 hoặc DB QA hiện hữu. Python **2/2 đạt**. PowerShell Parser kiểm hai script thiết lập/restore không có lỗi parse; các script đã chạy được tới kết quả ghi bên dưới. Không cộng test giữa lượt như số test độc nhất.

## 5. Image/DB sau khôi phục

Build đúng Dockerfile repo, `docker build --pull=false -t digitalbanking-backend:advisory-scenarios-qa-third-6b1ada9c .`, exit0. Không bỏ TLS/proxy; build `bootJar -x test` không thay test ở trên.

- Runtime image ID `sha256:c2f3a1ecd5c9ac2eceebaaba4245545e5bc55b74875fe55d6d87605d0e17c400`.
- JAR mới SHA256 `290e8e718a1ee601a12254460b41b7e35938ced1352a9de33be20bc56147ed4a`, **910 class khớp source vừa compile, 0 lệch**.
- DB mới `advisory_scenarios_qa_20261207`, DB cũ `digital_banking` không bị xóa hoặc sửa credential.
- PostgreSQL giữ StartedAt `2026-12-07T01:11:01.401773165Z` và volume `advisory-shadow-qa_postgres-data`. Backend mới StartedAt `2026-12-07T03:24:53.054215942Z`. Không recreate PostgreSQL.
- Port vẫn BE18083 / PG15434 / SMS18084. SystemOne QA tắt, scenario và third-customer bật theo các flag không nhạy cảm được đọc riêng.

FE5186 ban đầu bị backend từ chối Origin: allowlist thực tế là `http://localhost:5173,https://localhost:8443`. Đã chạy FE từ source hiện tại tại **http://localhost:5173**, Node22.14.0, proxy18083, mocks tắt và scenarios bật. Không sửa CORS, TLS hoặc auth. Server5186 cũ không bị dừng; dùng5173 cho lượt QA này.

## 6. HTTP runtime có xác thực

Chạy `scripts/Test-AdvisoryQaAccess.ps1 -ExerciseC5`. Không đọc credential container, không tạo token ngoài login/OTP. Bốn login `qa-sender`, `qa-receiver`, `qa-forward`, `qa-admin` đi qua password → OTP mailbox có token → verify → session/CSRF; đúng fixture user ID và ba customer khác nhau.

- Một transfer synthetic 1.000.000 VND sender→receiver, reference **TXN401450813AEFK95V1W6Z**, key `qa-c5-runtime-20261207-incoming`. Đây là dữ liệu bền vững QA mới, không tuyên bố rollback.
- Nháp receiver→forward cùng số tiền trả **WARNING / C5 / RECENT_INCOMING_FORWARD**.
- Nháp receiver→sender (cùng đối tác của chặng vào) trả **INSUFFICIENT_HISTORY**, không gán C5.
- Combined trả **UNAVAILABLE**, case/question null; SystemOne đang tắt nên không chứng minh provider thật.
- Legacy không capability trả **INSUFFICIENT_HISTORY**, không có field caseCode.
- ADMIN đọc được trace với policy snapshot caseCode C5; CUSTOMER đọc trace bị403.
- Sau các advisory, sender49M, receiver1M, forward0; available và ledger balance khớp cho ba account. Advisory chưa tạo khoản receiver→forward.
- Draft kiểm lại `qa-c5-31cae959877b4c05aa5b78097a2387fd`.

Hai lần lỗi được giữ rõ: lần đầu HTTP login dùng Origin5186 bị403 trước khi xác thực; lần tiếp theo kiểm C5 đạt nhưng harness legacy phát hiện field do PowerShell WebRequestSession giữ header capability giữa request. Đã bỏ header đó trước mỗi request và chạy lại, exit0. Lượt chạy lại dùng **cùng key transfer**, không ghi thêm khoản vào. Không sửa backend để làm xanh lỗi harness. Vì incoming đã tồn tại, capabilityBefore ở lượt cuối là WARNING, không phải mẫu fresh.

## 7. Browser và acceptance còn mở

Browser chính thức đã mở form login QA. Công cụ paste báo clipboard ảo trống trong khi password đã copy vào clipboard Windows; không lấy secret ra chat để đi vòng hạn chế. Chưa có bằng chứng browser login/OTP/review, chưa coi HTTP là thay thế UI. Cần người dùng hoàn tất bước nhập password/OTP trên trang5173 rồi trả quyền để tiếp tục.

Chưa nghiệm thu toàn C1–C5 hoặc toàn task: C1/C2/C3/C4 browser/paired fixtures, provider thật/combined timeout, replay cùng snapshot/budget, tải/pool/queue, privacy/retention và owner review vẫn cần bằng chứng riêng. Kết quả lượt này xác nhận image/source, khôi phục đường login thật và C5 HTTP với fixture hợp lệ.

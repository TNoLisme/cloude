# FE-REL-V1-AI-ADVISORY — Run 03: đồng bộ timeout SystemOne

## 1. Định danh, mục tiêu và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày | 09/12/2026, Asia/Bangkok / UTC+7 |
| Source nền | `6503c165`, working tree dirty; không gán thay đổi/test mới cho commit nền |
| Quyết định người dùng | Chat 09/12: SystemOne 4s, assessment backend 4500ms, FE 5000ms; phải kiểm đường nạp/runtime an toàn, không chỉ YAML |
| Phạm vi | Hai cấu hình timeout/budget, đường nạp trực tiếp/Compose/deploy/hosted, test và docs/evidence |
| Không đổi | Threshold 0.70/0.90, rule/provider semantics, endpoint/model/key, auth/CORS, ledger/OTP/transfer, migration, dependency |
| Mức chứng minh | Source + Spring binding/local stub + synthetic hosted adapter + container environment/image/DB metadata; không bank assessment API/browser |
| Task cha / tracker | [03-work-tracker.md](../../../management/03-work-tracker.md) — không đóng nghiệm thu AI/SLO |
| Evidence trước | [run-02-hosted-diagnosis.md](../2026-12-08-6503c165/run-02-hosted-diagnosis.md), giữ nguyên phép đo lịch sử |

Nguồn áp dụng đã đọc/truy vết: AGENTS, DECISIONS DEC-AI-04/05, BE-AI-05, API/module/security/advisory contracts đã đọc ở phần trước của lượt; FE README/lifecycle/template/tracker; application/AppProperties, hai factory, service/adapter/parser/tests, panel FE, Compose base/QA/scenarios và deploy script. Không có `.codegraph`, không index. Không tìm thấy `Test-AdvisoryHosted.ps1`; helper hosted thực tế là test opt-in `SystemOneDiagnosticsTest`.

## 2. Hiện trạng trước sửa và readiness

- Có 45 file staged từ trước và thay đổi diagnostics/docs chưa stage; không staging thêm. `.env` gitignored.
- YAML/AppProperties và overlay QA đã đúng 4/4500; `.env`/example trước lượt là 2/2000. Hai dòng local/example đã sửa ở phần trước của lượt và được kiểm lại bằng whitelist; không format lại file.
- QA runtime trước recreate vẫn 2/2000. Sửa host `.env` không tự đổi container environment.
- QA dùng image `digitalbanking-backend:advisory-scenarios-qa-history-run10`, digest `sha256:f435c0e102f407a7107b89b89e87ab47f7eb86225365e665255cdb5a5fb2f5f6`, healthy.
- DB `advisory_scenarios_qa_20261207` có 32 migration entries thành công, cuối V32. Image đã chạy với DB này và JAR chứa V27/V30/V31/V32; không V40. Không deploy source mới/V40 vào DB cũ.
- Source scenarios-v4/recipient activity và QA image cũ là hai revision khác nhau. Đồng bộ timeout không giải quyết lệch capability/runtime đó.

## 3. Bảng nguồn cấu hình và cách nạp

Đơn vị hai số BE trong bảng: timeout giây / assessment ms.

| Nguồn | Trước | Sau | Cách nạp đã xác minh / giới hạn |
|---|---|---|---|
| Default application.yml | 4 / 4500 | 4 / 4500 | YAML loader + Spring context binding kiểm default và explicit environment; chỉ sửa comment bỏ ước lượng provider 0.5–2s không có SLA |
| AppProperties | 4 / 4500 | 4 / 4500 | Context test không property override xác nhận record defaults; factory dùng giá trị bound |
| `.env` local | 2 / 2000 | 4 / 4500 | Kiểm đúng hai dòng; gitignored; hosted loader nạp whitelist thật. Spring Boot không tự đọc file này |
| `.env.example` | 2 / 2000 | 4 / 4500 | Đã sửa hai dòng, không thay provider/key/model |
| Compose base | Không forward hai biến | Forward default 4 / 4500 | Thêm hai environment mappings; local interpolation dùng process environment ưu tiên hơn `.env` |
| Overlay scenarios QA | 4 / 4500 | 4 / 4500 | Ghi đè mapping base bằng literal; recreate và container env đã xác nhận |
| Deploy script | Bốn biến provider từ local, budget/timeout từ overlay | Không đổi cơ chế | Dùng đúng image hiện có qua `-Image`, `-EnableSystemOne`; protected credentials cũ, no-default-env interpolation, không đọc secret container |
| Hosted helper | Timeout default 4, chain lấy assessment = timeout | Timeout 4, assessment default 4500 và env override độc lập | Chain đọc `APP_TRANSFER_ADVISORY_BUDGET_MILLIS`; probe thật ghi `timeout_s=4 assessment_budget_ms=4500` |
| QA image đóng gói | Default 2 / 2000 | Vẫn default lịch sử 2 / 2000 | Cố ý không rebuild; JAR placeholders hỗ trợ override environment. Không dùng default của image để suy runtime |
| Backend QA container | 2 / 2000 | 4 / 4500 | `printenv` whitelist sau recreate; flags true/true, backend healthy; image digest giữ nguyên |
| FE source/test | 5000ms | 5000ms | Hằng số được test; timeout abort/stale guard/confirm kiểm DOM. Không restart/kiểm tab browser đang chạy của user |

Đường Spring trực tiếp: export environment rõ ràng hoặc dùng properties/CLI; YAML placeholders bind vào AppProperties, Fraud factory tạo Duration từ timeout, Transfer factory nhận budget. Không tuyên bố Gradle/bootRun tự tiêu thụ `.env`.

Đường QA deploy: `--env-file docker/qa/no-default-env.env` không tự nạp provider local; script nạp bốn biến provider theo whitelist và protected credentials vào process tạm, khôi phục trong `finally`. Timeout/budget do overlay literal quyết định, dù local hai dòng còn sai thì QA overlay vẫn thắng. Lệnh `compose config` không cấp credentials bị từ chối vì thiếu APP_QA_PASSWORD; không bypass requirement, không dump config. Deploy đúng quy trình có credentials cũ đã thành công.

## 4. Thay đổi code, deadline và semantics

- [compose.yaml](../../../../../digitalbanking-backend/compose.yaml#L49-L53): forward đúng hai biến cần thiết, không đổi timeout API/DB/OTP.
- [TransferAdvisoryConfigurationTest.java](../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/transfercandidate/web/TransferAdvisoryConfigurationTest.java#L107-L163): record default, YAML default, env target 4/4500, env khác default 3/3200 để chứng minh override được tiêu thụ; budget ngoài 50..10000 bị từ chối.
- [SystemOneDiagnosticsTest.java](../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/fraud/domain/SystemOneDiagnosticsTest.java#L178-L202): hosted chain nhận assessment budget riêng thay vì suy từ timeout provider.
- [application.yml](../../../../../digitalbanking-backend/src/main/resources/application.yml#L150-L168): giữ 4/4500, sửa comment giải thích budget chung và overhead, không đổi cấu hình khác.

Adapter giữ `min(configured timeout, remaining assessment budget)`, một deadline chung. Query/enrichment/config lookup đã tiêu được trừ trước provider; serialization/request setup cũng trừ deadline. Reserve trả kết quả của orchestration giữ nguyên; adapter giữ 200ms cho mỗi model chưa thử, không cấp lại 4s mỗi model. Các test ngắn có chủ đích vẫn giữ nguyên; không tăng thời gian để ép pass.

4s là configured cap, không hứa đủ 4s HTTP mỗi attempt. 4500ms không là hard deadline cho mọi DB/pool/scheduling wait. Provider lỗi/invalid không tạo score 0; rule fallback và provider-led 0.70/0.90 của source giữ nguyên. Confirm không phụ thuộc panel; cleanup/current/draft guard không đổi, UI khách không thêm technical terms.

## 5. Kiểm thử source/local

Java 21 theo toolchain người dùng; Gradle wrapper và dependencies hiện có. Không full suite/DB integration suite.

```powershell
.\gradlew.bat test --no-daemon `
  --tests '*TransferAdvisoryConfigurationTest' `
  --tests '*SystemOneAdvisoryClientTest' `
  --tests '*SystemOneDiagnosticsTest' `
  --tests '*SystemOneSyntheticContractTest' `
  --tests '*PreTransferAdvisoryServiceTest' `
  --tests '*TransferRiskAssessmentControllerTest'
```

Lượt đầu kết thúc 06:59:44 UTC+7: BUILD SUCCESSFUL; 6 lớp mục tiêu, 68 entries = 66 pass + 2 hosted opt-in skip, 0 fail/error. Configuration 9/0; Client 15/0; Diagnostics 6/0 với 2 skip; Contract 3/0; Service 15/0; Controller 20/0. Hai report architecture còn trong thư mục từ lượt khác **không cộng** vào kết quả task này. Có 4 compiler deprecation warnings ở test không thuộc phạm vi, không nâng dependency.

Local tests kiểm shared deadline, provider timeout/invalid/error không score giả, stop auth/rate-limit, fallback invalid-primary→valid-secondary, rule fallback và ma trận provider-led. Không suy stub thành kết quả hosted/fallback bank runtime.

FE Node 22.14.0, pnpm 10.34.9, lockfile/dependencies giữ nguyên:

```powershell
pnpm exec vitest run src/features/transfers/v1/PreTransferAdvisoryPanel.test.tsx src/features/transfers/v1/M5TransferPage.advisory.test.tsx --maxWorkers=1
```

Kết thúc 07:05:20 UTC+7: 2 files, 16/16 pass, 0 fail. Timer 5000, timeout abort/cleanup, generic UI, pending assessment không khóa confirm, stale/draft reset được kiểm DOM theo test. Không sửa FE code, không chạy lại full FE/typecheck/lint; không browser acceptance/live FE run.

## 6. QA runtime apply và bảo toàn

Lệnh đã thực thi sau kiểm readiness:

```powershell
.\scripts\Deploy-AdvisoryQa.ps1 -Image 'digitalbanking-backend:advisory-scenarios-qa-history-run10' -EnableSystemOne
```

Hoàn tất 07:00:03 UTC+7. Script chạy `up -d --no-deps --no-build --force-recreate --wait backend sms`. Backend và SMS healthy. Không rebuild/pull/deploy feature mới, không PostgreSQL restart, không reset/restore/repair.

| Kiểm tra | Trước | Sau |
|---|---|---|
| Backend image digest | f435c0e1…fb2f5f6 | Giữ nguyên full digest ở §2 |
| DB_NAME | advisory_scenarios_qa_20261207 | Giữ nguyên |
| PostgreSQL container ID | cff6e838f7d89536591e29545b7e185f883c5332c1f3529818a556a984a36213 | Giữ nguyên |
| PostgreSQL StartedAt | 2026-12-08T23:29:43.75304911Z | Giữ nguyên |
| Volume | advisory-shadow-qa_postgres-data | Giữ nguyên |
| Migration history | V32 cuối, 32 entries, success=true | Giữ nguyên |
| Backend env | timeout 2 / budget 2000 | timeout 4 / budget 4500 |
| Advisory/SystemOne flags | true / true | true / true |

Runtime chứng minh ở mức container environment + placeholders image + startup healthy; không gọi actuator env/configprops, không thêm endpoint/chẩn đoán production, không bank assessment API. Không khẳng định source mới/V40 đã chạy trên QA. JAR copy để đối chiếu config/migration đã xóa khỏi ignored build sau khi đọc; không để credential mới hoặc script tạm.

## 7. Hosted synthetic — đúng 1/3 HTTP attempts

Chỉ host đã duyệt, fixture cố định của run-02, không DB/PII/raw history. Whitelist từ `.env` đưa vào environment tạm; key không ở command-line. Chạy đúng test chain, không primary probe thêm, không retry săn SUCCESS.

```powershell
.\gradlew.bat test --no-daemon --tests 'com.simulatedbank.banking.fraud.domain.SystemOneDiagnosticsTest.hostedConfiguredFallbackChainUsesSharedBudget'
```

JUnit timestamp 2026-12-09T00:05:12.461Z; kết thúc 07:05:25 UTC+7, BUILD SUCCESSFUL. Test harness pass được đối chiếu với outcome riêng, không suy SUCCESS chỉ từ exit code.

| Attempt | Model | Config timeout | Assessment input | Attempt share | Setup | HTTP | Total adapter | Status | Bytes | Outcome/stage | Score |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | cf/@cf/cloudflare/clef-omni | 4s | 4500ms | 3599ms | 273ms | 2759ms | 3096ms | 200 | 133 | SUCCESS / complete | 0.0533 |

Content type application/json, exception class null, schema `root=OBJECT,answers=OBJECT,result.answers=MISSING,suspicious_transfer=OBJECT,type=STRING,noul=NUMBER`. Adapter cap 4s, trừ reserve 400ms cho hai model chưa thử → share khoảng 3599ms; serialize/setup tiếp tục tiêu phần đó. Primary thành công nên không gọi fallback. Không yêu cầu score vượt 0.70/0.90. Toàn testcase 4.436s gồm constructor/JVM test overhead, không đồng nhất với 3096ms bên trong adapter.

Đây là source adapter trực tiếp, **không phải bank API của QA image**, không thay runtime fallback/trace/browser/SLA evidence. JUnit XML đã đọc ngay sau hosted trước lượt local cuối ghi đè; số đo được lưu nguyên ở bảng này.

## 8. Docs, review, an toàn và bàn giao

- Cập nhật [BE-AI-05-integrated-systemone.md](../../../../docs-backend/modules/fraud/tasks/BE-AI-05-integrated-systemone.md) và tracker: đường nạp, runtime/image boundary, kết quả thực tế; đánh dấu phần cũ là lịch sử. Không sửa run-01/run-02 thành giá trị mới.
- Sự cố thao tác: một lần dùng read_file đã đưa nội dung `.env` chứa key vào kết quả công cụ, trái giới hạn người dùng. Đã báo người dùng, không lặp key/secret trong docs/evidence. Cần người dùng thay key theo quy trình của họ; không tự rotate hoặc đổi credential trong task này.
- Không add/commit/push/merge/stash. Index SHA256 trước và sau là `0B98EA25A80F10FE969D7CFC0B5C6A02DA622B8BBF97AB07AF22248EFAE92FD2`; staged 45 file giữ nguyên. `.env` vẫn gitignored; không unmerged entry.
- File touched của timeout task: ignored `.env`, unstaged `.env.example`, compose base, YAML comment, config test, diagnostics test untracked từ task trước, BE-AI-05/tracker, evidence này. Các sửa adapter/parser/client-test và evidence run-02 là có sẵn, không gán thành sửa mới của timeout task.

Ba trạng thái tách riêng: **đã sửa source/config trên đĩa**, **đã kiểm local và hosted synthetic**, **đã áp environment QA trên image cũ**. FE browser hiện tại không được restart/xác minh; bank API/source mới/V40, staff trace, end-to-end fallback, SLO và owner review còn mở. Không dùng timeout-sync để đóng task AI cha.

## 9. Xác minh cuối

Lượt backend local cuối sau thay comment YAML: BUILD SUCCESSFUL trong 1m16s. Đã đọc lại XML của đúng 6 lớp: 68 entries = 66 pass + 2 hosted skip, 0 fail/error; không có HTTP hosted mới. Không cộng hai lượt chạy thành số test độc nhất. FE giữ 16/16 pass; hosted chỉ 1 attempt như §7.

`git diff --check` đạt; không có unmerged entries. Index vẫn đúng SHA256 ở §8, **45 file staged nguyên trạng**; **9 tracked files có diff unstaged** (bao gồm thay đổi cũ), **3 untracked files** (diagnostics test, run-02 cũ, evidence run-03 mới). Local `.env` nằm ngoài các số trên vì gitignored. QA kiểm lại vẫn budget 4500 / timeout 4 / DB cũ; PostgreSQL ID và StartedAt không đổi.

Thay đổi mới của task này để review:
- [`.env.example`](../../../../../digitalbanking-backend/.env.example), [compose.yaml](../../../../../digitalbanking-backend/compose.yaml): unstaged.
- [application.yml](../../../../../digitalbanking-backend/src/main/resources/application.yml): giữ phần staged cũ, chỉ thêm unstaged comment.
- [TransferAdvisoryConfigurationTest.java](../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/transfercandidate/web/TransferAdvisoryConfigurationTest.java): unstaged.
- [SystemOneDiagnosticsTest.java](../../../../../digitalbanking-backend/src/test/java/com/simulatedbank/banking/fraud/domain/SystemOneDiagnosticsTest.java): vẫn untracked như trước, thêm nhận budget assessment độc lập.
- [BE-AI-05-integrated-systemone.md](../../../../docs-backend/modules/fraud/tasks/BE-AI-05-integrated-systemone.md), [03-work-tracker.md](../../../management/03-work-tracker.md): thêm docs unstaged, giữ phần có sẵn; evidence này untracked.

Không commit/push/stage, không nâng dependency. Chờ review người dùng, không tự nghiệm thu toàn bộ AI.

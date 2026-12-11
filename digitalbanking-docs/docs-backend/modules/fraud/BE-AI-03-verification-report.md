# BE-AI-03 — Verification và kết quả review trước PR

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

> **Đối chiếu mới07/12:** BE-AI-05/run-04 đã thay linkTransfer chờ150ms/SQL đồng bộ bằng worker + persisted exact bindingV32, kiểm late insert/recreated writer/DB lock và runtime qua restart. ADV-REV-01/02 không còn implementation cũ nêu dưới đây; enqueue vẫn best-effort trước commit. Runtime overlap classifier trả empty, không tự chọn version (ADV-REV-03); v2 timer đo orchestration (ADV-REV-05). Coverage mọi early-return/retention/privacy và production latency vẫn chưa được nghiệm thu. [Bằng chứng và giới hạn](BE-AI-05-integrated-systemone.md); giữ finding cũ để truy vết, không dùng mốc này làm owner sign-off.

> Ngày 05/12/2026 Asia/Bangkok · Codex · baseline b514ffe + working tree chưa commit.
> Task [BE-AI-03](BE-AI-03-implementation-and-review.md), nghiệp vụ [DESIGN-ADV-06](../../../docs-common/design/06.%20transfer-advisory.md).
> Kết luận: kiểm chứng một phần; Request Changes trước nghiệm thu/merge. Chưa có owner sign-off.

## 1. Baseline, phạm vi và nguồn

> **Bổ sung sau run-10:** Các kết quả E01–E05 dưới đây do lượt trước thực hiện, không phải test chạy lại trong lượt rà soát bổ sung. Người dùng đã yêu cầu xóa `digitalbanking-backend/ml/` sau đó; các script/test Python offline không còn trong working tree. Source cần được đối chiếu lại với snapshot và chạy lại gate trên commit dự kiến. Smoke test gateway ngoài repo chỉ kiểm tra kết nối/allowlist/auth với dữ liệu tổng hợp; chưa có security review hoặc load test gateway. Không ghi secret vào tài liệu.

Rà soát advisory Rule + SystemOne, feature sender/receiver, purpose và trace staff hiện có, hoàn thiện docs phục vụ review PR. Không coi HEAD b514ffe là commit chứa thay đổi: lúc bắt đầu có108 dòng git status; source mới có cả untracked. Không stage/commit/push/merge hoặc xóa thay đổi agent khác.

Đã đọc AGENTS.md, common BRD/SRS/database/API/design03/04/05, fraud README/BE-AI-01/02, FE README/tracker/roadmap/lifecycle/testing/template/FE-06/CUST-TRANSFER và source scorer/service/client/orchestrator/SQL/trace. .codegraph không tồn tại nên dùng rg.

Môi trường chạy lại Windows/PowerShell, Java21.0.13, Gradle wrapper của repo, Node22.14.0, Vitest3.2.4, PostgreSQL16 Testcontainers. SystemOne hosted và browser không được chạy lại trong lượt này; không đưa credentials/key vào evidence.

## 2. Thay đổi lượt này

| Phạm vi | Kết quả |
|---|---|
| Common | Thêm design/06 về dữ liệu, công thức rule/case, OR, purpose, latency, trace và giới hạn |
| Nguồn chung | Nối BRD/SRS/architecture/test-plan/API/DB/design03/04/05 và index; phân biệt Extension với MVP |
| Backend | Thêm dossier BE-AI-03 và verification, chỉ dẫn lịch sử BE-AI-01/02 |
| FE | Sửa customer-read-contract.test.mjs kỳ vọng OpenAPI1.4.0 thành1.5.0; không sửa UI |
| Evidence/tracker | Run-10, quyết định và trạng thái review mở |
| Thuật toán/trace | Không sửa hành vi trong lượt docs; các finding dưới đây vẫn mở |

Các tuyên bố lịch sử “SystemOne chưa nối”, đề xuất ba mức hoặc payload cũ được đánh dấu không là trạng thái hiện hành. Không xóa bằng chứng cũ hay nâng nghiên cứu synthetic thành độ chính xác thực tế.

## 3. Ma trận tiêu chí bảo vệ

Mức Verified dưới đây chỉ áp dụng đúng phần có test/inspection được nêu, không thay nghiệm thu task cha.

| AC | Tiêu chí | Căn cứ kiểm tra | Kết quả / trạng thái |
|---|---|---|---|
| ADV-AC01 | Auth/ownership/validation trước dữ liệu | TransferRiskAssessmentTest/ControllerTest/HttpTest, AdvisoryRateLimitTest | Nhóm test chạy lại đạt; chưa thay browser cookie/security audit đầy đủ |
| ADV-AC02 | Rule/window/sample/cộng nháp | PreTransferRuleScorerTest6; JdbcTransactionHistoryAdvisoryTest1 và PG adapter5 | Unit đạt; PG sample timeout lần đầu, xem retest; chưa chứng minh latency dưới tải |
| ADV-AC03 | OR, score/error đúng | PreTransferAdvisoryServiceTest12, SystemOneAdvisoryClientTest11 pass/1 hosted skip | Verified mức component; hosted kế thừa run-08/09 |
| ADV-AC04 | Rule trước, nháp cũ, confirm độc lập | PreTransferAdvisoryPanel.test8 và full FE | Component đạt; browser thực còn mở |
| ADV-AC05 | Purpose persisted/hash/replay | TransferRequestHashTest5, TransferApiContractTest5, T2PG64, SessionCustomerAccountReadPG9 | Nhóm đã chọn đạt; browser lịch sử chưa chạy lại |
| ADV-AC06 | Snapshot/version/status/scoreNULL | TraceUnit3, TracePG1 và source V31 | Happy path/constraint đạt; early-return completeness chưa đủ |
| ADV-AC07 | Link đúng nháp/khách/tiền/purpose | TracePG1, source link predicate, E2E run-09 kế thừa | Partial; insert sau link và wait đồng bộ còn finding |
| ADV-AC08 | Staff RBAC/mask/list/detail/race | TracePG, TracePanel3, Workspace7, feature-policy6 | Tests đạt; chưa browser staff, chưa coi là exhaustive RBAC matrix |
| ADV-AC09 | Latency/fail-open/load/queue | Source budget/semaphore/queue/counter, test timeout/cancellation | Partial; không có p95/p99/load, trace có thể mất, link đồng bộ |
| ADV-AC10 | Docs/schema/evidence/review | API check, common/dossier/run-10, diff check | Docs/checks có; owner sign-off và browser chưa đạt |

## 4. Nhật ký thực chạy

### E01 — Backend component/regression

Working directory digitalbanking-backend. JAVA_HOME trỏ Microsoft JDK21.0.13.21-hotspot. Lệnh:

```powershell
.\gradlew.bat test --tests '*PreTransfer*Test' --tests '*SystemOneAdvisoryClientTest' --tests '*TransferRiskAssessment*Test' --tests '*TransferAdvisory*Test' --tests '*AdvisoryAssessmentTraceUnitTest' --tests '*JdbcTransactionHistoryAdvisoryTest' --tests '*AdvisoryRateLimitTest' --tests '*TransferRequestHashTest' --tests '*TransferApiContractTest' --rerun-tasks
```

BUILD SUCCESSFUL, exit0, 1m31s. XML15 suite ghi96 test:95 pass,0fail,1skip. Bao gồm architecture22 do Gradle chọn thêm, composition1, rate limit4, trace unit3, advisory service12, scorer6, SystemOne client12 (1skip), API contract5, history mock1, hash5, configuration6, risk controller5/HTTP7/service7. Hosted opt-in skip không được tính pass.

### E02 — Full frontend và sửa lỗi contract

Working directory digitalbanking-frontend; chạy bằng Node executable đã cache ở backend/build/advisory-node-22.14.0/node-v22.14.0-win-x64/node.exe, không dùng Node24 của máy.

Lần đầu node node_modules/vitest/vitest.mjs run --maxWorkers=2 exit1:265pass/1fail/1skip. customer-read-contract.test.mjs:15 kỳ vọng1.4.0, YAML đã1.5.0. Sửa expectation theo contract được triển khai, giữ ba assertion operationId.

Lần sau thêm --reporter=default --reporter=json --outputFile.json=../digitalbanking-backend/build/advisory-docs-fe-vitest.json, exit0:46file pass/1file skip,266test pass/1test skip,0fail,181.71s. Test live AuthApiApp.live-advisory.test.tsx opt-in skip vì không bật QA stack.

### E03 — FE gates

Dùng cùng Node22, gọi CLI của dependency đã cài, tương ứng script package.json:

| Gate | Lệnh sau node | Kết quả |
|---|---|---|
| lint | node_modules/eslint/bin/eslint.js . --max-warnings=0 | exit0 |
| typecheck | node_modules/typescript/bin/tsc -b | exit0 |
| api:check | scripts/check-api.mjs | exit0, generated v1/v2 khớp |
| format | node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js | Lần đầu exit1 do file test vừa sửa; prettier --write đúng file, kiểm toàn bộ lại exit0 |
| build | node_modules/vite/bin/vite.js build | exit0; typecheck đã chạy riêng, tương đương hai phần pnpm build |

Build vẫn có cảnh báo dependency annotation/bundle lớn theo output. Không coi build là kiểm chứng runtime bank hoặc phát hiện gian lận.

### E04 — PostgreSQL và hồi quy tiền

```powershell
.\gradlew.bat test --tests '*AdvisoryThresholdPostgreSqlIntegrationTest' --tests '*AdvisoryAssessmentTracePostgreSqlIntegrationTest' --tests '*JdbcTransactionHistoryPostgreSqlIntegrationTest' --tests '*TransferT2PostgreSqlIntegrationTest' --tests '*SessionCustomerAccountReadPostgreSqlIntegrationTest'
```

Exit1,106test:105pass/1fail/0skip. T2=64, session read9, threshold5, trace1, architecture22 đều đạt. JdbcTransactionHistoryPostgreSqlIntegrationTest có5 ca,1fail tại capsTheSampleAtTheNewestFiveHundredCompletedTransfers: QueryTimeoutException/SQLSTATE57014 với statement budget500ms. Có FE full/gates chạy đồng thời một phần khoảng thời gian kiểm tra; chưa đủ căn cứ kết luận nguyên nhân chỉ do tải. Không sửa tăng timeout để làm xanh kết quả.

Retest giữ nguyên code/budget: .\gradlew.bat test --tests '*JdbcTransactionHistoryPostgreSqlIntegrationTest' exit0, BUILD SUCCESSFUL in 1m5s. XML có27 test đạt (adapter5 + architecture22), không fail/skip. Chứng minh ca logic chạy được khi cô lập, chưa chứng minh latency ổn định dưới tải. Kết quả fail E04 được giữ.

### E05 — Inspection và artifact

git diff --check exit0 (Git cảnh báo EOL theo cấu hình Windows, không có whitespace error). Đối chiếu trực tiếp source tương ứng finding bên dưới.

Raw report trong build là artifact local có thể bị lần chạy khác ghi đè. Bản tóm tắt kiểm chứng chỉ chứa metadata/test counts được lưu cạnh run-10 trong run-10-checks.json. Các kết quả E01/E04 là những lượt khác nhau, có overlap architecture22; không cộng thành số test duy nhất hoặc full backend suite.

## 5. Evidence kế thừa và giới hạn

| Nguồn | Mức bằng chứng kế thừa | Không suy ra |
|---|---|---|
| Run-08 | Hosted SystemOne fixture UNKNOWN/INVOICE, hai score hữu hạn; testbudget5s. Live FE jsdom→API thật, purpose/replay/history smoke | Không chứng minh runtime p95 với budget2s, browser hoặc detection quality |
| Run-09 |111 selected BE pass; trace draftA bỏ dở/draftB completed, CUSTOMER403, qa-admin list/detail qua Vite proxy/SystemOne | Không coi đã browser /staff/advisory hoặc load/race test |
| Attachment agent | Bàn giao V31, trace ports/UI/API và mô tả lệnh | Báo cáo người khác được ghi rõ nguồn, không giả là lệnh tôi vừa chạy |

Các phiếu được giữ tại docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe. Browser QA từng mở login; chưa có browser critical flow customer→staff trong evidence này.

## 6. Finding cần xử lý trước nghiệm thu

| ID / mức | Source và bằng chứng | Ảnh hưởng | Hướng xử lý và test cần có |
|---|---|---|---|
| ADV-REV-01 / P1 | JdbcAdvisoryAssessmentRepository:225–272, TransferPreflightCandidate:84; linkTransfer gọi wait150ms rồi REQUIRES_NEW UPDATE đồng bộ | Sau tiền commit vẫn chậm response; global inFlight chờ cả draft khác. Không có timeout riêng cho mọi pool/DB wait của link | Loại chờ/link DB khỏi đường response, giữ predicate xác định và fail-open; test trace chậm/DB lock không kéo dài transfer response ngoài ngân sách được chốt |
| ADV-REV-02 / P1 | Link UPDATE một lần chỉ tác động row đã có. COMBINED/worker có thể insert sau UPDATE; không có reconciliation/on-insert lookup | Giao dịch đã hoàn tất nhưng một hoặc cả trace không có transfer reference; không trace được đầy đủ theo ref | Link bền vững/reconcile hoặc lookup xác định sau insert, không fuzzy match; test giữ COMBINED đến sau khi confirm/link đã xong |
| ADV-REV-03 / P2 | V27/V30 partial unique chỉ effective_to IS NULL; JdbcAdvisoryThresholdQuery.activeClassifierConfig lấy rows[0] | Khoảng hữu hạn chồng lấn vẫn có; classifier chọn version đầu, rule lại từ chối overlap | Review chính sách nhất quán, test interval overlap và runtime; không tuyên bố DB chống mọi overlap |
| ADV-REV-04 / P2 | TransferRiskAssessment:96/102/112/125/128 trả UNAVAILABLE trước recordTraceFailOpen | Admin thiếu dấu vết đánh giá bị quá tải/timeout/early return; queue best-effort còn có loss khác | Chốt coverage cần lưu, bổ sung trace tối thiểu khi đủ trusted context; phân biệt mất/skip; test timeout/capacity và metric |
| ADV-REV-05 / P2 | PreTransferAdvisoryService:81–147 bắt đầu timer sau feature reads | totalDurationMs dễ bị hiểu là full request, bỏ account/history/pool/network | Hiện rõ phạm vi timer hoặc bổ sung orchestration timer, test chèn trễ query và UI label tương ứng |
| ADV-REV-06 / kiểm thử | E04 sample test timeout500ms | Chưa bảo đảm suite ổn định hoặc thời gian SQL trong ngân sách | Retest cô lập đạt5/5, không đổi budget; cần kiểm tải, chưa dùng làm số đo p95 |

P1/P2 ở đây là ưu tiên review kỹ thuật, không là severity gian lận của khách hàng. Finding là inspection có căn cứ; chưa viết test tái hiện cho race/latency, không tuyên bố khai thác hoặc lỗi tiền đã xảy ra.

## 7. Phần cần review, kế hoạch đóng và kết luận

1. Backend/Transfer/Fraud xử lý ADV-REV-01/02 và chạy race/latency regression; các lỗi đó liên quan trực tiếp yêu cầu “không chậm thao tác chuyển tiền” và admin trace.
2. Account/Transfer review scope query, window/sample, purpose/OTP/idempotency, migration/tương thích và reference linkage.
3. BA/Risk/PO xác nhận phân loại Extension, rule khởi điểm/câu chữ, định nghĩa nhãn và mức cảnh báo nhầm nếu muốn công bố hiệu quả.
4. Security/Privacy review dữ liệu hai phía/provider/access/log/retention; quyền user đã có không thay chữ ký owner.
5. FE/QA chạy browser thật login/OTP→purpose/review→confirm/history→staff filter/detail, nháp sửa/bỏ dở và lỗi provider.
6. Ops đo latency/load/connection contention, queue loss/alert, rollout/disable và retention. Không DROP dữ liệu hoặc sửa migration đã apply.

Chưa đủ điều kiện kết luận “task đã hoàn thành” hoặc merge-ready. Hồ sơ đã làm rõ phần có source/test, phần nghiên cứu lịch sử và phần cần sửa/review. Chưa tạo commit/PR hoặc ký thay owner.


## 8. Rà soát bổ sung sau run-10 — 05/12/2026

- Baseline vẫn `b514ffe` với working tree chưa commit. Không stage/commit/push. Đối chiếu lại 19 SHA-256 trong `run-10-checks.json`: không có file thiếu hoặc thay đổi trong tập hash đó; không suy ra toàn bộ working tree bất biến. Mã ML offline đã xóa trước lượt này và không thuộc tập hash nói trên.
- Kiểm tra source xác nhận ADV-REV-01/02 vẫn mở: `TransferPreflightCandidate` gọi link sau settlement; repository đợi tối đa 150 ms theo `inFlight` toàn cục rồi thực hiện UPDATE đồng bộ. Không có bằng chứng ở lượt này cho thấy việc insert sau UPDATE đã được reconcile. ADV-REV-03/04/05 cũng chưa được sửa hoặc nghiệm thu lại.
- Backend, thư mục `digitalbanking-backend`: `./gradlew.bat test --tests '*PreTransferAdvisoryServiceTest' --tests '*PreTransferRuleScorerTest' --tests '*SystemOneAdvisoryClientTest' --tests '*TransferAdvisoryConfigurationTest' --tests '*AdvisoryAssessmentTraceUnitTest' --console=plain`. BUILD SUCCESSFUL; XML ghi 61 test, 60 pass, 1 hosted opt-in skip, 0 fail; bao gồm 22 architecture test do cấu hình Gradle. Không tính hosted skip là pass.
- Frontend, thư mục `digitalbanking-frontend`, dùng Node 22 đã cache: `node_modules/vitest/vitest.mjs run src/features/transfers/v1/PreTransferAdvisoryPanel.test.tsx src/features/accounts/v1/customer-read-contract.test.mjs --maxWorkers=2`. Kết quả 9/9 pass. Không chạy browser hay SystemOne hosted ở lượt rà soát này.
- `git -c core.safecrlf=false diff --check` exit 0. Đây là kiểm tra whitespace của tracked diff, không kiểm chứng nội dung untracked. Docker daemon có phản hồi, nhưng PostgreSQL integration không chạy lại trong lượt này; giữ nguyên kết quả E04 và retest đã ghi ở trên.
- Đã bổ sung cảnh báo tài liệu ML cũ không thể chạy lại sau khi xóa code và mô tả giới hạn của gateway SystemOne ngoài repo. Tình trạng `Request Changes`, cổng review và nghiệm thu không đổi.


## PR #21 — Kiểm chứng bản sửa ngày 08/12/2026

ADV-REV-01 và ADV-REV-02 ở các mục trên là finding của bản ban đầu. Bản sửa V39 đưa liên kết sang truy vấn đọc, giữ trace đến muộn tra được theo reference khi khớp duy nhất. PostgreSQL regression kiểm rõ hai trường hợp và cả quyền SELECT-only của projection khi role ứng dụng có default grants. Details, các lượt chạy và giới hạn bằng chứng được ghi trong [phiếu PR #21](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-93f0a5c/run-01.md).

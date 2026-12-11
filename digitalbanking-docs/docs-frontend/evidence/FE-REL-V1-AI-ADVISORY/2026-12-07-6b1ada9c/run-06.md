# FE-REL-V1-AI-ADVISORY / run-06 — Rà soát phần chưa hoàn thiện

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 07/12/2026, khoảng19:15–19:22 Asia/Bangkok, Codex |
| Yêu cầu | User: “đọc tất cả các code hiện tại xem có các cái gì chưa xong của task này” |
| Phạm vi | Review đường advisory/scenario/provider/history/trace/transfer-link, FE khách hàng/staff, contract/tests/QA fixture và tài liệu; không tuyên bố đã review mọi module không liên quan của repo |
| SHA / working tree | HEAD6b1ada9c5aa076f362df33dd015417579dd9f449; dirty/untracked từ nhiều lượt, không stage/commit/push/merge |
| Contract | OpenAPI1.7.0 draft; YAML SHA2563fe4fd4a5a631ef743c337e6d370b9aeea2d63500ffe17ea2ac9051a21661de4; khác hash run-04 vì mô tả được cập nhật ở run-05 |
| Mức chứng minh | Source review, local targeted tests, probe Java thuần tổng hợp; kiểm container/flag chọn lọc. Không có browser/API hosted/transfer mới |
| Nguồn | AGENTS, DECISIONS, BE-AI-05/run-04/run-05, common design05/06/07/API, FE README/roadmap/lifecycle/template/standards05/FE-03/CUST-TRANSFER/FE-06, OpenAPI, source và tests tương ứng |

## 2. Kiểm tra sẵn sàng

Không có .codegraph. QA Docker truy cập được trong phiên Windows này, khác hạn chế shell của run-05: backend tag advisory-scenarios-qa-history-systemone-6b1ada9c và PostgreSQL healthy; SMS đang chạy. Đọc riêng biến không bí mật APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED trả true. Không kiểm lại914class/JAR/hash/DB integrity hoặc gọi hosted trong lượt này; bằng chứng tương ứng vẫn thuộc run-04.

Không restart/deploy, không đọc secret/OTP hoặc credentials, không tạo transfer, không sửa fixture/timestamp/ngưỡng hay policy. Source review không tự chốt thêm case ngoài allowlist C1–C5.

## 3. Finding và phần còn thiếu

### ADV-R06-01 — Cao: chuỗi đổi người nhận chưa có đường cảnh báo trên FE scenarios-v2

PreTransferRuleScorer.evaluateDetailed có ADV-R04/UNUSUAL_TRANSFER_BURST trên customer-wide10m. Nhưng FE gửi scenarios-v2; controller gọi assessScenario; hàm này chỉ lấy quyết định AdvisoryScenarioPolicy C1–C5. Facts của policy không nhận customer-wide10m. C2/C3/C4 dùng cùng cặp source/destination; C1 cần bản thân nháp vượt tỷ lệ nguồn và sàn. Aggregate10m chỉ xuất hiện trong enrichment sau khi đã chọn case. Cross-check giữ nguyên status, reviewRecommended lại cần decision có sẵn, nên provider không bù được khoảng trống bằng AI-only warning.

Probe JShell trên classes vừa được Gradle xác nhận UP-TO-DATE:

| Input tổng hợp | Giá trị |
|---|---|
| Nền nguồn |6mẫu, median500000; đích nháp chưa xuất hiện |
| Khoản trước trong10m |600000 tới đích khác, count1; historicalMax10m=1 |
| Nháp |1000000, khác chủ, UNKNOWN |
| Pair hiện tại / incoming | Đầy đủ, không có giao dịch cùng cặp hoặc khoản vào phù hợp |
| Scorer cũ | WARNING, reasons=[NEW_RECIPIENT,UNUSUAL_TRANSFER_BURST] |
| Policy C1–C5 hiện tại | Optional.empty; với facts đầy đủ/đủ nền, assessScenario cho NO_WARNING |

Đây là khoảng trống so với yêu cầu chuỗi đổi đích ban đầu và ví dụ ADV-R04 ở common design06 §4. Acceptance07 đồng thời nói R4 toàn khách riêng lẻ không suy ra C3: không được âm thầm gán R4 thành C3 hoặc tạo C6. Cần chốt mapping/copy/contract cho phạm vi này rồi thêm regression test đi qua scenarios-v2. Không coi đây là lỗi phép tính của C3 theo đặc tả hiện tại.

Nguồn: AdvisoryScenarioPolicy.java:42, TransferRiskAssessment.java:106, PreTransferRuleScorer.java:72, common design06 §4 và acceptance07 §ma trận C3.

### ADV-R06-02 — Vừa: trace thiếu facts đã làm C2–C5 khớp

recordScenarioTrace lưu caseCode, ngưỡng và source/generic context nhưng không lưu các facts trực tiếp từ ScenarioFacts: pair recent/burst count/sum, latest amount/age, baseline count/days/median/gap, pair/incoming completeness, incoming matches/distinct counterparty/same customer. ruleReasons rỗng và rulePolicyVersion null; POLICY_VERSION được đặt vào featureVersion.

Staff có thể biết “case nào” và ngưỡng nhưng chưa tái dựng được “vì sao case khớp tại thời điểm đó” chỉ từ trace, nhất là khi lịch sử đã thay đổi. Ngay cả config snapshot đủ cũng không thay actual input snapshot. Cần snapshot aggregate tối thiểu và version rõ, không lưu raw history/PII/đáp án; tests kiểm trace C2–C5, không chỉ C1 hoặc INSUFFICIENT_HISTORY.

Nguồn: TransferRiskAssessment.java:154–216; trace PostgreSQL tests hiện chủ yếu assert shape/C1/link/RBAC.

### ADV-R06-03 — Vừa: giải thích admin còn áp semantics OR của baseline lên v2

JdbcAdvisoryAssessmentRepository.buildExplanation dùng finalStatus và classifier SUCCESS để chọn RULE_AND_CLASSIFIER_NO_WARNING rồi NEITHER_RULE_NOR_SYSTEMONE_TRIGGERED, không xét policy snapshot/capability. V2 hợp lệ có rule NO_WARNING nhưng classifier score>=threshold: controller chủ động giữ NO_WARNING vì không tạo AI-only case. Khi đó classifierTriggered=true nhưng finalDecisionBasis lại nói cả hai không kích hoạt. Nhánh này đã hiện diện trong controller test score0.9 với nháp không khớp case; chưa có test explanation cho tổ hợp tương ứng.

FE mô tả NEITHER là “Rule không kích hoạt và SystemOne trả kết quả hợp lệ dưới ngưỡng”, nên staff có thể được giải thích sai. Với v2 WARNING+score cao, giải thích “OR” cũng không mô tả chính xác cơ chế chỉ bổ sung hướng dẫn. Cần phân biệt baseline/v2 trong explanation và giữ tương thích trace cũ.

Nguồn: JdbcAdvisoryAssessmentRepository.java:431–455; AdvisoryAssessmentTracePanel.tsx:22–33; TransferRiskAssessmentControllerTest.v2UsesClassifierOnlyToStrengthenARuleOwnedWarningAndTracesTheDecision.

### ADV-R06-04 — Vừa: SystemOne chưa nhận đầy đủ ngữ cảnh case đã chọn

crossCheck dựng PreTransferRuleScorer.Result(ruleStatus,List.of()), nên rule_reasons gửi provider luôn rỗng trên đường này. Features/bodyFor không có caseCode và facts cặp/incoming quyết định C2–C5. Recipient incoming24h hiện là dòng tiền vào đích dự kiến, không thay thông tin tiền vừa vào nguồn để xác minh C5. Provider thực sự chạy nhưng chỉ cross-check aggregate tổng quát; không được mô tả là đã đọc đủ chứng cứ của từng case.

Cần bổ sung payload aggregate/enum có version nếu muốn provider hiểu chính case, kiểm privacy/contract và test payload. Đây là giới hạn chất lượng ngữ cảnh, không phải bằng chứng model sai hoặc cần ML/training.

Nguồn: PreTransferAdvisoryService.java:crossCheck; SystemOneAdvisoryClient.java:bodyFor; TransferRiskAssessment.java:features/context.

### ADV-R06-05 — Docs/UX: còn mô tả active và lịch sử trộn nhau

- Common design06 §2 nêu v2, nhưng §4/5 vẫn mô tả ADV-R01..04 và OR như hành vi chung; ví dụ350000 không khớp sàn1M của policy FE hiện tại.
- Common design06 §6 vẫn ghi link đợi150ms/SQL đồng bộ và ADV-REV-01 mở, dù V32 đã chuyển worker; totalDuration description và late-link §8 cũng còn semantics cũ. Đầu tài liệu có ghi mốc mới nhưng các section chưa đánh dấu ranh giới rõ.
- Staff filter còn RULE_ONLY “Lượt1” / COMBINED “Lượt2”, trong khi FE mới chỉ gọi một lượt combined. Copy “chưa liên kết” chỉ nhắc nháp chưa xác nhận/bỏ dở, không nêu khả năng link đang ghi hoặc bị mất.
- FE-06 mô tả OpenAPI1.5.0/hai lượt; cần cập nhật với v2. run-05 có một dòng OpenAPI/generated types lặp; giữ lịch sử nhưng không dùng lỗi tool phiên đó làm blocker hiện tại.

Không sửa semantics trong lượt review. Cần đồng bộ từng section/copy liên quan, phân biệt baseline/legacy/shadow/v2 rõ ràng trước PR.

### Các acceptance/giới hạn đã biết vẫn mở

1. Cold create8608ms: chưa có phase timing/baseline mới, không kết luận do SystemOne. Source transfer không gọi provider, link sau settlement chỉ enqueue/AbortPolicy. Replay154ms không là benchmark tạo mới.
2. Browser critical flow v2 và staff/admin trên image cuối chưa có bằng chứng mới. Test component không thay browser/cookie/CORS. Không khẳng định tool browser hiện lỗi chỉ từ lỗi ở run-04; lượt này không thử browser.
3. Hosted recommendation=true chưa được chứng minh. Test tổng hợp có true-path; không hạ ngưỡng để ép provider thật.
4. Trace/link queue best-effort trước commit; không durable outbox hoặc bảo đảm record100%. Related passes không có LIMIT trong get(detail), là giới hạn cần cân nhắc khi một draft bị gọi lặp nhiều; chưa có load proof cho đường này.
5. Policy C1–C5 lấy một số giá trị từ config và phần còn lại hardcoded, version scenarios-qa-v1; chưa có effective-dated DB lifecycle như baseline advisory_rule_config. Ghi là QA candidate, không gọi production governance đã hoàn tất.
6. Fixture C3/C4 phụ thuộc thời gian và bộ reference cố định. Seed lặp không refresh. Chưa có workflow tạo bộ fixture mới lặp lại thuận tiện; không sửa timestamp để gia hạn.
7. Chưa có tập nhãn/precision/recall/FPR; threshold chưa hiệu chuẩn. Scope/owner/privacy/retention/rollout/merge review vẫn mở. Không thêm ML/training vào phạm vi.

## 4. Kiểm thử trong lượt này

| Kiểm tra | Command / actual | Kết quả |
|---|---|---|
| Backend targeted | Java21; gradlew.bat test --tests '*AdvisoryScenarioPolicyTest' --tests '*AdvisoryAssessmentTraceUnitTest' --tests '*TransferRiskAssessmentTest' --tests '*TransferRiskAssessmentControllerTest' --tests '*PreTransferAdvisoryServiceTest' --tests '*SystemOneAdvisoryClientTest' --console=plain | BUILD SUCCESSFUL59s; XML8suites/82tests/0failure/0error/1skip =81pass. Có22architecture tự chạy; không cộng với run-04 thành số test độc nhất |
| FE targeted | Node22.14.0; Vitest panel/M5/staff trace/contracts/customer-read,5file |37pass,22.68s; gồm staff trace3test, không phải browser |
| API generation check | Node22 scripts/check-api.mjs | Exit0; generated v1/v2 khớp YAML. Không còn blocker dependency ở shell hiện tại như run-05 |
| Counterexample đổi đích | JShell Java21 với build/classes/java/main, dữ liệu §3 | Scorer cũ WARNING/UNUSUAL_TRANSFER_BURST; scenario Optional.empty |
| Runtime | docker ps và printenv riêng flag công khai | BE/PG healthy, SMS chạy, SystemOne flagtrue; không có request provider/DB mới |
| Git | git diff --check | Exit0; chỉ cảnh báo LF→CRLF ở LocalQaSeed. Không stage/reset hoặc normalize broad-scope |

Không chạy lại toàn bộ PostgreSQL integration, browser, live-DOM, full FE gates/build hay hosted trong lượt review; kết quả run-04 thuộc đúng mốc đó. Test xanh không chứng minh coverage scenario bị thiếu ở §3.

## 5. Tài liệu và review

Tạo phiếu này, liên kết trong tracker và BE-AI-05. Không sửa code nghiệp vụ, API/type hoặc fixture. Không ký duyệt UI/owner/merge thay người phụ trách. Chưa có PR/commit mới trong lượt này.

## 6. Kết quả và thứ tự tiếp theo

Task chưa hoàn thiện. Ưu tiên chốt mapping bảo vệ chuỗi đổi đích với allowlist hiện có; bổ sung facts/version cho trace và ngữ cảnh provider; sửa explanation admin; sau đó đồng bộ docs/copy và kiểm regression. Song song điều tra cold-transfer latency bằng phép đo có đối chứng và hoàn tất browser critical flows trong môi trường công cụ hoạt động. Không coi các thiếu sót này là lý do tắt SystemOne đã được user cho phép, hoặc quay lại mock.

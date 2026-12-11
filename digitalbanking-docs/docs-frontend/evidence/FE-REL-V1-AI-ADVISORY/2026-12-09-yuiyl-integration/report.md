# Báo cáo kiểm chứng AI v4 trên nhánh tích hợp

Ngày 09/12/2026, Asia/Bangkok. User yêu cầu merge AI mới từ yuiyL, test tất cả case cảnh báo và lập tài liệu kết quả. Source yuiyL@7363fc9b ghép với integration@f51b267a tại c6d976d0; PR #23 hiện head0ffb9d13. Các commit41d9ef0f/0ffb9d13 sửa test/fixture, không sửa application source. Git diff theo FE money/client, BE src/main và OpenAPI giữa các revision đạt.

## Phạm vi và kết luận kỹ thuật hiện tại

C1–C5 và burst đã quan sát qua API và Chrome thật với backend/PostgreSQL/SMS QA; MSW tắt. Provider biên điểm/lỗi dùng HTTP double điều khiển được, không phải SystemOne hosted. Native password/OTP/cookie/CSRF/transfer/replay và exact trace binding được kiểm thật trong môi trường HTTP local. Full FE CI #20 đạt 434 tests PASS, 2 live opt-in SKIP; lint/typecheck/API drift/format/production build đạt. Full BE và Docker build CI #20 đã hoàn tất SUCCESS. Chưa merge main hoặc ghi human/BA/Risk/Security sign-off.

## Môi trường và định danh

Worktree C:/Users/ADMIN/.codex/worktrees/ai-v4-integration/cloude, branch codex/ai-v4-integration-20261209. Giữ workspace gốc dirty và tất cả stack QA có sẵn. Project Docker riêng cloude-ai-v4-20261209; API18390/SMS18391/FE5194/provider-control18485/PG15742, bind loopback. JAR hiện hành gắn read-only vào image JRE có sẵn; hash tại [manifest](application-manifest.json). Migration V40/OpenAPI1.9.0. Node22.14/pnpm10.34.9, Java21, Playwright1.62.1, Chrome thật.

Rule/scenarios bật, provider double bật, model synthetic. Runtime không dùng secret hosted; URL/model/API key hosted không có trong cấu hình local đã kiểm. C3/C4/burst dùng lịch sử seed chính thức trước deadline, không sửa timestamp để kéo dài. C2/C5 phát sinh bằng transfer thật, có ledger và audit.

## Kết quả theo case

| Case | Rule-only API | Browser thật | Câu hỏi/đối chứng |
|---|---|---|---|
| C1 — đích mới/khoản lớn | PASS, YELLOW/C1 | PASS, RED với score double0.9 | Không câu hỏi; biên4/5/6 mẫu, tỷ lệ, floor, ownership trong ma trận59 |
| C2 — chuyển ít rồi thêm | PASS sau transfer100k, nháp1M | PASS, nhánh Không giữ nhắc kiểm tra | Đúng một SECOND_TRANSFER_ESCALATION; reset/unchanged draft qua component test |
| C3 — dồn tiền cùng đích | PASS trên fixture còn hạn | PASS, RED với score double0.9 | Không câu hỏi; biên30m, count/sum, baseline và precedence qua ma trận |
| C4 — lệch tiền và nhịp | PASS trên fixture còn hạn | PASS, RED với score double0.9 | Không câu hỏi; biên tỷ lệ/nhịp và thiếu nền qua ma trận |
| C5 — nhận rồi chuyển tiếp | PASS sau transfer1M, receiver nháp1M tới người thứ ba | PASS, Không chắc hiện nhắc xác minh độc lập | Đúng một RECENT_INCOMING_FORWARD; unique/completeness/owner qua ma trận |
| Burst | PASS, reason UNUSUAL_TRANSFER_BURST, case/question null | PASS, RED với score double0.9 | Không gán C3/C6; nháp999999 dưới floor C1–C5 vẫn burst khi fixture đủ điều kiện |

## Các gate đã chạy

| Gate | Kết quả thực | Artifact |
|---|---|---|
| BE targeted + PostgreSQL + provider wiring + JAR |123 tests,120 PASS,3 opt-in SKIP,0 fail/error; BUILD SUCCESSFUL15m |[backend-targeted-summary.json](backend-targeted-summary.json) |
| Ma trận biên độc lập |59/59 PASS; batch cùng22 architecture rerun, không cộng22 thành test mới |[boundary-matrix-results.json](boundary-matrix-results.json) |
| Runtime API |20/20 PASS |[api-results.json](api-results.json) |
| Chrome cảnh báo/RBAC/mobile |9/9 PASS |[browser-results.json](browser-results.json) |
| Native pending Confirm/OTP/replay |2/2 PASS |[native-money-results.json](native-money-results.json) |
| Compatibility/security/exact trace/ledger |9/9 PASS |[trace-security-results.json](trace-security-results.json) |
| Hồi quy component sau sửa mock TextArea |2/2 PASS, không tăng timeout |ai-v4-fe-regression-05.log trong logs/ |
| Full FE CI #20 |434 PASS,2 live opt-in SKIP; đủ lint/typecheck/API/format/build trên0ffb9d13 |[CI #20](https://github.com/TNoLisme/cloude/actions/runs/48325887857) |

Các nhóm trên có giao nhau về nghiệp vụ; không cộng tất cả thành số ca duy nhất của hệ thống. Hai mươi API case và59 dynamic test được liệt kê cụ thể dưới đây; mọi dòng là lần chạy thực trong phiên này.

## Chi tiết API/provider/money

| ID | Actual | Kết quả |
|---|---|---|
| rule-C1 | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"f91b9741-01ca-4f68-aa96-1a408bd0457d","caseCode":"C1","questionCode":null} | PASS |
| rule-Burst | {"status":"WARNING","warningLevel":"YELLOW","reasons":["UNUSUAL_TRANSFER_BURST"],"correlationId":"75257d5b-48f2-4fa1-b103-5ef31b12af05","caseCode":null,"questionCode":null} | PASS |
| rule-C3 | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"77b3abfd-e62b-47d4-9282-063c565ce814","caseCode":"C3","questionCode":null} | PASS |
| rule-C4 | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"b53a09db-7e0d-4724-9b7d-15446bae522a","caseCode":"C4","questionCode":null} | PASS |
| provider-score-0.6999 | {"status":"NO_WARNING","warningLevel":"NONE","reasons":[],"correlationId":"9c1ced11-c057-48ea-aed7-db66da0489e7","caseCode":null,"questionCode":null} | PASS |
| provider-score-0.7 | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"390bce37-6c62-4ef2-a4ec-ac167db20e58","caseCode":"C1","questionCode":null} | PASS |
| provider-score-0.8999 | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"7b2e14d7-c1aa-4ba3-8022-6ef892cd755b","caseCode":"C1","questionCode":null} | PASS |
| provider-score-0.9 | {"status":"WARNING","warningLevel":"RED","reasons":[],"correlationId":"729d88cd-16a8-41ed-a16c-65eb34b6be0e","caseCode":"C1","questionCode":null} | PASS |
| provider-fallback-HTTP_ERROR | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"bd5a75e3-0216-4d90-9b1e-cefa47637654","caseCode":"C1","questionCode":null} | PASS |
| provider-fallback-INVALID_RESPONSE | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"8d779436-596e-4c00-88b8-e2571043a672","caseCode":"C1","questionCode":null} | PASS |
| provider-fallback-TIMEOUT | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"5d8aea40-b1ef-4cc7-ba0f-7939c23c91b5","caseCode":"C1","questionCode":null} | PASS |
| customer-staff-denial | {} | PASS |
| C2-real-transfer-setup | {"reference":"TXN58921582ZH8C9ALEHYKA"} | PASS |
| transfer-replay | {} | PASS |
| transfer-conflict | {} | PASS |
| rule-C2 | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"29995af7-1a80-4d48-8dbe-d7ba65ca351f","caseCode":"C2","questionCode":"SECOND_TRANSFER_ESCALATION"} | PASS |
| C5-real-transfer-setup | {"reference":"TXN7071174602QKU2TF4VYE"} | PASS |
| rule-C5 | {"status":"WARNING","warningLevel":"YELLOW","reasons":[],"correlationId":"d632b860-1764-438b-b5ae-9fd9f7c5622f","caseCode":"C5","questionCode":"RECENT_INCOMING_FORWARD"} | PASS |
| balance-exact-after-replay | {"senderDelta":"-1100000.00","receiverDelta":"1100000.00"} | PASS |
| staff-trace-persists | {"count":13} | PASS |
| compatibility-baseline | {"fields":["correlationId","reasons","status"]} | PASS |
| compatibility-scenarios-v1 | {"fields":["caseCode","correlationId","questionCode","reasons","status"]} | PASS |
| compatibility-scenarios-v2 | {"fields":["caseCode","correlationId","questionCode","reasons","reviewRecommended","status"]} | PASS |
| compatibility-scenarios-v3 | {"fields":["caseCode","correlationId","questionCode","reasons","reviewRecommended","status"]} | PASS |
| compatibility-scenarios-v4 | {"fields":["caseCode","correlationId","questionCode","reasons","status","warningLevel"]} | PASS |
| advisory-staff-post-denied | {} | PASS |
| advisory-rejects-client-score | {} | PASS |
| trace-exact-native-transfer-binding | {"reference":"TXN13057566AKDPD9E0KKSB","draftId":"a7fe2e0f-4608-4ee6-a671-e3bd7c9fa74b"} | PASS |
| ledger-and-durable-audit | {"ledgerCount":2,"debits":1,"credits":1,"debitAmount":10000001,"creditAmount":10000001,"auditCount":2} | PASS |
| native-pending-confirm-OTP | {"sameKey":true,"sameBody":true,"transferPosts":2} | PASS |
| native-OTP-replay-no-second-debit | {"reference":"TXN13057566AKDPD9E0KKSB","debit":"10000001.00"} | PASS |

## Chi tiết 59 biên rule

| Ca | Kết quả |
|---|---|
| C1-positive | PASS |
| C2-positive | PASS |
| C3-positive | PASS |
| C4-positive | PASS |
| C5-positive | PASS |
| C1-source-4 | PASS |
| C1-source-5 | PASS |
| C1-source-6 | PASS |
| C1-ratio-below | PASS |
| C1-ratio-above | PASS |
| C1-known-recipient | PASS |
| C1-unknown-owner | PASS |
| C1-missing-median | PASS |
| C1-same-owner | PASS |
| C2-same-owner | PASS |
| C5-same-owner | PASS |
| C1-below-floor | PASS |
| C2-below-floor | PASS |
| C3-below-floor | PASS |
| C4-below-floor | PASS |
| C5-below-floor | PASS |
| C2-window-equal | PASS |
| C2-window-above | PASS |
| C2-age-zero | PASS |
| C2-recent-0 | PASS |
| C2-recent-2 | PASS |
| C2-has-baseline | PASS |
| C2-truncated | PASS |
| C2-ratio-equal | PASS |
| C2-ratio-below | PASS |
| C2-jump-above | PASS |
| C3-window-equal | PASS |
| C3-window-above | PASS |
| C3-count-below | PASS |
| C3-sum-below | PASS |
| C3-baseline-count-low | PASS |
| C3-baseline-days-low | PASS |
| C3-truncated | PASS |
| C3-no-gap | PASS |
| C3-zero-median | PASS |
| C3-same-owner-allowed | PASS |
| C4-baseline-count-low | PASS |
| C4-baseline-days-low | PASS |
| C4-truncated | PASS |
| C4-no-gap | PASS |
| C4-zero-median | PASS |
| C4-same-owner-allowed | PASS |
| C4-rhythm-equal | PASS |
| C4-rhythm-above | PASS |
| C4-ratio-below | PASS |
| C3-over-C4 | PASS |
| C5-over-C2 | PASS |
| C5-over-C3 | PASS |
| C5-match-0 | PASS |
| C5-match-2 | PASS |
| C5-incomplete | PASS |
| C5-unknown-counterparty | PASS |
| C5-same-counterparty | PASS |
| C5-destination-same-owner | PASS |

## Provider, privacy và compatibility

Score0.6999→NONE,0.7000→YELLOW,0.8999→YELLOW,0.9000→RED đều PASS qua bank API và HTTP adapter double. Low-score bỏ case/question. HTTP503, invalid JSON shape và delay5s gây TIMEOUT thật ở adapter deadline4s đều fallback YELLOW/C1; không đổi ngưỡng. Đây không phải gọi hosted rồi ép màu. Baseline/scenarios-v1/v2/v3/v4 giữ field theo capability; customer JSON v4 chỉ sáu field, staff POST bị403, client score bị400. Source/full tests tiếp tục kiểm invalid numeric/config/projection/completeness và privacy allowlist.

Trace read-time projection V39 ghép đúng native draft và reference. SQL READ ONLY xác nhận đúng2ledger entry (1debit/1credit), mỗi bên10000001 và2audit record cho native transfer. Replay giữ tổng debit một lần. Không lấy các quan sát này làm certification toàn bộ ledger/audit hoặc SLA. [Exact staff trace](exact-trace-detail.json) và [binding](native-transfer-binding.json).

## Những lần đỏ và xử lý

1. Local ban đầu không phản hồi; GitHub connector ghi403, chưa có merge/test. Sau khi local phục hồi dùng worktree riêng và Git credential đã kết nối; không lưu/in credential.
2. CI18 FE5fail: test nguồn còn selector/expectation form cũ và flag mặc định; giữ Banking Essential và sửa test đúng chức năng. CI19 còn2fail do mock Input thiếu TextArea; thêm mock TextArea, targeted2/2đạt, không nới assertion/timeout. Hai run đỏ giữ tại CI18/19, không sửa thành PASS.
3. Local full FE khi vừa khởi động Docker/Gradle gặp timeout20s ở preview/history và được dừng; toolchain lần đầu child pnpm trỏ Node24/pnpm11, đã sửa PATH về Node22/pnpm10. Không lấy các lượt đó làm full gate đạt. Full gate quyết định theo CI cuối.
4. Compose overlay lần đầu YAML volume quoting sai; sửa chỉ QA script rồi khởi động. Cold startup vượt health retries ban đầu; sau startup app healthy và20API case đạt. Không đổi mã BE hoặc timeout nghiệp vụ để làm xanh.
5. Browser runner đầu dùng native select trong khi UI dùng AntD Select, fail chờ option. Sửa selector theo DOM thực, lượt sau9/9đạt. [Lượt đỏ](browser-attempt-02.json), failed-browser-C3.png/txt giữ nguyên.

## Giới hạn và bước bàn giao

SystemOne hosted NOT RUN vì chưa có cấu hình bí mật trên máy này; đã hỏi người dùng qua chat, không suy chọn mặc định là approval. Không có claim hosted SUCCESS, hiệu chuẩn ngưỡng, precision/FPR, load/p95/p99, HTTPS/Cloud/native200% toàn bộ, owner review hoặc production acceptance. Ba skip BE và hai live FE opt-in sẽ ghi riêng theo CI thực. Dữ liệu tài chính QA đã đổi do các transfer kiểm thử; không xóa/reset volume hay sửa timestamp.

Sau full gates đạt, merge PR #23 vào codex/fe-be-v1-integration theo chỉ đạo đã có, ghi receipt/SHA và xác minh remote. Main vẫn là mốc riêng.

## Browser bổ sung và CI cuối

Bốn ca Chrome bổ sung PASS: chọn Có rồi quay lại nháp không đổi không hỏi lại; đổi amount hỏi lại; bỏ phản hồi cũ sau sửa input; staff lọc draft và xem detail/reference thật. [browser-edge-results.json](browser-edge-results.json). Tổng browser của phiên gồm9case chính+2money/OTP+4edge, không tính lặp thành case khác. Hai FE live opt-in mặc định được skip trong full suite; browser thật ở phiên này được chạy riêng và có ảnh/log. Full BE/Docker CI #20 đã đạt.

## Tái lập và kiểm tra số liệu

Ma trận59 có expected literal và input độc lập trong [[digitalbanking-backend/src/test/java/com/simulatedbank/banking/fraud/domain/AdvisoryV4AcceptanceMatrixTest.java]]. Chạy từ backend bằng Java21: `./gradlew.bat test --tests "*AdvisoryV4AcceptanceMatrixTest" --max-workers=1 --console=plain`. Kết quả59/59 trong phiếu là test factory thật; không đếm22architecture rerun vào59.

Runtime rule-only ngay sau seed: history-sender nguồn0016 →0015/8000000(C1), →0017/1000000(C3), →0018/1000000(C4), →0018/999999(burst). C2 vàC5 dùng transfer thật như bảng trên. Source scripts phiên này ở [qa/README.md](qa/README.md), toàn bộ log chọn ở logs/. Đừng tái lập bằng cách ghi đè DB/timestamp đã chạy; dùng phiên QA mới và giữ dữ liệu cũ.

## Đối chiếu toàn bộ giao dịch của phiên

SQL READ ONLY kiểm cả4transfer QA phát sinh trong phiên: tất cả COMPLETED, mỗi transfer đúng2ledger entry, tổng debit/credit cân bằng và có durable audit. Replay không tạo dòng transfer/ledger thứ hai. [all-qa-transfer-ledger-audit.json](all-qa-transfer-ledger-audit.json). Không tính các giao dịch lịch sử fixture thành giao dịch mới của lượt kiểm. Collector đầu chỉ đọc dòng JSON đầu nên lỗi parse json_agg nhiều dòng; lượt sau đọc toàn bộ JSON, giữ nguyên oracle4transfer/cân bằng/audit.

## Full CI cuối và kết luận trước merge

CI #20 run48325887857 trên PR head0ffb9d13 hoàn tất SUCCESS cả changes/frontend/backend; backend gồm Gradle clean check và Docker build, FE434pass/2live opt-in skip cùng production build. [CI](https://github.com/TNoLisme/cloude/actions/runs/48325887857). Các ca mục tiêu,29API/security/trace/ledger checks và15Chrome checks ở trên đạt trong phạm vi synthetic/local HTTP/provider double; không cộng các nhóm unit rerun thành số case duy nhất. Hosted chưa chạy do thiếu cấu hình; không gọi bằng chứng double là hosted.

Đã dừng riêng FE test và4container thuộc project cloude-ai-v4-20261209 sau khi hoàn tất, giữ nguyên volume/dữ liệu và các stack QA có sẵn. Gate kỹ thuật cho merge mốc integration đạt. Receipt remote sẽ ghi sau thao tác thực tế.

## Receipt merge thực tế

PR #23 đã chuyển ready rồi merge thành công vào codex/fe-be-v1-integration tại 114bfa005b5cde1d9fcdb0d176ac958411d4e8e2, expected head0ffb9d13bb3a7a82e0b8701f96c799615434be23. GitHub trả merged=true. Fetch remote và ghép thông thường vào branch chứa evidence; Git diff --exit-code theo FE/BE/OpenAPI giữa PR head và cây cuối đạt. Push descendant kế tiếp đưa hồ sơ và receipt lên cùng nhánh tích hợp, không force.

Main vẫn a13155ee13a03f1d1f997a42b5499b56bb47fbb2; source yuiyL7363fc9b được giữ. Workspace gốc dirty không checkout/reset. Worktree kiểm chứng ở C:/Users/ADMIN/.codex/worktrees/ai-v4-integration/cloude. CI push sau merge là lượt tự động mới; gate trước merge đã đạt, không ghi lượt sau là PASS khi chưa có kết quả. Hosted/owner review/main giữ phạm vi riêng.

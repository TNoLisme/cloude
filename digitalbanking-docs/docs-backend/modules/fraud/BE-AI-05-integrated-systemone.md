# BE-AI-05 — Assessment Rule + SystemOne dùng được từ FE

> **Tích hợp audit 08/12/2026:** V32 binding trong các đoạn lịch sử bên dưới là version của QA cũ. Trên chuỗi tích hợp mới, audit V1–V33 được giữ nguyên và binding advisory là V39 sau V38. Không áp chuỗi này trực tiếp vào DB QA cũ; kết quả kiểm thử và các giới hạn của revision tích hợp xem [phiếu mới](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-a79025eb/run-01.md).

## Bổ sung run-07 — scenarios-v3 additive, 07/12/2026

Theo quyết định người dùng, `X-Advisory-Capability: scenarios-v3` giữ nguyên C1–C5 và thêm customer-wide `UNUSUAL_TRANSFER_BURST` sau ưu tiên C1–C5. Burst trả WARNING với case/question null; không hỏi. Scenarios-v2 vẫn không nhận burst. Không có AI-only warning; SystemOne chỉ tạo `reviewRecommended` khi rule đã WARNING và score SUCCESS đạt threshold. Provider gửi feature `internal-advisory-v3`, prompt `internal-advisory-v4`, policy `scenarios-qa-v1` và `scenario-facts-v2` là các version riêng.

SystemOne nhận `rule_status`, `rule_reasons` allowlist, `selected_case`, policy/facts version và snapshot aggregate cặp/incoming gồm completeness, counts/sums/median/gap/latest facts. Không gửi raw history, account/customer ID, tên, description, OTP hoặc câu trả lời FE. C5 incoming aggregate nói về tiền vào nguồn đang xét, không gửi identifier. Test payload local kiểm version/facts và PII allowlist; chưa gọi hosted provider sau khi thêm v3.

Controller regression xác nhận v3 burst Warning/no case/no question và v2 cùng facts No warning. Cần còn kiểm integration HTTP thật, SystemOne hosted synthetic, trace persistence/staff UI và acceptance browser trên image mới.


> Review tiếp nối07/12 khoảng19:20: [run-06](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-06.md) ghi counterexample chuỗi đổi đích giữa scorer cũ và policy FE v2, thiếu actual facts C2–C5 trong trace/provider, explanation admin còn semantics OR baseline và các section docs cần đồng bộ. Targeted tests81backend pass/1skip,37FEpass, API generated check đạt; flag QA SystemOne true. Đây là review, không nghiệm thu các finding hoặc browser/SLA.

Ngày07/12/2026 Asia/Bangkok; HEAD6b1ada9c + working tree chưa commit. Tiếp tục BE-AI-04 theo yêu cầu người điều hành “thực hiện hết đi cho t”. Không có model ML hoặc training. Đây là Extension QA, chưa ký nghiệm thu production/BA/Risk/Security.

## 1. Vấn đề và lựa chọn

Scenarios-v1 cấp C1–C5 ở rule-only nhưng lượt combined cũ chạy provider rồi trả UNAVAILABLE/null. FE bỏ request thứ hai theo DEC-ADV-20261207-C, khiến SystemOne không còn tham gia luồng khách hàng. Bật flag đơn thuần không giải quyết việc này.

Scenarios-v2 là capability mới, giữ nguyên baseline và v1. Một request includeClassifier=true đánh giá rule C1–C5, rồi cross-check SystemOne bằng aggregate backend và rule status trong ngân sách còn lại. Chỉ khi có case rule WARNING và provider SUCCESS/score hợp lệ đạt threshold DB mới trả reviewRecommended=true. FE dùng cờ để thêm câu xác minh độc lập; không thêm câu hỏi, không nâng điểm thành kết luận gian lận. Provider thấp/lỗi/quá hạn không xóa case hoặc tự tạo case. NO_WARNING/INSUFFICIENT_HISTORY/UNAVAILABLE luôn false. Không sửa ngưỡng để có demo AI dương tính.

Response sáu trường: status/reasons/correlationId/caseCode/questionCode/reviewRecommended. Score/model/raw history/provider text không trả cho khách. C2/C5 vẫn hỏi tối đa một câu; đáp án FE không ra provider/audit/hash. Nút confirm không đợi assessment; rời review hủy/bỏ phản hồi. Response là JSON cuối, không streaming rule sớm: panel có thể loading tối đa2.5s. Tiền vẫn được kiểm riêng bởi POST transfers.

## 2. Kiến trúc và module

1. Controller parse strict/kiểm role CUSTOMER/TRANSFER_CREATE; v2 opt-in rõ ràng, capability cũ giữ nguyên semantics.
2. TransferRiskAssessment kiểm ownership nguồn, resolve đích, đọc ScenarioFacts cùng mốc t, chọn C5→C2→C3→C4→C1; capacity2 không queue.
3. Trong phần budget còn lại, đọc advisory aggregate hai phía và tuổi đích từ port hiện có. Query lỗi thì giữ rule. Không giữ transaction/connection DB trong thời gian HTTP provider.
4. PreTransferAdvisoryService.crossCheck nhận Features và trạng thái rule đã chọn, resolve classifier config có version từ advisory_config, gọi adapter an toàn. Classifier không được thay rule result.
5. SystemOneAdvisoryClient gửi numeric/enum minimized, same-owner đã xác minh, purpose tự khai và rule status. Không account/customer ID, tên, description, OTP/key/password hoặc raw history. HTTPS, không redirect, response cap8192bytes, validate score hữu hạn[0,1]. Deadline HTTP trừ cả serialize/request setup, không cấp lại ngân sách sau chuẩn bị payload.
6. Một trace COMBINED best-effort: snapshot aggregate/policy/case/reviewRecommended, classifier outcome/model/prompt/config version/threshold/score/HTTP status/latency và kết quả cuối. Staff FRAUD_READ xem qua API/UI hiện có; CUSTOMER403.

Clock t chung không có nghĩa hai projection cùng repeatable-read snapshot; không tuyên bố snapshot tuyệt đối dưới concurrent writes. Threshold/prompt/feature và QA policy là các version riêng. Ngưỡng C1–C5 hiện có trong QA config; chưa hiệu chuẩn production.

## 3. Phase và trạng thái

| Phase | Đầu ra | Trạng thái |
|---|---|---|
| Contract | API07 §8.3.3.2 → OpenAPI1.7.0 draft → generated types; strict case/question/recommendation | Đã triển khai, chờ review semantics |
| BE | V2 orchestration, monotone rule, cross-check, trace và budget | Đã triển khai; tests mục tiêu có bằng chứng run-04 |
| FE | Một request v2, dùng recommendation, không chặn confirm, stale/timeout/reset/feature-off | Đã triển khai; component/contract/gates đạt trước sửa deadline adapter |
| QA | Bật provider qua cấu hình local/proxy đã duyệt, giữ DB/volume/credentials | Image89f30dcb… đã deploy,914class vàV32khớp source; provider thật SUCCESS/TIMEOUT, audit/ledger/link qua restart đạt |
| Acceptance | Browser, bounded burst, staff trace/RBAC, audit/balance, giới hạn và PR dossier | Theo run-04, không tự đóng owner/merge |

## 4. Cấu hình và vận hành

`Deploy-AdvisoryQa.ps1 -Image digitalbanking-backend:advisory-scenarios-qa-history-systemone-6b1ada9c -EnableSystemOne` nạp đúng bốn biến provider từ backend.env local (`.env`), whitelist HTTPS host sys1-proxy.uaiymygf.workers.dev và dùng key có sẵn. Key không ra output. DPAPI credentials/PII/HMAC vẫn dùng file cũ; chỉ recreate BE/SMS, giữ PostgreSQL/DB cũ/volume. Bỏ switch là tắt SystemOne, không phải reset dữ liệu.

QA budget2000ms, HTTP timeout2s, FE2500ms. Cold/JIT/scheduling/pool/SQL có thể thêm overhead; không tuyên bố hard real-time. Test chậm chỉ chứng minh fallback; số đo bounded burst không thay production load/p95/SLA. Không có quyền gửi dữ liệu thật ra proxy theo phê duyệt fixture tổng hợp.

`Test-AdvisoryQaAccess.ps1 -VerifyCombined` kiểm C4 hiện hữu, trace và burst12 request rule-only; `-CombinedCase C1 -SkipBurst` kiểm nháp8M từ nguồn0016 tới0015 không gửi tiền. Mỗi run tối đa4 provider calls, giữ mọi outcome; không retry vô hạn. Kiểm thành công provider khác với kiểm recommendation=true.

`-ConfirmLinkedFixture` đã ghi một transfer QA1M theo key/draft cố định qa-systemone-confirm-20261207-1, refTXN23417730JP9D01P1VLQ9. Sau restart, chạy lại replay cùngref/khôngdebitthêm, assessment mới tự ghép từ bindingV32. Source hiện16.3M, đích0018 hiện1.4M. Đây là activity mới qua API thật; không sửa9timestamp seed. Lượt tạo đầu8608ms, replay154ms; replay không thay benchmark tạo mới hoặc chứng minh SLA. Read-only probe kiểm toànchain/account-ledger đều đạt.

## 5. Verification và review còn mở

FE DOM integration opt-in với API thật đã đạt lúc15:13:57: login/password/OTP/session/CSRF, một POST scenarios-v2 cho mỗi nháp, C4 ở1M và đối chứng NO_WARNING ở999999; không tạo transfer. File `PreTransferAdvisoryPanel.live.test.tsx` mặc định skip, dùng credential QA tạm từ DPAPI, không mock response. Typecheck/lint/format của thay đổi mới đạt. Đây không thay browser acceptance: công cụ browser lỗi khởi tạo kernel assets (os error3), reset/retry một lần vẫn lỗi. Browser cuối và cold-transfer SLA vẫn mở, không phải đang chờ quyền gọi SystemOne.

[run-04](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md) là nguồn kết quả thực tế theo từng revision/image; run-03 giữ bằng chứng C3/C4 trước deadline, không refresh timestamp. Không gộp số test từ nhiều lượt thành số test độc nhất.

ADV-REV-01/02 được khắc phục trong source bằng V32: bỏ wait150ms/UPDATE đồng bộ khỏi caller; worker persist binding exact-match đã đối chiếu Transfer-owned view. Link và trace insert cùng khóa customer/draft; on-insert lookup ghép COMBINED đến muộn, kể cả khi tạo lại writer. PostgreSQL tests kiểm DB lock không kéo dài caller, late insert, wrong binding/RBAC. Chỉ coi khắc phục đã kiểm chứng sau kết quả test/run-04, không giả durable outbox: queue vẫn best-effort và process có thể chết trước worker commit. Binding đã commit mới bền vững. Dữ liệu binding chia sẻ lớp retention/privacy của trace; chưa có lịch purge được owner duyệt.

ADV-REV-03: classifier có nhiều config active thì query trả empty, không tự chọn version; rule vẫn chạy. Test guard có trong JdbcAdvisoryThresholdQueryTest. Không tuyên bố database ngăn mọi interval overlap. ADV-REV-04/05: capacity/early failure có thể không có trace, queue best-effort có loss; thiếu record không có nghĩa không đánh giá. V2 totalDuration đo cả orchestration, rule/SQL và provider, còn HTTP round-trip đo riêng ở QA. Giới hạn telemetry/privacy/retention/rollout và owner sign-off vẫn phải ghi rõ.

Trước PR phải đọc các finding mở, chọn phạm vi chấp nhận/khắc phục bằng quyết định có căn cứ; chưa tự stage/commit/push/merge. Chưa có tập nhãn độc lập, không công bố precision/recall/FPR, xác suất gian lận hoặc SystemOne tốt hơn rule trên nghiệp vụ thật.

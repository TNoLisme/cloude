# FE-REL-V1-AI-ADVISORY / run-04 — Rule và SystemOne trên luồng FE thật

## 1. Định danh và đầu vào

- Ngày07/12/2026 Asia/Bangkok; Codex. HEAD6b1ada9c + working tree nhiều phiên chưa commit.
- Task: FE-REL-V1-AI-ADVISORY. Nguồn: AGENTS, FE README/tracker/lifecycle/template, FE-03/CUST-TRANSFER, API07, DESIGN-ADV-06/acceptance07, Modules contract và run-03.
- User yêu cầu “thực hiện hết đi cho t” sau danh sách hoàn thiện Rule+SystemOne, timeout/trace/QA/browser/docs. Quyền gọi proxy đã có, chỉ fixture tổng hợp. Không tự ký owner/production/merge.
- Contract additive OpenAPI1.7.0 draft, capability scenarios-v2; YAML SHA256 `d358cdf99264d7319b19bfc7df683b6b41c869a10a7ba965a4ebbf75c590b84a`; giữ baseline/scenarios-v1 cho client cũ.

## 2. Kiểm tra sẵn sàng

DB/volume/credentials hiện có giữ nguyên. SystemOne phải được bật rõ ràng qua deploy script với host proxy đã duyệt, không đọc secret container. Fixture C3 đã có hạn; không sửa timestamp hoặc hạ ngưỡng. Run-03 vẫn là bằng chứng C3/C4 trước deadline.

## 3. Thay đổi và kịch bản

Một POST FE includeClassifier=true/scenarios-v2, backend tính case rule trước rồi cross-check SystemOne trong ngân sách còn lại. Chỉ khi case rule đã WARNING và score hợp lệ đạt threshold DB mới bật reviewRecommended để FE thêm hướng dẫn xác minh độc lập. Không tạo case/câu hỏi AI-only, không hạ rule, không trả score/PII/provider text. Confirm không chờ request; kết quả trả sau khi rời review bị bỏ. Không streaming kết quả rule: panel chờ tối đa2.5s, BE budget2s; ảnh hưởng latency phải đo thực tế.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Kết quả thực tế / phạm vi |
|---|---|
| FE component/contract | Node22.14.0, Vitest4file34tests pass: panel12, M5advisory2, contracts19, customer-read1. Có kiểm recommendation=true, strict malformed/AI-only, một request, feature-off, stale/back/timeout. Đây là test tổng hợp, không phải provider/browser thật. |
| FE gates | Typecheck, api:check, lint, format:check và Vite build exit0. Zod/Rollup annotations và chunk>500kB vẫn cảnh báo. Không thêm dependency. |
| Backend core | Nhóm cuối BUILD SUCCESSFUL2m4s:78tests/9classes,0fail/error,1skip (hosted test opt-in; runtime hosted được kiểm riêng qua bank API). Gồm56test mục tiêu và22architecture;77đã chạy/pass. Controller16, service13, client12chạy+1skip, tracePG5, overlap1, contract5, canonical3. XML đã giữ trong build/advisory-qa/run-04-final. Không cộng overlap của các lượt trước. |
| Lỗi trong kiểm thử | Test HTTP timeout có một lượt chưa nhận request trong cửa sổ500ms; chạy riêng và cả nhóm sau đó pass, không tăng timeout để ép pass. PostgreSQL test cũ giả counter failures luôn0 bị ảnh hưởng bởi test DB-lock chủ động; sửa so với baseline counter mỗi test. Không sửa production counter để làm xanh test. |
| Image cuối | `sha256:89f30dcbb340a5fec0db0392dff9ade8105338b629c79aac1014e0678dbd8df3`; JAR SHA256 `dcec3864a8313b49b0a3f84d8fef31384d14945c2915cf3fc31754f8f82b680e`;914class khớp source compiled,0lệch, SQLV32 hash khớp. Không chỉ suy từ tag/health. |
| Deploy | Deploy-AdvisoryQa.ps1 -Image advisory-scenarios-qa-history-systemone-6b1ada9c (đủ prefix digitalbanking-backend:) -EnableSystemOne exit0; SystemOne flagtrue. PG giữ StartedAt2026-12-07T01:11:01.401773165Z và volume, DB cũ/credentials không đổi. MigrationV32 áp forward, không sửa migration cũ. |
| Hosted qua bank API cuối | VerifyCombined lúc15:01:29:4request C4 đều WARNING/caseC4, questionnull. Hai TIMEOUT vẫn giữ rule; hai SUCCESS clef-omni/prompt internal-advisory-v2/configv1, score0.2685<0.400 nên reviewRecommended=false, trace/response khớp. Draft suffix8295… và705c…; assessment68/69. Không ép ngưỡng để có AI dương tính. |
| Latency provider cuối | Cold sample total2122ms/HTTP2240ms; timeout warm1901/1942ms; SUCCESS total576/530ms và HTTP613/578ms. Config lookup và HTTP setup đã trừ budget, nhưng JIT/scheduling/SQL vẫn có overhead; không tuyên bố hard2s hoặc p95 production. |
| Bounded burst cuối |12request RULE_ONLY đồng thời:4WARNING,8UNAVAILABLE do capacity2, không500; conservative upper bound343ms (đồng hồ lấy sau WhenAll, không phải p95 từng request). Không queue provider. Bản trước sửa deadline có mẫu374ms, không gộp thành load benchmark. |
| Giao dịch QA thật | ConfirmLinkedFixture tạo một transfer1M, refTXN23417730JP9D01P1VLQ9, draft/key qa-systemone-confirm-20261207-1, COMPLETED; source17.3M→16.3M, target0018 .4M→1.4M. Lượt tạo đầu8608ms, chưa đạt bằng chứng latency giao dịch mong muốn; không quy kết nguyên nhân AI khi chưa có baseline đối chứng. |
| Replay và link qua restart | Sau deploy image cuối, cùng key/payload replay ref gốc, debitThisRun0, response154ms (đây là replay, không phải tốc độ tạo mới). Staff thấy2trace cùng draft gắn đúng ref, gồm assessment phát sinh sau restart: binding V32 bền vững/on-insert lookup có hiệu lực. Không tạo transfer thứ hai. |
| DB integrity/RBAC | Probe read-only repeatable-read: full auditChainPASS,9historical fixture/18ledger/9audit/0unbalanced, toàn bộ COMPLETED0unbalanced và0accountLedgerMismatch. CUSTOMER đọc staff trace403, ADMIN đọc được outcome/model/threshold/version/latency. |
| FE DOM với API thật | Lúc15:13:57, opt-in `PreTransferAdvisoryPanel.live.test.tsx`:1test pass/8173ms (runner15.89s). Password→OTP đúng challenge→session/CSRF qua API thật, render React/jsdom với fetch tới QA; C4 ở1M và NO_WARNING ở999999, đúng một POST scenarios-v2/includeClassifier=true mỗi nháp, không gửi description, không có câu hỏi C4. Không POST transfer, không mock response nghiệp vụ. Đây là DOM+HTTP integration, không phải browser/cookie-policy acceptance hoặc bằng chứng provider SUCCESS của riêng hai request này. |
| Browser cuối | Sau khi session hết hạn, công cụ browser không khởi tạo được: `failed to write kernel assets: The system cannot find the path specified. (os error 3)`; reset một lần rồi thử lại vẫn lỗi. Không có takeover đang chờ, đăng nhập lại không tự sửa lỗi công cụ này. Chưa xác minh browser scenarios-v2 của image cuối; run-03 C3/C4/C5 là capability cũ, không lấy thay thế. |

Các lần trước image cuối: C4 SystemOne SUCCESS score0.1531<0.400; C1 draft8M cũng SUCCESS nhưng chưa nâng recommendation. Có một workflow gặp HttpClient timeout15s trước khi có summary, chưa xác định endpoint ở lượt đó; thêm diagnostic path an toàn và chạy lại thành công, không in credential/OTP. Sau transfer thật, aggregate thay đổi nên score0.2685 không phải phép lặp cùng snapshot với0.1531. Không gọi đây là đo precision hoặc model tốt hơn rule.

## 5. Tài liệu và review

Đồng bộ semantics→YAML→types→FE. Owner review, UI review, production rollout và merge approval vẫn mở; authorization thực hiện không thay bằng chứng nghiệm thu.

## 6. Kết quả lần chạy

Tích hợp BE/FE, provider thật, migration/link, API/bounded burst/invariant đã có bằng chứng. Chưa chốt browser cuối, SLA/p95 giao dịch, owner/privacy/retention/rollout hoặc merge. Queue trace/link vẫn best-effort trước commit, không được gọi durable outbox. Recommendation=true hiện được kiểm bằng component/controller tổng hợp; hosted fixtures vừa chạy chưa vượt ngưỡng, không có bằng chứng browser true-path với provider thật.

Không stage/commit/push/merge; cached diff rỗng, secrets .env/DPAPI gitignored. C3 seed ban đầu hết14:03:29 ngày07/12, không sửa timestamp. Giao dịch API mới có thể thay đổi case/cửa sổ thực tế; deadline từ9reference seed chỉ mô tả snapshot gốc. Giữ toàn bộ dữ liệu QA đã tạo, không rollback bằng chỉnh số dư/timestamp. Bước tiếp là khôi phục công cụ browser hoặc kiểm thủ công theo acceptance, rồi đo baseline giao dịch mới và latency có đối chứng; không yêu cầu user login như cách sửa lỗi assets.

Test live mới mặc định skip, chỉ chạy khi `RUN_INTEGRATED_ADVISORY_QA=1` và có `APP_QA_PASSWORD`/`QA_SMS_TOKEN` nạp tạm từ DPAPI, xóa/khôi phục môi trường sau chạy. Chỉ dùng fixture tổng hợp trên18083/18084, không in password/OTP/cookie. Sau khi thêm test: TypeScript build, ESLint file và Prettier file exit0. Test34 trước đó và live1 là hai lần chạy riêng, không gọi là một suite35test.

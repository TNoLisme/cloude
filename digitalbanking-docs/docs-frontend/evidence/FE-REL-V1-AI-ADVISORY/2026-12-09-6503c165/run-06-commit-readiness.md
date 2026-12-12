# Transfer Advisory — run-06: hoàn thiện ngoài E2E và hướng dẫn demo

## 1. Đầu vào và phạm vi

09/12/2026 Asia/Bangkok, Codex. HEAD 6503c165 + working tree/index dirty từ trước. User yêu cầu thực hiện phần còn lại để chuẩn bị commit cho người khác audit/test, trừ E2E, đồng thời làm rõ các case và cách demo. Không commit/push/stage; không tự ghi owner đã review. Đã đọc AGENTS, FE README/roadmap/lifecycle/template, đặc tả và các nguồn advisory common/backend hiện hành.

## 2. Môi trường và quyết định

QA backend healthy, image sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca; DB advisory_scenarios_qa_20261209; budget 4500ms/provider enabled/4s. SMS exited sau host restart; đã docker start advisory-shadow-qa-sms-1, không đổi config/DB/volume. Không đụng stack backend khác đang restart.

Browser E2E và luồng chuyển tiền end-to-end được để lại cho người audit/test theo yêu cầu user. Sẽ kiểm code/contract/unit/PostgreSQL/non-browser integration; mọi kết quả phải ghi sau khi chạy, không dùng kế hoạch làm bằng chứng.

## 3. Công việc và kết quả

### Code và demo tooling

- Thêm SystemOneAdvisoryWiringTest: HTTP provider double cục bộ → SystemOneAdvisoryClient thật → Fraud service → TransferRiskAssessment/controller → customer JSON/trace. 14 lượt: có/không C1 × 4 biên 0.6999/0.7000/0.8999/0.9000 và 3 lỗi TIMEOUT/HTTP_ERROR/INVALID_RESPONSE. Không có hosted calls; không chứng minh bank HTTP middleware/browser. Lần đầu fixture masked account sai contract làm test fail, đã sửa fixture; lần cuối PASS.
- Preview dev/mock thêm C2/C3/C4/C5/burst/RED generic, giữ neutral/error/slow. Thêm 6 test demo về nội dung/câu hỏi và không submit transfer. Không biến mock thành provider thật.
- Thêm Start-AdvisoryQaDemo.ps1: -WhatIf, pin image, Restore/seed chính thức trên DB mới, kiểm C1/burst/C3/C4 qua API/trace/RBAC/balance, đọc persisted deadlines bằng banking_app trong READ ONLY qua password stdin, ghi manifest không secret. Không đọc secret từ container/log.
- Test-AdvisoryQaV4Api/Frontend nhận ExpectedDatabase có validation; giữ guard image. VerifyHistory chỉ chạy rule-only, kiểm burst không case/question. Sửa Javadoc service để phân biệt legacy OR với v4 provider-led, không đổi logic production.

### Các kết quả thực chạy

| Gate / lệnh | Kết quả |
|---|---|
| Gradle targeted Advisory/SystemOne/controller/history/migration | BUILD SUCCESSFUL; snapshot XML 91 tests, 3 skipped, 0 failure/error (88 pass). Hosted opt-in skip, không phải provider failure |
| Gradle 7 lớp exact recipient PG/trace PG/threshold PG/service/policy/scorer/metrics | BUILD SUCCESSFUL; 48 tests, 0 skip/failure/error |
| FE lint/typecheck/api:check/format:check/build | PASS; API v1/v2 generated khớp; build chỉ cảnh báo kích thước chunk và annotation dependency |
| Test-AdvisoryQaV4Frontend.ps1 trên QA V40 trước chuyển DB demo | PASS 1/1, customer → assessment → staff sau selector fix. Một assessment combined, models tối đa 3 theo chain; không có observer đếm HTTP attempts trong lượt này, không suy 1 assessment là 1 attempt. Không submit transfer |
| FE targeted panel/page/staff/demo | 30/30 pass, 4 files |
| Full FE song song lần đầu | FAIL: 325 pass, 7 fail, 2 live opt-in skip; nhiều timeout 20s |
| Full FE một worker khi BE/demo cùng chạy | FAIL: 336 pass, 2 fail timeout (CustomerPreview/AuthPreview), 2 skip |
| Rerun riêng hai file timeout, cùng timeout mặc định | PASS 12/12. Không tăng timeout hoặc sửa assertion để che lỗi |
| Full FE cuối khi không chạy BE đồng thời | PASS: 53 files pass/2 live opt-in skip; 338 tests pass/2 skip, 0 fail. `pnpm exec vitest run --maxWorkers=1`, 277.59s. Không sửa timeout/assertion của hai bài preview cũ |
| PowerShell parser/Start demo -WhatIf | PASS; WhatIf không chuyển DB |
| HTTP dev FE /login | 200/Vite; /api qua proxy có trả response backend. Không là browser E2E |
| Preview riêng 5174 | HTTP 200/Vite tại ?advisoryPreview=v1; chỉ xác minh phục vụ trang, chưa browser interaction. API thật tiếp tục ở 5173 |
| Docs/PowerShell/git checks | 294 link local hợp lệ ở lượt cuối; parser các script advisory PASS; git diff --check PASS; manifest nằm trong gitignore |

Lệnh Gradle đầu: `./gradlew.bat test --tests '*Advisory*' --tests '*SystemOne*' --tests '*TransferRiskAssessmentControllerTest' --tests '*JdbcTransactionHistoryPostgreSqlIntegrationTest' --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest' --console=plain`. Lượt exact dùng AdvisoryRecipientActivityPostgreSqlIntegrationTest, AdvisoryAssessmentTracePostgreSqlIntegrationTest, AdvisoryThresholdPostgreSqlIntegrationTest, PreTransferAdvisoryServiceTest, AdvisoryScenarioPolicyTest, AdvisoryScenarioScorerTest, RecipientActivityMetricsTest (FQCN trong code). Không cộng các lượt rerun thành số test độc nhất.

### Runtime demo đã kiểm

Phiên cuối: `advisory_scenarios_qa_demo_20261209_040156`, image sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca, verifiedAt 2026-12-09T04:03:09.5039629Z. SystemOne ON/4s, backend 4500ms. Manifest build/advisory-qa/demo-session.json được gitignore. C3 validUntil **11:18:54 +07 ngày 09/12**; C4 **22:52:54 +07 cùng ngày**, chỉ là hạn snapshot lúc seed, không bảo đảm còn khớp sau các transfer mới.

| Assessment | Rule / kết quả | HTTP ms / backend ms |
|---|---|---|
| 1 | C1, YELLOW/RULE, SKIPPED | 167 / 101 |
| 2 | Burst, không case/question, YELLOW/RULE, SKIPPED | 106 / 45 |
| 3 | C3, YELLOW/RULE, SKIPPED | 55 / 27 |
| 4 | C4, YELLOW/RULE, SKIPPED | 54 / 23 |

Customer 403 cho staff detail, balance không đổi; không transfer. Đây là 4 mẫu rule-only, không là p95/SLA/provider failure evidence. Hosted không được gọi trong demo initialization.

Hai lần wrapper trước bị dừng an toàn sau tạo DB: lần một phát hiện kỳ vọng negative 999.999 sai vì fresh burst; lần hai không lấy được deadline từ log do structured logger bỏ message. Đã sửa dùng kỳ vọng burst thực và đọc timestamp persisted READ ONLY. Giữ các DB `advisory_scenarios_qa_20261209`, `advisory_scenarios_qa_demo_20261209_035438`, `advisory_scenarios_qa_demo_20261209_035900`; không xóa volume/tài khoản/audit hoặc sửa timestamp. Lượt cuối script chạy trọn bài PASS. PostgreSQL preservation được Restore-AdvisoryQa kiểm Id/StartedAt/volume, chỉ backend/SMS recreate.

## 4. Tài liệu và trạng thái bàn giao

[BE-AI-07](../../../../docs-backend/modules/fraud/demo/BE-AI-07-cases-and-demo.md) chứa điều kiện/công thức/copy C1–C5/burst, thao tác thật và preview riêng, login/OTP và deadline. Đồng bộ BE-AI-05/index/handover/tracker/FE-03/CUST-TRANSFER, ghi quyết định user trong DEC-AI-06. Không tạo phê duyệt PO/BA/Security hoặc xác nhận merge.

E2E browser/money journey chưa chạy theo yêu cầu user. Chưa xác nhận SLA/FPR/threshold calibration, owner/privacy/retention review hay production rollout. Code/docs/demo chuẩn bị cho audit/commit là mốc riêng, không tự đóng task cha theo FE-TEST-03. Không staging/commit/push. Index SHA-256 trước/sau các sửa đến mốc kiểm: 5E5C5C3F2D1522D63FD8DE5914E4023DDCFE17B75991E853A4603AABEE524DB6.

**Kết luận:** phần triển khai/checks không E2E và công cụ/hướng dẫn demo đã hoàn thiện để user review/stage/commit cho auditor. Full FE cuối đạt; giữ các lượt fail trước đó làm bằng chứng giới hạn khi chạy đồng thời trên máy local. Skill Security and Hardening dùng để rà guard tên DB/image/project/volume, READ ONLY query, password stdin/DPAPI và manifest không secret; đây không phải security audit hay owner sign-off. Không thêm auth flow/CORS/quyền hoặc dependency mới.

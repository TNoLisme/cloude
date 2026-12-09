# FE-REL-V1-AI-ADVISORY — Run 04: API QA và FE integration V40

Ngày: 09/12/2026, Asia/Bangkok. Phạm vi được người dùng cho phép: chạy API runtime QA và FE integration với API thật. Không chạy browser E2E, không chuyển tiền, không deploy/restart/reset dữ liệu trong lượt này.

## 1. Runtime và nguồn kiểm thử

| Thuộc tính | Giá trị đã quan sát |
|---|---|
| Source | HEAD `6503c165` + working tree có thay đổi từ trước; không coi HEAD là toàn bộ source của image |
| Backend image | `digitalbanking-backend:advisory-scenarios-qa-history-6503c165` |
| Image digest | `sha256:c687017f7783df6ed6b4ec2c116dbd85a3e7fc09badcfb446cdc5c8bef4fa4ca` |
| Backend | `advisory-shadow-qa-backend-1`, healthy |
| Database | `advisory_scenarios_qa_20261209`; Flyway V39/V40 thành công |
| Classifier config | `SYSTEM_ONE_NOUL`, version 2, thresholds `0.700` / `0.900` |
| Timeout | SystemOne `4s`, assessment backend `4500ms`, FE source `5000ms` |
| Bank API | `http://127.0.0.1:18083/api/v1` |
| QA SMS mailbox | `http://127.0.0.1:18084/messages` |
| Origin của harness | `http://localhost:5173` |
| Provider được duyệt | `https://sys1-proxy.uaiymygf.workers.dev/v1`, chỉ fixture tổng hợp |

PostgreSQL giữ container ID `cff6e838f7d89536591e29545b7e185f883c5332c1f3529818a556a984a36213` và named volume `advisory-shadow-qa_postgres-data`; DB cũ `advisory_scenarios_qa_20261207` vẫn còn. Khi chạy tests, StartedAt là `2026-12-08T23:29:43.75304911Z`. Kiểm metadata read-only sau khi nền tảng khởi động lại thấy StartedAt `2026-12-09T02:48:28.699896771Z`, cùng ID/image. Agent không thực hiện restart; không kết luận nguyên nhân restart, cũng không tuyên bố StartedAt giữ nguyên tới cuối phiên. Các kết quả API/live bên dưới được đo trước mốc này.

## 2. API runtime QA: kết quả thực tế

Dùng login/password/OTP/session/CSRF thật trên fixture QA. Có tổng cộng **3 assessment COMBINED** và **2 assessment RULE_ONLY** trong lượt. Đây là số bank assessment, không phải số HTTP model attempts bên trong adapter. Không gọi thêm provider để tìm score cao hoặc che một lần fail.

### Combined với hosted SystemOne

| Assessment | Nguồn | HTTP / classifier | Score | Warning / decision source | Kết quả harness |
|---|---|---|---:|---|---|
| 1 | API probe | 200 / SUCCESS | 0.1303 | NONE / PROVIDER | API thành công; backend total 2812ms, request 2886ms |
| 2 | FE live attempt 1 | 200 / SUCCESS | 0.1285 | NONE / PROVIDER | Assertions customer/schema/trace/403 đã qua; fail selector staff |
| 3 | FE live attempt 2 | 200 / SUCCESS | 0.1242 | NONE / PROVIDER | Assertions customer/schema/trace/403 đã qua; fail selector staff |

Assessment 1 hoàn tất lúc `2026-12-09T00:45:59Z` (task `task-9608`). Draft tổng hợp: `qa-v4-api-1e584afdc77d47b58bd92a36f0703341`. Response customer đúng sáu trường v4: `status`, `warningLevel`, `reasons`, `correlationId`, `caseCode`, `questionCode`; không trả score/model. Trace lưu mode `COMBINED` và dữ liệu `recipient-activity-v1`.

### Rule-only đối chứng, không gọi provider

Chạy script bản đã bổ sung guard với `-RuleOnly`; hoàn tất `2026-12-09T00:57:21Z` (task `task-9686`), PASS.

| Ca | Assessment | HTTP | Status / warning / case | Classifier / score | Source / mode | Request / backend total |
|---|---|---|---|---|---|---|
| C1 positive, 8.000.000 VND, đích fixture `000000000015` | 4 | 200 | WARNING / YELLOW / C1 | SKIPPED / null | RULE / RULE_ONLY | 168ms / 106ms |
| Negative, 999.999 VND, đích fixture `000000000018` | 5 | 200 | NO_WARNING / NONE / null | SKIPPED / null | RULE / RULE_ONLY | 59ms / 24ms |

Cả hai đọc được staff trace bằng tài khoản staff; CUSTOMER nhận 403 khi truy cập staff detail. Balance trước/sau không đổi và không submit transfer. Rule-only chứng minh đường rule hoạt động, **không tương đương ép provider TIMEOUT/HTTP_ERROR/invalid rồi kiểm fallback**.

## 3. FE integration với API thật

[Live test](../../../../../digitalbanking-frontend/src/features/transfers/v1/PreTransferAdvisoryPanel.live.test.tsx) dùng component/client thật trong Vitest/jsdom, HTTP thật, không MSW hoặc fake response. Customer và staff dùng session riêng. Test kiểm strict schema v4, thông điệp customer ứng với response thực tế, không lộ thuật ngữ kỹ thuật, đổi description không tạo thêm assessment, parse staff list/detail, trace và 403.

Hai lượt combined lúc 07:49–07:53 local không pass trọn bài:

1. Task `task-9632`, assessment 2, draft `qa-live-panel-545e5b3a-1bfd-4246-8e01-d61ec222afa2`: fail `Found multiple elements with the text: recipient-activity-v1`.
2. Task `task-9652`, assessment 3, draft `qa-live-panel-dfe69e23-6fb6-4a3a-9111-a47bdd3b25de`: fail `Unable to find an element with the text: recipient-activity-v1` sau đổi sang exact-match. Version nằm trong summary có nội dung khác và snapshot JSON, không phải một text node độc lập như selector giả định.

Đã sửa selector giới hạn trong hàng bảng có label `Hoạt động người nhận (24h & nền 30 cửa sổ)`, kiểm version và các nhãn incoming/outgoing/same-owner. Không cần sửa production component. Balance assertion nằm sau selector nên **chưa chạy ở hai lượt fail**; bản nháp evidence trước đã ghi quá mức và được đính chính ở đây.

Để không phát sinh thêm hosted call, chạy read-only trên assessment 3:

```powershell
.\scripts\Test-AdvisoryQaV4Frontend.ps1 -ExistingAssessmentId 3
```

Task `task-9685`, hoàn tất `2026-12-09T00:57:28Z`: **PASS 1/1**, test 2824ms, run 12.83s. Kết quả sanitized:

```json
{"assessmentId":"3","warningLevel":"NONE","classifierStatus":"SUCCESS","score":0.1242,"staffDetailRendered":true,"customerForbidden":true,"balancesUnchanged":true,"assessmentRequests":0,"transferSubmitted":false}
```

Read-only mode login customer/staff thật, lấy trace tổng hợp thuộc fixture `qa-live-panel-*`, render staff detail, kiểm 403/balance, và guard cấm POST assessment. Nó không render lại customer panel hay phát lại customer response. Vì vậy customer integration và staff follow-up có bằng chứng riêng, **không tuyên bố một lượt combined mới đã pass từ đầu tới cuối sau khi sửa selector**.

## 4. Thay đổi và bảo toàn

- [Test-AdvisoryQaV4Api.ps1](../../../../../digitalbanking-backend/scripts/Test-AdvisoryQaV4Api.ps1): API probe pin DB/image digest, giới hạn POST cho auth và assessment, không redirect, output sanitized/response allowlist, đối chiếu warning/trace/threshold, 403, balance và logout trong finally. Default là một combined request; `-RuleOnly` là hai đối chứng không provider.
- [Test-AdvisoryQaV4Frontend.ps1](../../../../../digitalbanking-backend/scripts/Test-AdvisoryQaV4Frontend.ps1): wrapper pin DB/image, nạp credential QA DPAPI vào process environment tạm, khôi phục environment khi kết thúc; thêm `-ExistingAssessmentId` để kiểm staff mà không tạo assessment.
- [PreTransferAdvisoryPanel.live.test.tsx](../../../../../digitalbanking-frontend/src/features/transfers/v1/PreTransferAdvisoryPanel.live.test.tsx): thay assertions scenarios-v2 cũ bằng v4, chỉ một assessment ở normal mode; thêm staff/RBAC/balance và read-only mode.
- [AdvisoryAssessmentTracePanel.tsx](../../../../../digitalbanking-frontend/src/features/staff/v1/AdvisoryAssessmentTracePanel.tsx): component hiện có đã render recipient activity; không sửa production component trong lượt này.

Không đổi threshold, model/hostname, timeout hoặc semantics; không submit transfer, không sửa balance/timestamp/seed, không reset/deploy/restart. Harness không in password/key/cookie/OTP hoặc đọc secret từ container/process. Bản đầu API probe chưa có cleanup session hoàn chỉnh; các phiên diagnostic ban đầu để hết hạn tự nhiên. Bản cuối có logout trong finally, không xoá session ngoài API để che lịch sử.

Working tree có thay đổi trước task: 45 file staged, index hash `0B98EA25A80F10FE969D7CFC0B5C6A02DA622B8BBF97AB07AF22248EFAE92FD2`. Sau restart quan sát 58 file staged, hash `5E5C5C3F2D1522D63FD8DE5914E4023DDCFE17B75991E853A4603AABEE524DB6`; index thay đổi ngoài thao tác của agent. Không suy nguyên nhân/không reset index. Agent không chạy git add/commit/push/merge/stash. Các sửa evidence cuối giữ unstaged, không ghi đè staging hiện hữu.

## 5. Kiểm tra cục bộ

| Kiểm tra | Kết quả |
|---|---|
| FE regression mục tiêu | 21/21 trong 3 file: panel 14, M5 advisory 2, staff trace 5; task `task-9656`, hoàn tất `00:53:25Z` |
| Prettier, ESLint mục tiêu, typecheck sau sửa cuối | PASS, task `task-9700`, hoàn tất `02:50:53Z`, exit 0 |
| PowerShell AST hai wrapper mới | PASS |
| Git diff whitespace check trước cập nhật docs cuối | PASS; chỉ cảnh báo LF→CRLF |

Regression: [PreTransferAdvisoryPanel.test.tsx](../../../../../digitalbanking-frontend/src/features/transfers/v1/PreTransferAdvisoryPanel.test.tsx), [M5TransferPage.advisory.test.tsx](../../../../../digitalbanking-frontend/src/features/transfers/v1/M5TransferPage.advisory.test.tsx), [AdvisoryAssessmentTracePanel.test.tsx](../../../../../digitalbanking-frontend/src/features/staff/v1/AdvisoryAssessmentTracePanel.test.tsx). Không chạy full suite, không nâng dependency. Toolchain Node 22.14.0 / pnpm 10.34.9.

## 6. Tái kiểm an toàn và giới hạn nghiệm thu

Từ backend workspace, hai lệnh sau không gọi SystemOne và không chuyển tiền; vẫn có auth/session và, với RuleOnly, ghi assessment trace:

```powershell
.\scripts\Test-AdvisoryQaV4Api.ps1 -RuleOnly
.\scripts\Test-AdvisoryQaV4Frontend.ps1 -ExistingAssessmentId 3
```

Default của hai wrapper có thể tạo assessment combined và gọi hosted provider. Không chạy lại default trong lượt này. Guard pin exact QA DB/image; khi identity khác, dừng để review thay vì bỏ guard.

- Đã xác minh image mới/V40, API thật, score hợp lệ, rule-only positive/negative, trace persistence, CUSTOMER 403, customer integration và staff read-only rendering.
- Cả ba combined score đều dưới 0.70. Chưa quan sát provider YELLOW/RED, TIMEOUT/HTTP_ERROR/invalid fallback trên runtime revision này. Không sửa threshold hoặc ép score để tạo evidence.
- Chưa chạy browser E2E. jsdom dùng cookie transport thủ công không chứng minh browser CORS/SameSite, Vite-tab behavior hoặc luồng người dùng trọn vẹn.
- Không có live money-flow/confirm trong lượt này. Regression mục tiêu không thay thế kiểm browser confirm trong lúc assessment còn pending.
- Không xác nhận toàn bộ acceptance matrix, recipient-history scenario matrix, burst/load/p95/SLA hoặc production/BA/Risk/Security sign-off từ các ca giới hạn trên.

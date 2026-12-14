# Theo dõi công việc và vấn đề mở FE

> **Docs review 09/12 — run-07:** chuẩn hóa common/API v4, V39/V40, FE/current-vs-history, metadata/changelog và liên kết. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-07-markdown-review.md|Findings và kiểm chứng docs-only]]. Không stage/commit, không có kết quả E2E hoặc owner approval mới; số test run-06 phía dưới vẫn thuộc run-06.

> **Sẵn sàng review/commit để audit, 09/12/2026 — run-06:** user yêu cầu hoàn thiện ngoài E2E và hướng dẫn demo. Đã bổ sung HTTP provider wiring test/preview đủ C1–C5/burst/RED, rerun combined live sau selector, seed DB demo mới và kiểm C1/burst/C3/C4. Full FE cuối 338 pass/2 opt-in skip/0 fail; lint/type/API/format/build đạt; hai nhóm BE targeted đạt. Xem [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md|kết quả/gates]], [[digitalbanking-docs/docs-backend/modules/fraud/demo/BE-AI-07-cases-and-demo.md|hướng dẫn]]. Chưa stage/commit. Browser/money-flow E2E, owner review và production không tự đóng. Đoạn run-04 dưới đây là mốc trước run-06.

<details>
<summary>Các mốc lịch sử advisory — đọc theo revision, không phải trạng thái hiện hành</summary>

> **Snapshot trước run-06, 09/12/2026:** v4/OpenAPI 1.9.0, provider-led YELLOW/RED và rule fallback; timeout 4s/4500ms/FE 5s. QA V40 có 3 combined SUCCESS/NONE và 2 rule-only positive/negative. Staff read-only pass sau sửa selector; ở mốc đó hai combined live test chưa pass trọn bài. Run-06 phía trên bổ sung rerun/checks; không đọc snapshot này như trạng thái hiện hành. [[digitalbanking-docs/docs-backend/modules/fraud/tasks/evidence/BE-AI-verification-index.md|Chỉ mục]].

> **API QA + FE integration V40, 09/12:** image `advisory-scenarios-qa-history-6503c165`, DB `advisory_scenarios_qa_20261209`, V39/V40 đã kiểm. Ba combined assessment SUCCESS/score hợp lệ (`0.1303`, `0.1285`, `0.1242`), đều NONE/PROVIDER; hai rule-only đạt C1 YELLOW và negative NONE. Hai FE live combined qua customer/schema/trace/403 nhưng fail selector staff; sửa selector rồi read-only assessment 3 PASS 1/1, staff recipient activity/403/balance, không tạo assessment mới. Không coi toàn bộ combined test đã xanh. FE regression 21/21 và lint/format/typecheck pass. Không chuyển tiền, không đổi cấu hình hay gọi thêm hosted; browser E2E/live confirm/provider vàng-đỏ/error fallback runtime còn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-04-api-fe-integration.md|run-04 API/FE integration]].

> **Đồng bộ timeout 09/12 — mốc lịch sử trước deploy V40:** local/example và QA runtime đã là SystemOne `4s` / backend `4500ms`; FE source giữ `5000ms`. Backend targeted 66 pass/2 hosted skip (6 lớp); binding kiểm default/YAML/override. FE targeted 16/16 pass; hosted synthetic thêm đúng 1 HTTP attempt, 200/SUCCESS/score 0.0533, adapter 3096ms, không gọi fallback. Recreate backend/SMS bằng image `advisory-scenarios-qa-history-run10` cũ, không deploy source mới/V40; PostgreSQL/DB/volume giữ nguyên, migration V32. FE browser và bank assessment API revision mới chưa kiểm trong lượt này, không đóng nghiệm thu AI/SLO. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-03-timeout-sync.md|run-03 timeout sync]].

> **Chẩn đoán hosted 09/12 — mốc lịch sử trước đồng bộ:** hai HTTP attempts synthetic trả 200/JSON hợp lệ/SUCCESS; primary budget test 4s hoàn tất 2975ms, chain `.env` 2s hoàn tất 1547ms ở primary. `.env` còn ghi đè timeout/budget thành 2s/2000ms; không deploy/sửa DB hoặc config. Nguyên nhân FAILED cũ chưa xác định vì thiếu outcome/stage; không kết luận timeout từ OptionalDouble rỗng. Observer/test cục bộ và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-6503c165/run-02-hosted-diagnosis.md|run-02 hosted diagnosis]]. Không đóng nghiệm thu task cha/browser/SLO.

> **Tích hợp sau stash pop, 08/12:** HEAD `a79025eb` cộng working tree chưa commit; 6 conflict đã ghép, binding chuyển V39. FE lint/typecheck/API/format đạt; full test chạy lại một worker 330 pass/2 skip và build đạt. Backend targeted đầu tiên 194 pass/1 skip; nhóm bổ sung chạy lại đạt 221 pass sau sửa assertion V33 thành V39. Browser/runtime, RBAC, burst, latency và history fixture cũ vẫn mở; kết quả cũ không chứng minh revision này. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-a79025eb/run-01.md|Phiếu tích hợp]].

> Mốc lịch sử merge audit-E2E 08/12: trước stash pop, merge chỉ gồm advisory baseline; kết quả tại [FE-MERGE-AUDIT/run-01](../evidence/FE-MERGE-AUDIT/2026-12-08-6b1ada9c/run-01.md). Việc tích hợp scenarios-v3 sau stash pop có bằng chứng kiểm thử riêng ở trên; không suy nghiệm thu runtime/browser từ kết quả cũ.

> **Run-10, mốc lịch sử trước hợp nhất:** Browser C4 hiện banner thực ở 4 lượt; không đủ bằng chứng khẳng định nguyên nhân hai abort cũ. History lỗi vì 9 reference fixture legacy không hợp lệ theo contract; fixture tạo mới đã sửa, DB cũ vẫn giữ nguyên và history chưa hết lỗi. Image build ban đầu bị chặn bởi Docker Hub TLS; sau đó user build/deploy local và browser C4 hiện banner, nhưng chưa bắt được confirm pending hoặc stale-response race. Các gate burst/OTP/staff/performance vẫn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-10.md|run-10]].

> **Run-09 browser update:** Chrome thật kết nối được sau user bật DevTools và đăng nhập fixture. Ở review C4 (`****0016` → `****0018`, 1.000.000 VND), FE gửi `scenarios-v3` nhưng assessment 2 lần `net::ERR_ABORTED`; UI fallback, không câu hỏi, confirm còn enabled; không confirm. Nguyên nhân abort chưa tách được giữa timer 2.5s và effect cleanup (không có timing/initiator; evaluate_script bị permission denied). C1/burst/v2/C5/staff và browser OTP chưa kiểm; xem [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-09.md|run-09]].

> **Run-09:** QA v3 đã kiểm C1 với provider SUCCESS/TIMEOUT, trace versions và replay; burst đổi đích, giao dịch mới, browser và performance chưa nghiệm thu. Browser bị chặn Chrome DevTools 403. Xem [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-09.md|run-09]].

> **Review run-06,07/12 khoảng19:20:** gap chuỗi đổi đích, snapshot và explanation được ghi tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-06.md|run-06]]. Backend targeted81pass/1skip, FE37pass và API generation check v1/v2 đạt; BE/PG healthy và SystemOne true tại mốc đó. Không có browser/hosted/transfer mới.

> **Run-08 tiếp nối07/12/2026:** PostgreSQL run-07 5/5 + 14/14 đạt. Node 22.14.0: FE full 47 file, 293 pass, 2 live opt-in skip, 0 fail; lint/typecheck/api:check/format/build đạt. BE targeted cuối 43 pass + 1 hosted opt-in skip, 0 fail. Source/docs ghi capability v3, prompt/facts version và trace; `git diff --check` đạt (cảnh báo LF→CRLF LocalQaSeed). Image `digitalbanking-backend:advisory-scenarios-qa-history-v3-run08` đã deploy QA local, ID `sha256:354b18762ecc3624a960086fc79e931110b4f49e17272cb92cc84bd3e6faf2d5`, backend/SMS healthy; database/volume PostgreSQL giữ nguyên. Lỗi TLS Docker Hub ban đầu không còn chặn lần build/deploy sau. Browser/runtime/latency v3 còn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-08.md|run-08]]. Không commit/push/merge, không stage.

> **Run-04 lịch sử07/12:** QA SystemOneON, scenarios-v2/OpenAPI1.7.0 draft dùng kết quả provider;77backend pass/1hosted-opt-in-skip,34FEpass và gates đạt. Live DOM+API thêm1test đạt riêng: password/OTP/C4/đối chứng/một POST mỗi nháp; không tạo transfer. API hosted/timeout/trace/transfer/replay/audit/link qua restart đã kiểm. Browser cuối bị chặn bởi công cụ lỗi kernel assets/os error3 sau reset/retry; cold-transfer latency/SLA và owner/privacy/retention/merge chưa nghiệm thu. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md|run-04]], [[digitalbanking-docs/docs-backend/modules/fraud/tasks/BE-AI-05-integrated-systemone.md|BE-AI-05]]. Run-03 bên dưới là lịch sử trước bật provider.

> **Lịch sử07/12/2026 run-03:** đã deploy fixture lịch sử; API C3/C4 positive/negative và audit chain thật đạt. Browser post-fix kiểm C5/Không/unchanged draft/resetamount/đổirecipient→C1; C3/C4 browser positive/đối chứng đạt13:54–13:55 trước deadline sau user login lịch sử. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md|run-03]] có image/source/deadline và giới hạn. Task cha/review/merge vẫn mở. Ghi chú run-01/run-02 phía dưới là lịch sử.
>
> **Advisory QA cập nhật07/12/2026:** [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-01.md|run-01]] ghi image/source đã đối chiếu, DB mới giữ DB/volume cũ theo user duyệt, ba customer fixture và C5 HTTP/login/OTP/staff trace đạt. FE API mode dùng localhost5173 theo CORS hiện có. Browser mới đến form login, cần nhập secret thủ công do clipboard ảo; task cha giữ mở. [[digitalbanking-docs/docs-backend/modules/fraud/archive/BE-AI-04-runtime-verification-2026-12-07.md|Verification runtime]] phân biệt test mục tiêu/API với browser và các acceptance còn thiếu.

</details>

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-TRACK |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Bổ sung 13/11/2026 | FE-DOC-03 và UI/mock FE-FND-02-MOCK được người phụ trách FE duyệt ngày 14/11/2026; không mở rộng nghiệm thu sang API thật |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / FE Lead, BA, Backend, QA |

## 1. Cách cập nhật

Đây là nguồn trạng thái triển khai hiện tại theo [[digitalbanking-docs/docs-frontend/README.md#4. FE-DOC-01 — Quy tắc đồng bộ]]. Các điều chỉnh sau refactor được quản lý như công việc tiếp theo tại mục 2.1. Ngày cập nhật ban đầu 08/11/2026, baseline main@f6ae7ec.

Mỗi dòng ghi owner theo vai trò. Khi nhận việc bổ sung tên người, ngày bắt đầu, ngày dự kiến/kết thúc, PR/commit và kết quả vào cột nhật ký. Mức chứng minh mới được ghi theo từng kết quả. Ngày dự kiến hiện Chờ phân công cho toàn bộ công việc implementation.

**Cập nhật M2 26/11/2026:** Người dùng thông báo trong chat “be và se đã chốt hãy giúp tôi push lên nhánh merge”. Ghi nhận nguồn xác nhận review BE/Security này cho việc push `codex/fe-be-v1-integration`; nội dung review cụ thể chưa được cung cấp nên các dòng M2 bên dưới vẫn giữ điều kiện đối chiếu chi tiết `GAP-05`, hai test BE `409` và xác nhận riêng trước merge `main`. Xem phiếu [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]].

## 2. Công việc

| ID | Đầu ra / đặc tả | Owner | Phụ thuộc | Trạng thái hiện tại | Bằng chứng / nhật ký |
|---|---|---|---|---|---|
| FE-DOC-01 | Bộ docs và truy vết theo [[digitalbanking-docs/docs-frontend/README.md]] | FE | Người phụ trách FE chốt tài liệu | Hoàn thành | Bộ docs v1.1 được người phụ trách FE xác nhận ngày 09/11/2026, kiểm tra liên kết/ID đạt |
| FE-DOC-02 | Design chi tiết theo màn hình, shared component/layout và file chờ UI | FE | Người phụ trách FE chốt v1.2 | Hoàn thành | [[digitalbanking-docs/docs-frontend/design/README.md]], mô tả 20 màn có source và 8 file chờ UI |
| FE-DOC-03 | Lộ trình mock trước, phiếu kiểm tra mỗi lần chạy task, gate duyệt UI/tích hợp/merge | FE | Yêu cầu trong chat ngày 13/11/2026 | Hoàn thành | [[digitalbanking-docs/docs-frontend/management/04-mock-first-roadmap.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-DOC-03/2026-11-14-c1760f1/run-02.md]] |
| DOC-ROOT-README | README tổng quan repository: stack, kiến trúc, schema/API, security, stress-test và vận hành | FE + BE + QA | Yêu cầu người dùng ngày 10/12/2026; tiếp tục ngày 11/12/2026 nối từng mục, giữ nguyên phần trước và đối chiếu workflow/code/docs | Chờ review — mục 1–7 và nguồn tham chiếu đã viết; kiểm tra cuối README đạt (run-14); bổ sung CloudWatch thực tế 12/12, chưa kết luận EC2-wide CPU bão hòa | README gốc; các phiếu run-01..run-08; run-09 (kết luận inventory đã hiệu chỉnh); [[digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-10-source/run-11.md]] mục 4 API; run-10 mục 6 stress tooling; [[digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-10-source/run-12.md]] mục 5 security; [[digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-10-source/run-13.md]] mục 6 D5; mục 7 và kiểm tra cuối ghi ở [[digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-10-source/run-14.md]]; CloudWatch AWS và đối chiếu k6 tại [[digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-12-95862803/run-01.md]]
| FE-DOC-GAP-REVIEW | Đối chiếu GAP-01..12 theo common/backend `dev2`, lập bản trình chốt cuối | FE | Yêu cầu người phụ trách FE ngày 22/11/2026; owner nguồn vẫn cần trả lời | Chờ review — tài liệu đọc source | [[digitalbanking-docs/docs-frontend/management/08-common-dev2-gap-final-review.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-DOC-GAP-REVIEW/2026-11-22-835cf01/run-01.md]]; chưa có phê duyệt GAP hoặc API/browser mới |
| FE-REL-V1-PLAN | Kế hoạch ghép source và tích hợp FE với backend v1 theo từng lát | FE | Người phụ trách FE chốt v1 ngày 22/11/2026; BE dev2@740ab5f | Chờ review — kế hoạch, chưa merge | [[digitalbanking-docs/docs-frontend/management/09-v1-fe-be-merge-plan.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-PLAN/2026-11-22-41209c4/run-01.md]] |
| FE-REL-V1-M3 | FE-04-01-API history customer và FE-05-01-READ-API limits customer | FE + BE + QA | M2; UI mock M3 được người dùng duyệt trong chat 26/11/2026 | Đạt kiểm chứng kỹ thuật/API/browser — chờ review code/PR và mốc merge | FE gates 211/211, BE QA HTTP list/filter/page/empty UTC/403/404/limits, Chrome OTP → history/detail → limits → reload đạt; FET-08 và lát đọc FET-09 theo phạm vi customer. Chưa tự đóng task cha hoặc merge `main`; [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M3/2026-11-26-edd5889/run-01.md]] |
| FE-REL-V1-M4 | Staff customer/account, approval, fraud, audit read-only trên v1 | FE + BE + QA | Handoff policy M4 được người phụ trách FE chốt theo ủy quyền BE/Security được báo lại 27/11/2026 | Đang kiểm chứng — FE staff v1 đã nối; QA HTTP role/masking/data đạt; browser OPERATIONS/ADMIN login/OTP và màn đọc đạt subset, AUDITOR direct URL/cache và approval detail FE còn thiếu | Run-02 browser QA được FE cho phép ngày 28/11; OPERATIONS xem customer mask, fraud item, audit detail; ADMIN vào workspace sau sửa BE role projection. Run-03 dựng QA thành công nhưng browser tab của chat không khả dụng và Chrome native đang có user input; không có browser evidence mới. Chưa đủ FET-10/11/13, chưa commit/push/merge M4. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-03.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-02.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M4/2026-11-27-b368888/run-01.md]] |
| FE-REL-V1-M5 | Customer transfer/step-up/replay/result/recovery BE v1 | FE + BE + Security + QA | M2, GAP-02/08/09 | Tạm hoãn nghiệm thu theo chỉ đạo user 29/11 | Hai ca stress T2 INT06-03, browser OTP/double-submit/reload và review/merge còn mở. Điều kiện quay lại tại [bàn giao M5/M6](19-m5-open-items-m6-handoff.md). |
| FE-REL-V1-AI-ADVISORY | Cảnh báo trước xác nhận và truy vết Rule + SystemOne | FE + BE + BA/Risk + Security/Privacy + QA | OpenAPI1.7.0 draft/scenarios-v2, UI review và phạm vi provider | Đang kiểm chứng · SystemOne QAON/API thật đạt; browser cuối/SLA/review mở | Run-04 một request có recommendation,77backendpass/1opt-in-skip,34FEpass/gatesđạt và live DOM+API1test đạt riêng;914class+V32khớpsource, provider SUCCESS/TIMEOUT thật, boundedburst12, transfer/replay/linkqua restart/audit đạt. Cold create8608ms chưa là SLA đạt; browser cuối lỗi công cụ kernel assets sau reset/retry. Lượt tiếp theo rà source thấy money path không gọi SystemOne/advisory assessment; liên kết trace được enqueue sau settle bằng worker `AbortPolicy`, không CallerRuns. Chưa xác định nguồn 8608ms vì không có timing theo pha/current QA runtime trong session. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-05.md\|run-05]] ghi source review, chronology, OpenAPI comments được đồng bộ thủ công nhưng codegen/API check bị chặn bởi dependency symlink, cùng giới hạn runtime/browser của phiên; không thay acceptance run-04. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md\|run-04]] · [[digitalbanking-docs/docs-backend/modules/fraud/tasks/BE-AI-05-integrated-systemone.md\|BE-AI-05]]. |
| FE-REL-V1-M6 | Limit/role maker-checker, fraud review, audit export trên BE v1 | FE + BE + Security + QA | GAP-03/07/08/11/12 ứng với từng lát, duyệt UI | Đang làm · đã nối Audit Export v1 | DEC-INT-025, QA HTTP đạt. Kiểm browser và review merge còn mở. [M6 run-02](../evidence/FE-REL-V1-M6/2026-11-29-b368888/run-02.md). |

| FE-REL-V1-M6 | Limit/role maker-checker, fraud review, audit export trên BE v1 | FE + BE + Security + QA | GAP-03/07/08/11/12 ứng với từng lát, duyệt UI | Đang kiểm chứng · Audit Export và Fraud Review có browser evidence | DEC-INT-025/026. Chrome đạt JSONL/413 và ALLOW/ESCALATE/CLOSE/409 tại [run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md), CSV/BLOCK tại [M7 run-01](../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md). Maker–checker và review merge còn mở. |
| FE-REL-V1-M7 | Regression, responsive/accessibility, build, smoke, bàn giao FE–BE v1 | FE + QA + Cloud | FE-REL-01/02/03, scope và Must AC theo kế hoạch 09 | Đang kiểm chứng · QA local đạt subset | Full FE 261/261, staff 16/16 sau sửa responsive. HTTP smoke và Chrome trên build production đạt các ca ghi trong [M7 run-01](../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md). Chờ độ phủ còn thiếu, Cloud/HTTPS và review revision. |
| FE-REL-V1-AUDIT-14 | Đồng bộ frontend Banking Essential với BE audit OpenAPI 1.4.0 | FE + BE + QA | GAP-03/04/05/07/08 theo phạm vi tương thích | Đã kiểm chứng các luồng trong local QA, chờ review phạm vi release | Source `f1f02780`. Chrome đạt sáu nhóm luồng với BE thật. Hồi quy có 383 ca đạt qua hai lượt, gồm lượt chạy lại ca timeout trên host. [Bàn giao](26-audit-be-v14-compatibility.md), [run-03](../evidence/FE-REL-V1-M7/2026-12-06-a463b71/run-03.md). |
| FE-REL-V1-TRACKING | Nhật ký tích hợp v1 và sổ vấn đề theo task | FE | User yêu cầu push trước và ghi chi tiết 23/11/2026 | Chờ review — tài liệu; nhánh đã push `371ea10` | [[digitalbanking-docs/docs-frontend/management/10-fe-be-integration-log.md]], [[digitalbanking-docs/docs-frontend/management/11-fe-be-integration-issues.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-TRACKING/2026-11-23-371ea10/run-01.md]] |
| FE-REL-V1-SOURCE | Ghép source frontend/dev2 trên nhánh tích hợp cách ly | FE | User chốt bốn conflict, v1 FE–BE | Đang kiểm chứng — API types v1 cần đồng bộ | [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-SOURCE/2026-11-22-5a1f310/run-01.md]]; merge source không nghiệm thu API thật |
| FE-FND-02-V1 | Đồng bộ generated types và fixture v1.1.0 theo dev2 | FE | User chọn v1; GAP-05/07/08 cho session/quyền/mutation | Đang kiểm chứng — schema/mock và auth v1 source; API/browser QA còn mở | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-V1/2026-11-23-282de76/run-01.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-01-01-V1-API/2026-11-23-c5469eb/run-01.md]] |
| FE-FND-02-V1-READ | Adapter đọc profile/account v1 độc lập | FE | YAML v1.1.0; GAP-05 chặn session/API thật | Chờ review — unit/fixture; chưa nối UI/BE | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-V1-READ/2026-11-23-9832fa7/run-01.md]] |
| FE-FND-02-V1-TRANSPORT | Đối chiếu transport với Problem/header v1 | FE | YAML v1.1.0; GAP-05/08 cho runtime/mutation | Chờ review — unit; chưa API thật | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-V1-TRANSPORT/2026-11-23-44c0a77/run-01.md]] |
| FE-01-01-V1-API | Nối login/OTP/session/logout FE vào `/api/v1` với cookie browser và CSRF | FE + BE | FE chốt `DB_SESSION; Path=/`, `LOGIN_NEW_DEVICE` ngày 23/11; BE/Security review còn mở | Đạt kiểm chứng kỹ thuật & đã chốt UI M2 — chờ review BE/Security & mốc merge | Sửa projection `INT-10` ở BE, Playwright browser E2E (`qa-sender`, `qa-receiver`, `qa-maker`: login 202/OTP 200/session reload 200 CSRF rotate/logout 204/401) và 6 gates FE đạt 25/11/2026; user chốt UI M2 ngày 25/11/2026. Chưa đóng `FE-01-01`/`GAP-05` do chờ review BE/Security; [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]]. |
| FE-01-01-V1-QA | Kiểm auth v1 trên BE QA local và browser | FE + BE + QA | FE `ce0d36e`, BE `740ab5f` + `INT-10`; Docker QA local, cookie DB_SESSION | Đạt — HTTP QA & Playwright browser E2E đạt 25/11/2026 | `qa-api-smoke.py`, `verify_privileges.py`, và Playwright browser E2E `http://localhost:5173` đạt đầy đủ OTP/cookie/CSRF rotate/reload/logout/cô lập cache đa user & staff; xem [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]]. |
| FE-02-01-V1-API | Nối dashboard/hồ sơ/tài khoản customer self vào ba GET `/api/v1` | FE + BE | M2, auth v1, INT-10 privileges | Đạt kiểm chứng kỹ thuật & đã chốt UI M2 — chờ review BE/Security & mốc merge | Sau sửa BE `INT-10`, Playwright browser E2E (`http://localhost:5173`) đạt OTP → dashboard (`Tổng quan`) → detail (`owner.customerId`) → profile → reload → logout & cô lập `qa-receiver`/`qa-maker`; 6 gates FE (206/206) và QA HTTP đạt. User chốt UI M2 ngày 25/11/2026. Chờ review BE/Security cho `DEC-INT-021`/`GAP-05` và xác nhận mốc merge `main`; [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]]. |
| FE-FND-02-MOCK | Task con FE-FND-02: MSW/fixture bám OpenAPI, bật mock để review UI và hướng dẫn preview | FE | FE-FND-01, GAP-06/ADR-001, Q-01/02/03 trong lộ trình bổ sung | UI/mock được duyệt | Đã chốt Q-01/02/03; mock và fixture adapter chỉ xem cho 20 màn source cũ đã chạy, thao tác thiếu contract bị khóa. 19 tests/typecheck/API check/format/build đạt; browser smoke đã có; người dùng duyệt UI/mock ngày 14/11/2026, task tích hợp còn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-14-c1760f1/run-02.md]] |
| FE-FND-01 | Đưa source, assets, cấu hình và tests vào digitalbanking-frontend, pin toolchain/lockfile | FE | GAP-01, GAP-06 | Đang làm | Lint/CI config và clean install đã có kết quả local đạt, task con được FE duyệt ngày 14/11; xem [[digitalbanking-docs/docs-frontend/evidence/FE-FND-01/2026-11-14-cfde9ad/run-02.md]]. Phạm vi tích hợp legacy và xác nhận kiến trúc còn mở |
| FE-FND-01-TOOLING | Task con FE-FND-01: lint, scripts kiểm tra, CI và cài sạch theo lockfile | FE | Stack/ADR-001 đã chốt phía FE | Đã duyệt — tooling local | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-01/2026-11-14-cfde9ad/run-02.md]]; GitHub Actions CD run `47734648272` trên `audit-E2E`: backend ECR build/push đạt, EC2 SSH deploy bị skip. Manual SSM update trên EC2 ngày 08/12/2026 và `/actuator/health` 200 được ghi tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-03/2026-12-08-b6f220f/run-01.md]]; browser smoke và advisory route verification còn mở. |
| FE-FND-02 | Shared API/DTO/Money/session/query keys | FE + BE | FE-FND-01, GAP-05, GAP-08 | Đang làm | Money/ID và contract/mock v2 đã được FE duyệt ngày 14/11/2026; session/quyền/step-up/integration còn mở. [[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md]] |
| FE-FND-02-DATA | Task con FE-FND-02: Money/ID utilities theo schema hiện hành, unit boundary/precision | FE | API-DATA-01 và schema ID/Money đã rõ; độc lập GAP session/step-up | Đã duyệt — unit/schema | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DATA/2026-11-14-cfde9ad/run-02.md]] |
| FE-FND-02-AUTH-CONTRACT | Task con FE-FND-02: đồng bộ session contract theo Security trước implementation phụ thuộc | FE + BE + Security | GAP-05, versioning 07 mục 1.4/2.1 | FE/mock được duyệt | Đã chọn v2 riêng; contract/types/mock v2 và 72 tests/full gate đạt. Giữ nguyên v1; client/UI migration và runtime còn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-AUTH-CONTRACT/2026-11-14-cfde9ad/run-02.md]] |
| FE-FND-02-DEV-REVIEW | Task con FE-FND-02: đọc dev và đối chiếu readiness/common với FE | FE | Snapshot origin/dev, GAP-05/07 | Đã duyệt — đọc source | Đọc source dev@24606b5 ngày 14/11/2026: common đã có, v1 không đổi; chưa có identity/business API/v2. Không đóng GAP hoặc nghiệm thu runtime. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DEV-REVIEW/2026-11-14-cfde9ad/run-02.md]] |
| FE-FND-02-CONTRACT-AUDIT | Rà quyết định replay/TTL/ownership, chuẩn bị phiếu FE–BE và lộ trình có gate | FE | Nguồn main/dev/dev2/rework; GAP-05/07/08/09 | Chờ review — tài liệu | [[digitalbanking-docs/docs-frontend/management/05-fe-be-contract-handoff.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CONTRACT-AUDIT/2026-11-17-6bceb5d/run-01.md]]. Đã có DEC-TRF-004/005/012; bản giao FE, staff scope và readiness còn mở |
| FE-FND-02-CLIENT-SESSION | Shared JSON client và memory session với mock v2; phần nền tảng của FE-FND-02 | FE | ADR-002/07a/v2 FE/mock đã duyệt; API-CLIENT-01/FE-AUTH-01 | Chờ review — unit/mock | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CLIENT-SESSION/2026-11-17-6bceb5d/run-01.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CLIENT-SESSION/2026-11-17-6bceb5d/result.md]]. 119 tests/6 gate đạt; 47 tests mới. Chưa wiring UI, verify challenge hoặc API/browser; GAP/integration mở |
| FE-FND-03 | App shell, route policy, UI tokens/form/accessibility và đồng bộ design theo màn | FE | FE-FND-01, ADR-001 | Đang làm — UI/UX implementation, chưa nghiệm thu nền tảng | [[digitalbanking-docs/docs-frontend/standards/01-architecture.md]], [[digitalbanking-docs/docs-frontend/standards/02-ui-and-design-system.md]] |
| FE-FND-03-UIUX | Triển khai UXR-01..08: form/nav/focus/tokens/home/state/mobile, đo và tách tải | FE | User cho triển khai trong chat 04/12/2026; giữ contract/ADR-001 | Đã triển khai, checks đạt — chờ review UI và nghiệm thu browser/integration còn mở | [Phạm vi và truy vết](23-uiux-improvements.md), [phiếu chạy](../evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md); không đóng task cha/GAP/merge |
| FE-FND-03-VISUAL-CONCEPT | Đề xuất visual banking, minh họa desktop/mobile và chuẩn bị file Figma mới | FE / người dùng review | User yêu cầu đề xuất/hình qua Figma, chọn tạo file mới04/12/2026 | Có12 khung SVG/PNG chờ review; run-02 thêm box người nhận desktop/mobile theo yêu cầu, chỉ thiết kế; Figma chờ cài/kết nối | [Đề xuất](24-banking-visual-concept.md), [run-01](../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-04-c1092cc/run-01.md), [run-02](../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-04-c1092cc/run-02.md); chưa thay app hoặc duyệt baseline |
| FE-FND-03-VISUAL-CONCEPT-COPY | Tinh gọn home/review/OTP/passcode theo4 yêu cầu chat05/12 | FE / người dùng review | Tiếp tục chỉ sửa thiết kế, không code | Đã chỉnh5 frame minh họa, chờ review | [Evidence05/12](../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-05-c1092cc/run-01.md); không đóng task cha/GAP |
| FE-FND-03-UI-REFRESH | Áp Banking Essential đã chỉnh vào workspace sau login, giữ login để chốt sau | FE / người dùng review | Chỉ đạo triển khai trong chat05/12; giữ contract/policy hiện hành | Đã triển khai,383/383test +lint/typecheck/API/format/build đạt; browser bị chặn, chờ review UI | [Phạm vi/source](25-banking-ui-refresh.md), [phiếu](../evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md); chưa đóng FE-TEST-03/task cha/GAP/merge |
| FE-01-01 | Password login, MFA, session/bootstrap/logout | FE + BE | FE-FND-02, GAP-05, GAP-07 | Đang kiểm chứng — kỹ thuật & UI M2 đã chốt, chờ BE/Security review | UI/mock v2 đã nối; FE auth v1 + projection `INT-10` đã đạt unit/QA HTTP/Playwright browser E2E và user chốt UI M2 ngày 25/11/2026. Review BE/Security cho `GAP-05`/`DEC-INT-021` (và 2 test `409` unrelated ở `DeviceMfaLoginHttpIntegrationTest`) còn mở trước merge `main`. [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]] |
| FE-01-01-MOCK | Login/OTP/bootstrap/logout và màn phiên chung | FE | Quyết định FE 17/11, v2 FE/mock | Đang làm — còn kiểm chứng luồng/review UI | Run03:6 gates/151 tests đạt, layout và browser subset mới đã có. Fresh worker install, full OTP/đa tab và acceptance còn mở. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/run-03.md]] |
| FE-01-01-LOGIN-UI | Bố cục login theo ảnh người dùng, BrandDB/Digital Banking, không CAPTCHA/hotline | FE | Yêu cầu sửa UI trong chat18/11; không đổi contract | Chờ review bố cục UI | 6 gates/151 tests đạt; browser1440/768/360 và login/reload/logout mock có kết quả. Không thay nghiệm thu parent. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/layout-result.md]] |
| FE-01-01-OTP-UI | Thiết kế vùng OTP bên phải theo ảnh, countdown và hiển thị mã theo ô | FE | Chat 29/11/2026, sử dụng challenge hiện có FE-01-01 | Chờ review giao diện | [AUTH-CHALLENGE](../design/screens/AUTH-CHALLENGE.md), [OTP UI run-01](../evidence/FE-01-01-OTP-UI/2026-11-29-c1092cc/run-01.md). |
| FE-01-01-SCENARIOS | Kịch bản auth v2 FE/mock đã trình bày | FE | Contract v2 FE/mock và chốt người phụ trách FE | Đã chốt kịch bản | User chốt các kịch bản hiện tại ngày18/11; không suy ra duyệt bố cục/toàn bộ mock hay tích hợp. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/run-04.md]] |
| FE-01-02 | Trusted-device passcode/FIDO và fallback | FE + BE | FE-01-01, GAP-04 | Đang triển khai/kiểm chứng passcode; FIDO còn mở | 30/11 chốt PC-D01/02/03, additive v1.3.0; staff chỉ API/shared step-up, UI phê duyệt vẫn chỉ đọc. Không đóng cha từ subset passcode. [Phiếu chạy](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md) |
| FE-01-02-PASSCODE | Đăng ký/đặt lại/thu hồi thiết bị, login nhanh và PASSCODE step-up/fallback | FE + BE | PC-D01/02/03, DEC-ID-PASSCODE-20261130 | Source/API QA đạt; chờ browser credential lifecycle và regression toàn repo | FE275 tests, BE745 acceptance và72 source cuối đạt; migration V27–28. Full check còn49 failures/8 suites từ snapshot chưa xử lý/retest. [Kết quả chi tiết](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/result.md); chưa nghiệm thu/merge |
| FE-02-01 | Profile, account list/detail, ownership | FE | FE-01-01, FE-FND-03, INT-10 | Đang kiểm chứng — kỹ thuật & UI M2 đã chốt, chờ BE/Security review | Preview v2 riêng giữ nguyên; sau sửa BE `INT-10`, source v1, 6 gates FE, HTTP QA và Playwright browser E2E đều đạt 25/11/2026 và user chốt UI M2. Chờ review BE/Security cho `DEC-INT-021`/`GAP-05` trước mốc merge `main`. [[digitalbanking-docs/docs-frontend/evidence/FE-BE-INT-10/2026-11-24-ce0d36e/run-01.md]] |
| FE-02-01-MOCK | Preview riêng customer self: hồ sơ/list/detail theo v2 FE/mock | FE | Chốt FE18/11; mock v2 đã duyệt | Chờ review UI/mock | Browser subset, tests và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-02.md]]; không coi là duyệt task cha/API thật. |
| FE-02-01-HOME-UI | Che/hiện số dư và thẻ giao dịch đi/nhận gần đây | FE | Chat 29/11/2026 đã chốt account/direction/status theo contract v1 | Chờ review giao diện · QA/Chrome đạt phạm vi đã chạy | 10/10 test, Chrome 1440/768/360. CREDIT có dữ liệu và nhiều account có component evidence. [Run-01](../evidence/FE-02-01-HOME-UI/2026-11-29-c1092cc/run-01.md). |
| FE-03-01 | Form/review/create transfer và 428 step-up | FE + BE | FE-02-01, FE-FND-02, GAP-02, GAP-08 | Đang làm — form/review/POST/OTP v1 và API QA đạt; browser/review còn mở | DEC-INT-024, management/18 và evidence M5 run-04; chưa duyệt thiết kế UI cuối |
| FE-03-01-MOCK | Preview customer form/review theo TransferCreateRequest, không gửi lệnh | FE | YAML v2 FE/mock và fixture account; GAP-02/08/09 khóa create/step-up | Chờ review UI/mock — browser default/review/empty đã xem | [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-MOCK/2026-11-22-07ccdaf/result.md]]; không có handler POST /transfers |
| FE-03-01-TRANSFER-UI | Form chuyển nội bộ, tự tra tên, nhập số tiền nguyên và bỏ chú thích kỹ thuật | FE | Yêu cầu chat 30/11/2026; resolver/Money v1 hiện có, GAP-02/08/09 | Chờ review UI — component/API QA/browser đạt phạm vi form và review | [Run-01 và ảnh](../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-01.md), [run-02 nhập số tiền nguyên](../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-02.md); không thay nghiệm thu M5 hoặc gửi tiền từ browser lượt này. |
| FE-03-02 | Same-key retry, pending/timeout/reload và receipt | FE + QA | FE-03-01, GAP-09 | Đang làm — đã nối mutation/retry/result vào guard, chưa nghiệm thu | 3 manual retry/15 phút monotonic; không key mới unknown; API/component đạt, browser và BE stress còn mở. DEC-INT-024, management/18, M5 run-04. |
| FE-03-01-TRANSACTION-PIN | PIN giao dịch 6 số trước chuyển tiền v1 | FE / Identity / Transfer | DEC-TX-PIN-20261214, V41, API-AUTH-09–11 | API/Chrome QA bản đầu đạt · bản sửa chờ browser, review và xác minh Cloud | Kiểm proof trước T0. Giao dịch lớn tiếp tục OTP. [Run-01](../evidence/FE-03-01-TRANSACTION-PIN/2026-12-14-16884b60/run-01.md). [Run-02](../evidence/FE-03-01-TRANSACTION-PIN/2026-12-14-1c4d9530/run-02.md) sửa bộ đếm sau hết khóa và chờ Retry-After. [PIN 6 ô](../evidence/FE-03-01-TRANSACTION-PIN/2026-12-14-2e7354a3/run-02.md) đã kiểm tra Chrome với MSW, chờ duyệt UI. |
| FE-03-02-RECEIPT | P1 — Biên nhận chuyển tiền v1 | FE | FE-03-02; AC-014/023, contract createTransfer/getTransfer | FE checks đạt — còn browser/API thật và review UI | Bổ sung thời điểm tạo, tài khoản che, Money/status; FAILED đọc GET nếu thiếu receipt. [Run-01](../evidence/FE-03-02-RECEIPT/2026-12-03-c1092cc/run-01.md). |
| FE-03-02-RECOVERY-UI | Bỏ màn kiểm tra kết quả chuyển tiền khỏi customer | FE | Yêu cầu chat 29/11/2026 và luồng GAP-09 đã chốt | Đã bỏ menu · chờ chốt vị trí đối chiếu | Cần chọn gộp vào lịch sử hoặc chỉ ẩn sidebar. [Run-01](../evidence/FE-03-02-RECOVERY-UI/2026-11-29-c1092cc/run-01.md). |
| FE-04-01 | History filter/page/detail theo reference | FE | FE-02-01, FE-FND-02 | Chưa bắt đầu | [[digitalbanking-docs/docs-frontend/features/FE-04-transaction-history.md]] |
| FE-04-01-MOCK | CUSTOMER history list/filter/page/detail v2 mock | FE | Contract v2 FE/mock, customer session preview; sort whitelist BE mở | Demo mock sẵn xem — UI chưa chốt | [[digitalbanking-docs/docs-frontend/evidence/FE-04-01-MOCK/2026-11-18-b9ba604/run-01.md]] |
| FE-05-01 | Hạn mức customer và form limit maker | FE + BE | FE-FND-02, FE-01-01, GAP-07 | Đang làm — mock xem hạn mức chờ review, maker/integration còn mở | [[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]] |
| FE-05-01-MOCK | CUSTOMER xem hạn mức qua getLimits v2 mock | FE | Contract v2 FE/mock; maker/checker GAP-07/08 ngoài phạm vi | Chờ review UI/mock — browser default đã xem | [[digitalbanking-docs/docs-frontend/evidence/FE-05-01-MOCK/2026-11-19-65bd72f/run-02.md]]; API thật chưa nghiệm thu |
| FE-05-02 | Approval list/detail và approve/reject dùng chung | FE + BE | FE-05-01, GAP-08 | Đang làm — mock read-only chờ review, mutation/integration còn mở | FE-08 tái dùng cơ chế này |
| FE-05-02-MAKER-CHECKER | P2 — Maker–checker v1 (FE-05/08, M6) | FE + BE + Security + BA | Người điều hành cho tích hợp thật, UI chốt tổng thể sau 03/12 | Đang kiểm chứng tích hợp — HTTP QA thật và75/75 focused tests đạt | `/staff/maker-checker` dùng phiên/CSRF thật; role4 operation, limit apply/reject, self-deny và replay đạt HTTP QA. [Run-03](../evidence/FE-05-02-MAKER-CHECKER/2026-12-03-c1092cc/run-03.md). Browser critical flow/UI/owner review/merge còn mở; không đóng task cha. |
| FE-05-02-MOCK | Approval list/detail read-only v2 mock | FE | User chốt preview staff độc lập/metadata-only 19/11; GAP-07 staff scope và GAP-08 mutation vẫn mở | Chờ review UI/mock — browser list/detail đã xem | [[digitalbanking-docs/docs-frontend/evidence/FE-05-02-MOCK/2026-11-19-65bd72f/run-01.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-05-02-MOCK/2026-11-19-65bd72f/result.md]]; API thật chưa nghiệm thu |
| FE-04-01-STAFF-LOOKUP | P1 — Staff tra cứu giao dịch/account v1 | FE | FE-04-01/FE-06-01; common 07 §3.4–3.6/8.2.3/8.4 | 17/17 MSW + 16/16 workspace đạt; full regression từng lỗi timing — review UI/API/browser còn mở | Filter/reference transaction, account detail và links; GAP-03 phone search giữ mở. [Run-01](../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md). |
| FE-06-01 | Staff đọc customer/account và liên kết history | FE + BE | FE-FND-02, GAP-03 | Đang làm — preview đọc ID; tìm số điện thoại/integration còn mở | Người phụ trách FE chốt tìm bằng số điện thoại, mock đọc ID trước ngày 20/11/2026. [[digitalbanking-docs/docs-frontend/evidence/FE-06-01-MOCK/2026-11-20-797d9bc/run-01.md]] |
| FE-06-01-MOCK | Preview staff đọc hồ sơ/tài khoản theo customerId fixture; ô tìm số điện thoại chờ contract | FE | GET getAdminCustomer/getAdminCustomerAccounts v2 Draft FE/mock; GAP-03/07 | Chờ review UI/mock — browser default/404 đã xem | [[digitalbanking-docs/docs-frontend/evidence/FE-06-01-MOCK/2026-11-20-797d9bc/run-01.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-06-01-MOCK/2026-11-20-797d9bc/result.md]], [[digitalbanking-docs/docs-frontend/management/06-gap03-phone-search-handoff.md]] |
| FE-06-02 | Fraud list, review và trạng thái cuối | FE + BE | FE-06-01, GAP-07/11 | Đang kiểm chứng · bốn quyết định và đối chiếu 409 có browser evidence | DEC-INT-026, [FE-06](../features/FE-06-operations-and-fraud.md), [run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md), [M7 BLOCK](../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md). |
| FE-06-02-MOCK | Preview staff fraud flag list/detail từ GET; quyết định review khóa | FE | User chốt demo chỉ đọc ngày 20/11; GAP-07/11 vẫn mở | Chờ review UI/mock — browser list/detail đã xem | [[digitalbanking-docs/docs-frontend/evidence/FE-06-02-MOCK/2026-11-20-ec8d548/run-01.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-06-02-MOCK/2026-11-20-ec8d548/result.md]] |
| FE-07-01 | Audit search/detail/export và quyền | FE + QA | FE-FND-02, GAP-12 | Đang kiểm chứng · CSV, JSONL và 413 có browser evidence | DEC-INT-025, FET-11/13. [FE-07](../features/FE-07-audit.md), [run-04](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-04.md). |
| FE-07-01-AUDIT-SEARCH | P1 — Audit search v1 | FE | FE-07-01; common 07 §8.6; searchAudit/getAuditRecord/exportAudit | Chờ review UI/mock — 17/17 đạt; full 346/347 (M5 kiểm riêng 6/6); API/browser còn mở | Bộ lọc đầy đủ, UTC/page/size, metadata/hash allowlist, export snapshot. [Run-01](../evidence/FE-07-01-AUDIT-SEARCH/2026-12-03-c1092cc/run-01.md). |
| FE-07-01-MOCK | Preview staff audit list/filter/page/detail v2 chỉ đọc | FE | Contract v2 Draft FE/mock; GAP-07/12 cho quyền và export | Chờ review UI/mock — browser list/detail và regression đạt; chưa duyệt UI | [[digitalbanking-docs/docs-frontend/evidence/FE-07-01-MOCK/2026-11-22-07ccdaf/result.md]]; export bị khóa, API thật chưa nghiệm thu |
| FE-08-01 | Role/privilege maker và approval ROLE_CHANGE | FE + BE | FE-05-02, GAP-03, GAP-07/08 | Đang làm — preview form/GET chờ review, mutation/integration còn mở | [[digitalbanking-docs/docs-frontend/features/FE-08-administration.md]] |
| FE-08-01-MOCK | Preview độc lập form/review 4 operation và danh sách ROLE_CHANGE chỉ đọc | FE | YAML v2 FE/mock; GAP-03/07/08 khóa chọn target thật và POST | Chờ review UI/mock — browser form/review/link đã xem; selector kịch bản đạt UI/MSW test, chưa xem lại browser | [[digitalbanking-docs/docs-frontend/evidence/FE-08-01-MOCK/2026-11-21-cd07f27/result.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-08-01-MOCK/2026-11-21-cd07f27/run-02.md]]; chỉ GET approval từ fixture, không có POST handler |
| FE-REL-01 | Test gate, E2E theo AC, defect và UAT | FE + QA | Feature trong scope, backend đích | Đang kiểm chứng | Regression cục bộ và QA subset đạt. Ma trận FET và phần còn mở ở [M7 run-01](../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md). |
| FE-REL-02 | Responsive/accessibility, bundle audit, runbook/build contract | FE + QA | FE-REL-01, GAP-06 | Đang kiểm chứng | Đã sửa tràn ngang staff. Chrome 360/768/1440 và login keyboard subset đạt. Accessibility đầy đủ và review hiệu năng còn mở. [M7 run-01](../evidence/FE-REL-V1-M7/2026-11-29-c1092cc/run-01.md). |
| FE-REL-03 | Cloud smoke và demo/handover | FE + Cloud | M4, FE-REL-02 | Đang kiểm chứng — ngoại lệ deploy/health smoke trên EC2 đã chạy; image chứa advisory controller path và unauthenticated 401 JSON, authenticated handler check/readiness còn mở; không hoàn thành | [[digitalbanking-docs/docs-frontend/guides/02-demo-and-handover.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-REL-03/2026-12-08-b6f220f/run-01.md]] |

Run FE-REL-03 ngày 08/12/2026 là smoke vận hành ngoại lệ trên backend đích, không đóng release gate hoặc các task/GAP phụ thuộc; các dòng implementation khác chỉ được cập nhật khi có evidence tương ứng. Khi chia nhỏ task giữ ID cha và gắn đầu ra/AC riêng. Kết quả thực hiện được cập nhật vào cột Bằng chứng / nhật ký cùng commit và môi trường.

### 2.1. Công việc tiếp theo sau refactor

Thực hiện theo thứ tự ưu tiên dưới đây và phụ thuộc trong bảng công việc. Cột Trạng thái hiện tại ở mục 2 là nguồn tiến độ. Bảng này làm rõ nội dung phải sửa và kết quả cần kiểm chứng của từng task.

| Ưu tiên | Task / quyết định | Công việc phải làm | Đầu ra và tiêu chí hoàn thành |
|---|---|---|---|
| 1 | FE-FND-01, GAP-01, GAP-06 | Đưa source/assets/tests/config vào digitalbanking-frontend, sửa đường dẫn và scripts, pin package/runtime | Cài đặt sạch bằng lockfile, dev/build/typecheck chạy trong thư mục mới, danh sách chức năng giữ/hoãn được chốt |
| 2 | FE-FND-02, GAP-05 | Chuyển Bearer/refresh sang cookie session/getSession, tập trung CSRF và xử lý hết phiên | Login, reload, POST có CSRF, logout/đa tab và lỗi OTP 401 được kiểm chứng theo FET-01/13 |
| 2 | FE-FND-02, FE-08-01, GAP-07 | Chuẩn hóa OPERATOR thành OPERATIONS và CHECKER privilege, thống nhất menu/route/action policy | Một permission matrix, kiểm tra direct URL, action và ownership, FET-12/13 |
| 2 | FE-FND-02 | Sinh lại DTO từ OpenAPI hiện hành, cập nhật field/enum/ID/Money và error catalog | api:check/typecheck đạt, test Money decimal/ID lớn và Problem Details đạt |
| 3 | FE-FND-03, GAP-06 | Chốt UI library/tokens/form primitives và đồng bộ component dùng chung | ADR-001 được quyết định, form/loading/error/keyboard/responsive theo FE-UI, FET-14 |
| 3 | FE-01-01/02, FE-02-01, GAP-04 | Hoàn thiện session/MFA, trusted-device flow và profile/account với API đích | FET-01–03 đạt trên backend đích, FIDO/enrollment có quyết định và mức chứng minh rõ |
| 4 | FE-03-01, GAP-02, GAP-08 | Thay OTP sau create bằng 428 step-up trước create, giữ cùng intent/key/body, chốt xác nhận người nhận | Verify rồi retry cùng key/body, transfer status PENDING/COMPLETED/FAILED, FET-04/05 |
| 4 | FE-03-02, GAP-09 | Theo dõi bằng reference, xử lý pending/timeout/reload/replay, làm rõ unknown outcome | Một ý định gửi tiền có key ổn định, tra soát được kết quả, FET-06/07 và bằng chứng BE |
| 4 | FE-04-01 | Chuyển list sang /transactions, page 0-based, detail/route theo reference và filter UTC | FET-08 đạt cho filter/page/back/reload, ownership và masked data |
| 5 | FE-05-01/02, FE-08-01, GAP-03, GAP-08 | Bổ sung limit, approval và role/privilege maker/checker với shared flow | FET-09/12 đạt, maker khác checker, trạng thái APPLIED theo server |
| 5 | FE-06-01/02, FE-07-01, GAP-03, GAP-11, GAP-12 | Đồng bộ staff lookup, fraud review, audit detail/export với endpoint mới | FET-10/11 đạt, quyền đọc/ghi/export và tác động review được chốt |
| 6 | FE-REL-01/02/03 | Cập nhật test/mock, chạy integration/E2E, đo bundle, kiểm tra accessibility và build/deploy contract | Report FET-01–15 theo phạm vi được duyệt, evidence cùng commit và handover theo M4–M6 |

### 2.2. Tham chiếu khi nhận việc

Yêu cầu ngày 13/11/2026: dùng [[digitalbanking-docs/docs-frontend/management/04-mock-first-roadmap.md]] để chia nhỏ mock/UI và tích hợp từng phần. Mỗi lần chạy dùng [[digitalbanking-docs/docs-frontend/guides/03-task-execution-lifecycle.md]] và tạo phiếu evidence. Gặp điều chưa rõ phải hỏi người dùng, chờ chốt trước phần phụ thuộc. Mốc UI/mock được duyệt không đóng task tích hợp API thật.

FE-FND-01 lấy source từ nhánh frontend tại commit 9e09a71fd2c79c0486c4ee958e02fa2ef884314e để chuyển vào cấu trúc đích. Đường dẫn triển khai là digitalbanking-frontend, contract sinh types là digitalbanking-docs/openapi/digital-banking-v1.yaml.

[Source tham chiếu cho FE-FND-01](https://github.com/TNoLisme/cloude/tree/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend).

Khi bắt đầu task, ghi source/PR đích và phần đã chuyển vào dòng công việc. Kết quả kiểm thử gắn commit FE/BE hiện hành, phiên bản contract và môi trường theo [[digitalbanking-docs/docs-frontend/evidence/README.md]].

## 3. Vấn đề cần quyết định

Tất cả GAP dưới đây đang Mở. Owner ghi quyết định, ngày, link nguồn đã sửa và công việc được mở lại ngay tại dòng tương ứng khi đóng.

| ID | Vấn đề / tác động | Owner quyết định | Điều kiện đóng |
|---|---|---|---|
| GAP-01 | FE yêu cầu giữ các luồng legacy ngày 14/11; common `dev2` có passcode/lockout nhưng không có register/password recovery/staff create customer/manual lock-unlock API; **top-up ngoài phạm vi MVP**, seed chỉ là dữ liệu demo. Ngày 22/11 FE yêu cầu ưu tiên common và `dev2` trước khi chốt cuối. | Người phụ trách FE + BA; BE/Security cho contract của mục được duyệt | Chốt **từng luồng** là bổ sung MVP, seed/demo hay ngoài phạm vi; phân biệt PIN với passcode, auth lockout với đổi account status. Nếu bổ sung, sửa BRD/SRS trước 07/YAML và BE/FE. Giữ thao tác thiếu contract khóa. [[digitalbanking-docs/docs-frontend/management/08-common-dev2-gap-final-review.md]] |
| GAP-02 | Người phụ trách FE chốt bổ sung recipient resolve ngày 28/11/2026, sau đó chọn tên đầy đủ theo ngoại lệ Security và quota PostgreSQL chia sẻ 10/user/phút, 30/IP/phút. OpenAPI 1.2.0 giữ /api/v1; BE/FE đang kiểm chứng lát xác minh, gửi tiền vẫn chờ GAP-08/09. | Người phụ trách FE chốt qua chat; BE/Security review theo handoff | Đã chốt phương án, chưa nghiệm thu browser/manual; code/docs và API checks theo [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-02.md]], handoff BE/Security management/15,16. Không suy ra BE/Security trực tiếp ký duyệt. |
| GAP-03 | FE chọn phone search; common `OI-API-08/18` và YAML chưa có search customer/user. BE-INT-03 đã xác minh exact-ID read single-bank. | BA + BE + Security | Chốt phone search và nguồn targetUserId theo quyền/scope/PII, method/version/schema/lỗi; không chặn exact-ID read. [[digitalbanking-docs/docs-frontend/management/06-gap03-phone-search-handoff.md]] |
| GAP-04 | 30/11 người điều hành chốt proof cookie30 ngày, ưu tiên PASSCODE và additive v1; đang triển khai kiểm chứng FE-01-02-PASSCODE. FIDO enrollment/provider vẫn chưa đủ. | BE Identity + Security | Theo [kế hoạch passcode](21-passcode-implementation-plan.md), handoff BE/Security và evidence; chưa đóng toàn bộ GAP hoặc coi FIDO đầy đủ. Staff v1 giữ chỉ đọc theo chốt chat. |
| GAP-05 | Ngày 22/11/2026 người phụ trách FE chốt **v1 backend dev2** làm đích tích hợp/merge. BE bàn giao runtime/OpenAPI v1.1.0 `DB_SESSION`/`LOGIN_NEW_DEVICE`; v2 `SESSION_TOKEN`/`LOGIN_MFA` là lịch sử FE/mock Draft. Security common còn khác v1 ở cookie/challenge. | BE merge owner + Security + DB; FE kiểm browser | Xác nhận cookie name/path/cờ, challenge, CSRF và cách xử lý mâu thuẫn Security common cho v1; kiểm login/reload/logout bằng runtime v1, cập nhật nguồn liên quan. Không coi chọn version là đóng GAP. [[digitalbanking-docs/docs-frontend/management/09-v1-fe-be-merge-plan.md]] |
| GAP-06 | Common `dev2` bắt buộc Vite 7/pnpm 10/RHF+Zod; Tailwind/shadcn là Should. FE đã chọn Ant Design. | FE + kiến trúc | Duyệt ADR-001/UI kit, Node/lockfile/CI; đồng bộ common nếu cần, không đổi stack ngầm. |
| GAP-07 | Ngày 27/11/2026, người phụ trách FE báo BE và Security ủy quyền FE tự chốt handoff; FE chốt M4 read-only, role phiên chỉ mở khu vực staff, BE gate từng request, FE xử lý 403/xóa dữ liệu khỏi cache, không thêm capability vào UserSummary. Security §5.1 đã đồng bộ với common 07 cho Auditor/Fraud; BE code đã có GET/matcher và QA role HTTP cơ bản đạt. SRS §4.2/§8 của BA còn ghi Auditor đọc customer profile; response có dữ liệu và browser chưa kiểm. | FE chốt handoff; BA đồng bộ SRS; FE + BE/QA kiểm runtime sâu | Baseline policy M4 đã chốt. GAP tổng chỉ đóng sau khi kiểm chứng permission/runtime, BA đồng bộ SRS và FET đạt. Chi tiết: [[digitalbanking-docs/docs-frontend/management/12-m4-be-handoff.md]], [[digitalbanking-docs/docs-frontend/management/13-m4-security-handoff.md]]. |
| GAP-08 | Common/dev2 replay/TTL/binding giữ nguyên; DEC-INT-024 chốt FE retry và nối M5. Runtime202 không phát, chỉ parser phòng vệ. | BE + Security + FE; chỉ đạo FE qua chat, không giả owner ký | Transfer handoff/code/API vectors đã thực hiện; còn regression/browser/review theo run-04. Admin step-up/retry thuộc mốc staff riêng, không đóng bởi M5. Management/18 và handoff BE/Security riêng. |
| GAP-09 | User ủy quyền FE theo BE 28/11: GET reference/history, cờ không dữ liệu và đối chiếu manual; không persist key/body/reference | FE theo chat; không giả owner ký | Đã nối guard vào POST/OTP/retry/result và binding terminal; code/component đạt. Browser reload/logout/multitab FET-07 chưa nghiệm thu; management/17,18 và M5 run-04. |
| GAP-10 | FR-041–043/BE-INT-08 có notification delivery; FR-053/AC-029 yêu cầu retention/legal hold hệ thống. Không có contract inbox hoặc màn retention; OI-API-07 mở. | BA + Audit + BE | Xác nhận có FE UI hay job nội bộ; nếu UI, bổ sung API/quyền/AC; nếu nội bộ, ghi evidence hệ thống. |
| GAP-11 | FR-048 được chốt cho Fraud Review v1 ngày 29/11/2026, DEC-INT-026. `BLOCK` cập nhật riêng cờ, ghi audit C2 và giữ nguyên giao dịch/sổ cái. Common FR-044–046 Must và FR-047 Should có đánh giá riêng. | FE + QA cho FR-048; BA + BE cho rule engine | Lát review đã nối, chờ browser/review. Bảng release rules và phạm vi FR-044–047 vẫn mở. [M6 run-03](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-03.md). |
| GAP-12 | Người phụ trách FE chốt ngày 29/11/2026, DEC-INT-025. M6 dùng tải trực tiếp CSV/JSONL theo filter, maxRows 10.000 và quyền Auditor. | FE + QA cho M6, BE + Audit cho phần mở rộng | QA API và browser đạt các ca đã nêu trong M6 run-02/04 và M7 run-01. Review còn mở. `OI-API-11` giữ phần mở rộng job/giới hạn cho Audit/BE. |

Rà soát lịch sử trên `origin/main@65bd72f`/`origin/dev2@740ab5f` ngày 21/11/2026: [[digitalbanking-docs/docs-frontend/management/07-main-dev2-gap-review.md]]. Bản **trình chốt hiện hành** ưu tiên common và backend `dev2@740ab5f`, fetch lại 22/11/2026: [[digitalbanking-docs/docs-frontend/management/08-common-dev2-gap-final-review.md]]. Hai bản là đối chiếu nguồn, không thay phê duyệt owner hoặc tự đóng GAP.

### Trạng thái lát Fraud Review của GAP-07

DEC-INT-026 ngày 29/11/2026 chốt thao tác thẩm định cho `OPERATIONS` dựa trên trạng thái cờ. BE kiểm thêm `FRAUD_REVIEW` khi ghi. Admin/Auditor chỉ đọc theo quyền. Browser/review còn mở theo [M6 run-03](../evidence/FE-REL-V1-M6/2026-11-29-c1092cc/run-03.md). Phạm vi ma trận quyền cho các action khác theo bảng dưới.

### Việc còn lại của GAP-07 ngoài lát Fraud Review

Người phụ trách FE yêu cầu ngày 21/11/2026 lưu rõ phần chưa làm được để tiếp tục sau. Policy hiện có chỉ là điều kiện hiển thị cho customer dashboard và hai quyền đọc staff exact-ID; preview staff vẫn độc lập với phiên thật. Không dùng nó làm căn cứ mở các màn/hành động khác.

| Mã theo dõi | Phần chưa làm | Căn cứ thiếu/mâu thuẫn | Owner cần chốt / điều kiện mở lại |
|---|---|---|---|
| GAP-07-A | Một ma trận role → permission → endpoint/action thống nhất | SRS §4.2 và Security §5.1 cho Auditor đọc dữ liệu customer; 07 §3.4–3.6, seed và BE-INT-03 từ chối `GET /admin/customers/{customerId}` vì thiếu `CUSTOMER_READ`. Các quyền khác cũng cần rà theo endpoint, gồm export và maker/checker. | BE + BA + Security đồng bộ SRS, 07, design/security, seed và OpenAPI khi cần; ghi quyết định/review cụ thể. |
| GAP-07-B | Cách FE biết permission hiện hành | `UserSummary` v1/v2 chỉ trả `roles`/`privileges`, không có permission/capability; role assignment có thể đổi sau login. | BE + Security chốt capability/permission trong session hoặc ma trận tĩnh có version và cơ chế refresh/invalidate; FE chốt policy hiển thị sau phản hồi. Không tự thêm field vào YAML. |
| GAP-07-C | Nối route/menu/action staff với phiên | Staff customer, approval và fraud hiện là preview độc lập; auth preview dùng v2 Draft, còn handoff dev2 là v1. UI cuối chưa duyệt. | Sau GAP-07-A/B, GAP-05 runtime version và duyệt UI phần tương ứng: FE dùng policy tập trung, chặn direct URL, ẩn/khóa action theo quyền, xử lý `403` từ server và xóa cache khi đổi phiên/quyền. |
| GAP-07-D | Xác minh phân quyền thật | Unit/mock chỉ kiểm điều kiện FE, không chứng minh quyền BE hay ownership. | FE + BE + QA chạy FET-12/13 và FET-10 liên quan trên API/browser thật với role, privilege CHECKER, quyền bị thu hồi, cross-user/scope, direct URL và action; lưu FE/BE SHA cùng evidence. |

## 4. Quyết định và giới hạn

ADR đang chờ review tại [[digitalbanking-docs/docs-frontend/decisions/README.md]]. Giá trị đề xuất như lockout/session/OTP/rate limit giữ trạng thái của nguồn, UI lấy metadata server theo standards. Công việc bị chặn có thể tiến hành phần độc lập với mock và ghi đúng mức chứng minh.

## 5. Nhật ký thực hiện

| Ngày | Công việc | Kết quả / mức chứng minh |
|---|---|---|
| 08/11/2026 | FE-DOC-01 | Đồng bộ main từ 8cf9bb5 đến f6ae7ec, viết docs v1.0. Chờ review nội dung |
| 08/11/2026 | FE-DOC-01 | Cập nhật v1.1, tập trung các điều chỉnh sau refactor vào mục 2.1 và đồng bộ hướng dẫn/đặc tả theo yêu cầu FE |
| 09/11/2026 | FE-DOC-01 | Người phụ trách Frontend chốt bộ tài liệu v1.1 trong chat, ghi nhận phê duyệt và chuẩn bị commit lên main |
| 09/11/2026 | FE-DOC-02 | Bổ sung shared design, 20 mô tả màn theo source và 8 file chờ UI. Kiểm tra cấu trúc/liên kết đạt, người phụ trách FE chốt v1.2 ngày 09/11/2026 |
| 13/11/2026 | FE-DOC-03, FE-FND-02-MOCK | Soạn lộ trình mock trước và vòng đời kiểm tra task theo yêu cầu người dùng. Đã hỏi lựa chọn UI/toolchain và phạm vi đợt đầu; chưa có câu trả lời, mock runtime chưa được triển khai. Evidence tại phiếu FE-DOC-03 |

## 6. Kiểm tra bản tài liệu v1.1

Ngày 08/11/2026 đã kiểm tra 24 file FE, 176 wikilink gồm file và heading, 38 tham chiếu operationId, 19 task ID, 12 GAP ID, 15 FET ID và 25 quy tắc dùng chung. Kết quả đạt. Các bảng và code fence hợp lệ, 8 đặc tả có đủ 12 mục. Nội dung đã chuyển sang tracker và mọi tham chiếu tới tài liệu đã bỏ được gỡ. Người phụ trách FE đã chốt baseline v1.1 ngày 09/11/2026 theo FE-DOC-01.

## 7. Kiểm tra phần bổ sung design v1.2

Ngày 09/11/2026, kiểm tra 56 file FE gồm 28 screen design, 2 shared design và template màn hình. 353 wikilink và heading, 40 source permalink/path/range, 38 tham chiếu operationId và 20 task ID đạt kiểm tra. Tám file màn chưa có UI giữ body trống theo khung mục. Các liên kết feature/design hai chiều, bảng và code fence hợp lệ. Mô tả UI dựa trên đọc source/CSS, mức kiểm chứng render/browser được bổ sung khi thực hiện FE-FND-03 và task feature.

## 8. Phê duyệt v1.2

Ngày 09/11/2026, người phụ trách Frontend xác nhận chốt v1.2 và yêu cầu commit/push lên main. FE-DOC-02 hoàn thành phần tài liệu. Các task UI/implementation và file chờ UI giữ trạng thái thực hiện riêng theo nội dung tracker và design registry.

## 9. Quyết định triển khai ngày 13/11/2026

Người phụ trách FE chọn Ant Design + pnpm/Vite 7/RHF/Zod (ADR-001), preview toàn bộ màn có source cũ trước rồi đồng bộ contract mới và bổ sung màn thiếu. GAP-06 có lựa chọn FE; kiểm chứng package/lockfile và xác nhận liên vai trò còn mở. Q-03 được chốt: chỉ xem UI bằng fixture và khóa thao tác chưa có contract rõ ràng. Các GAP-01/02/05/07/08 và task tích hợp không được tự đóng bởi quyết định preview.

## 10. Phê duyệt và yêu cầu push ngày 14/11/2026

Người phụ trách FE chốt FE-DOC-03 và FE-FND-02-MOCK trong chat: tài liệu được duyệt, UI/mock được duyệt trong phạm vi fixture chỉ xem; yêu cầu push lên frontend. Các task cha/integration/GAP chưa đủ điều kiện tiếp tục mở. Chưa có phê duyệt merge main. Chi tiết source/checks/remote ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-14-c1760f1/run-02.md]].

Ngày 14/11/2026 đã commit source/tài liệu được duyệt tại [d8fdb7e07d382288a0e620b73a06f8b4baf771d1](https://github.com/TNoLisme/cloude/commit/d8fdb7e07d382288a0e620b73a06f8b4baf771d1) và push origin/frontend thành công. Checks hiện có đạt: 19 tests, typecheck, API check, format và build; giữ các giới hạn lint/E2E/bundle đã ghi ở evidence. Main chưa merge; bước quyết định merge chờ người phụ trách FE.

## 11. Lần chạy FE-FND-01 ngày 14/11/2026

Theo yêu cầu bắt đầu thực hiện lộ trình, tiếp tục FE-FND-01 với task con FE-FND-01-TOOLING. Phần độc lập gồm lint, CI, scripts và clean install được thực hiện trước. Không tự đóng GAP-01/06, không chuyển sang tích hợp session/BE khi đầu vào còn mâu thuẫn. Evidence và kết quả thực tế tại phiếu run-01 của FE-FND-01.

Quyết định GAP-01 ngày 14/11/2026 trong lần FE-FND-01: giữ các luồng legacy thiếu API trong đợt tích hợp đầu, chờ BE/BA bổ sung contract. Phần tooling độc lập tiếp tục; các task implementation phụ thuộc GAP-01 vẫn chờ nguồn được cập nhật. Không tự coi việc người dùng chốt phạm vi là contract đã có.

Kết quả FE-FND-01-TOOLING: cài sạch frozen lockfile trên bản sao mới đạt; pnpm check gồm lint/typecheck/API/format/19 tests/build đạt. Đã sửa tương thích CRLF/LF cho API check và format khi checkout Windows. Workflow đã tạo và kiểm tra YAML, chưa chạy CI GitHub; task con Chờ review, task cha vẫn Đang làm.

## 12. Phần dữ liệu độc lập FE-FND-02-DATA ngày 14/11/2026

Theo yêu cầu tiếp tục, triển khai phần Money/ID đã rõ theo 07/YAML và API-DATA-01. Không coi lời yêu cầu tiếp tục là phê duyệt FE-FND-01-TOOLING hoặc đóng dependency/task cha. Tiền được parse/serialize bằng BigInt, ID giữ nguyên string; chưa nối vào UI/transport legacy, chưa làm API thật. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DATA/2026-11-14-cfde9ad/run-01.md]].

FE-FND-02-DATA: 47 tests Money/ID mới và full gate 66 tests đạt; task con Chờ review, task cha tiếp tục mở client/session/query keys. Baseline GAP-05 cho FE/mock đã được hỏi, chưa được tự chốt theo tài liệu đang mâu thuẫn.

## 13. Quyết định Security cho FE/mock ngày 14/11/2026

Người phụ trách FE chọn SESSION_TOKEN, Path=/api, LOGIN_MFA và yêu cầu đồng bộ API/YAML trước phần phụ thuộc. Đã lập [[digitalbanking-docs/docs-frontend/decisions/ADR-002-session-security-contract-alignment.md]]. API Contracts yêu cầu breaking sang /v2; vì vậy đang hỏi giữ v1 dạng draft với ngoại lệ rõ ràng hay tạo v2. Chưa tự đổi canonical contract/DB/client, chưa đóng GAP-05 hoặc ghi nhận BE/Security đã phê duyệt.

Người phụ trách FE đã chốt version: giữ nguyên /api/v1, tạo /api/v2 theo Security. Đã thêm ngữ nghĩa 07a và YAML v2 2.0.0 dạng Draft FE/mock; generated types và mock v2 riêng. Không đổi API/YAML v1 hoặc DDL. GAP-05 chưa đóng runtime; các mục V2-01..05 trong 07a chờ BE/Security/DB xác nhận.

FE-FND-02-AUTH-CONTRACT đã hoàn tất bản nháp v2/types/mock theo lựa chọn người dùng; 72 tests và toàn bộ pnpm check đạt. Task con Chờ review. Không có diff v1; API/DB thật và client/UI v2 chưa nghiệm thu, GAP-05 vẫn mở.

## 14. Đối chiếu dev ngày 14/11/2026

Theo yêu cầu đọc nhánh dev, đã đối chiếu origin/dev@24606b529197d6dd3e6908a7cd271b69b20dd4d2 với frontend@cfde9ad và working tree FE hiện tại, không checkout/merge/push. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DEV-REVIEW/2026-11-14-cfde9ad/run-01.md]] ghi nguồn, checks và checklist tích hợp.

Common đã có error/context/security/crypto/observability; OpenAPI v1 giống FE sau chuẩn hóa LF, vẫn 30 operations và 46 error codes. Mã lỗi/HTTP/retryable trong Java khớp 07/YAML. Đây là căn cứ để triển khai shared transport/Problem Details/CSRF/headers; không chứng minh business APIs đã có. Báo cáo common ghi 203 tests đạt trong phạm vi BE đã chạy, chưa sign-off, còn 3 task Blocked và NO-GO release/cloud; lần FE này không chạy lại Gradle hoặc API/browser.

Dev ghi quy tắc ưu tiên docs-common/01–11 trên design và common dùng DB_SESSION/Path=/ theo 07. Runtime filter/matchers/challenge validator vẫn theo v1/LOGIN_NEW_DEVICE; chưa có production SessionAuthenticator, business controller hoặc /api/v2. Quyết định FE đã chốt giữ v1 và tạo v2 SESSION_TOKEN/Path=/api/LOGIN_MFA không bị thay đổi bởi lần đọc này. GAP-05/V2-01..05 vẫn chờ BE/Security/DB; GAP-07 chưa có matrix/runtime thống nhất, các GAP nghiệp vụ khác không tự đóng. FE tiếp tục phần mock/shared độc lập đã rõ; chưa tích hợp session v2 hoặc merge.

## 15. Phê duyệt và commit theo task ngày 14/11/2026

Người phụ trách FE chốt trong chat: “chốt các task đang cần review, push nhánh frontend với mỗi commit là mỗi task riêng chứ không commit riêng”. Ghi nhận duyệt bốn task con đang chờ review; mỗi task có một commit chứa source/tài liệu/evidence của chính task đó, không tạo commit phê duyệt tổng hợp.

| Task | Mốc được người phụ trách FE duyệt | Phiếu mới |
|---|---|---|
| FE-FND-01-TOOLING | Tooling/checks local; CI remote và xác nhận liên vai trò còn mở | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-01/2026-11-14-cfde9ad/run-02.md]] |
| FE-FND-02-DATA | Money/ID utility, unit/schema; chưa nối UI/transport | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DATA/2026-11-14-cfde9ad/run-02.md]] |
| FE-FND-02-AUTH-CONTRACT | Ngữ nghĩa/YAML/types/mock v2 phía FE; vẫn Draft chờ runtime BE/Security | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-AUTH-CONTRACT/2026-11-14-cfde9ad/run-02.md]] |
| FE-FND-02-DEV-REVIEW | Báo cáo đọc source dev@24606b5; không nghiệm thu BE | [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DEV-REVIEW/2026-11-14-cfde9ad/run-02.md]] |

Phê duyệt task con không đóng FE-FND-01/02, GAP hoặc integration. Được phép push frontend; main chưa được duyệt merge. SHA thực tế của từng task tra từ commit chứa phiếu run-02; push chỉ được báo thành công sau khi kiểm remote.

## 16. Đối chiếu main ngày 16/11/2026

Theo yêu cầu đọc main, đã fetch và đọc origin/main@d1efbc6b89418ccd5c3c8ac9af455a71caa4ae49. Main bổ sung thiết kế 05. Modules contract v0.1: contract nội bộ backend, chữ ký/DTO Đề xuất chờ owner review; không thay public HTTP 07/OpenAPI. Public v1 và code backend refactor không đổi từ dev@24606b5; 30 operations, DB_SESSION/LOGIN_NEW_DEVICE, chưa có business implementation hoặc v2. MOD-OI-04/08 về replay/TTL/correlation/ownership còn cần FE phối hợp, không tự áp đề xuất vào client. Giữ các phê duyệt ngày 14/11 và GAP-05/integration mở. Mức chứng minh: đọc source, chưa API/browser. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DEV-REVIEW/2026-11-16-6bceb5d/run-01.md]].

Phân tích ảnh hưởng FE theo yêu cầu tiếp theo ngày 16/11: các phần shared client/session, Money/ID wire, 428 step-up, intent/key/retry, reference lookup, quyền/masking và tests đã nằm trong FE-FND-02/FE-01/03/04/07/REL. Bổ sung căn cứ phối hợp MOD-OI-04 (replay HTTP/TTL/purge) vào GAP-08/09 và MOD-OI-08 (replay correlation/ownership) vào phần transport/GAP-07. Chưa tự quyết policy, sửa YAML hoặc triển khai flow còn thiếu contract. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-DEV-REVIEW/2026-11-16-6bceb5d/run-02.md]].

## 17. Audit quyết định contract ngày 17/11/2026

Đã fetch origin và rà docs main/dev/dev2/rework/identity-pr/feature-transfer. Có DEC-TRF-004/005/012 trên dev2/rework chọn replay 201/422 nguyên status/body, nonterminal 409, TTL tối thiểu 24h từ terminal, correlation body gốc/header mới và quyền source-or-destination. Main/dev chưa đồng bộ toàn bộ; main 07 đã có replay và ownership cơ bản, không coi các phần đó thiếu quyết định từ đầu. Provider/QA/API/FE review và integration vẫn mở; staff scope trong rework còn Blocked.

[[digitalbanking-docs/docs-frontend/management/05-fe-be-contract-handoff.md]] ghi nguồn theo SHA, các lựa chọn đã có, Q-01..05 cần xác nhận bản contract/version giao FE, staff scope, unknown/reload UX và readiness; đồng thời lên lộ trình bước 0..5 theo các task hiện có. Giữ mục tiêu FE/mock v2 đã duyệt; chưa áp semantics nhánh BE vào v2, chưa sửa canonical YAML/source hoặc đóng GAP-05/07/08/09. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CONTRACT-AUDIT/2026-11-17-6bceb5d/run-01.md]].

Theo chỉ đạo tiếp theo ngày 17/11: chỉ gửi BE câu hỏi Q-01..05 ở handoff mục 4.1 (contract/version, permission/scope, recovery server/policy và readiness); mục 4.2 FE-01..06 dành cho người phụ trách FE chốt sau phản hồi BE về UX, recovery client, retry/poll và cách thể hiện. Chưa chốt các lựa chọn FE, chưa nhận câu trả lời BE. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CONTRACT-AUDIT/2026-11-17-6bceb5d/run-02.md]].

Đối chiếu theo common ở lần tiếp theo 17/11: handoff mục 4.0 ghi đáp án trong nguồn cho replay/TTL/correlation/quyền customer và phân loại Q-01..05 theo phần đã có thông tin/phần còn cần BE xác nhận. Nguồn main và dev2/rework chưa đồng bộ; không gọi đây là phản hồi BE trực tiếp hoặc sign-off. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CONTRACT-AUDIT/2026-11-17-6bceb5d/run-03.md]].

Mở rộng thông tin dev2 cùng ngày: handoff mục 3.1 tổng hợp DEC-TRF-001..016 theo tám nhóm, gồm step-up, validation/failure, recovery, audit, limit/fraud, OTP/notification, schema/DTO nội bộ và HTTP boundary candidate. Đây là lựa chọn thiết kế ở dev2@bb6f23f, chưa tự nhận vào FE/mock v2 hoặc chứng minh integration. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CONTRACT-AUDIT/2026-11-17-6bceb5d/run-04.md]].

## 18. FE-FND-02-CLIENT-SESSION ngày 17/11/2026

Theo yêu cầu thực hiện task và giao tài liệu kết quả chi tiết: đã bổ sung shared JSON client và memory session với mock v2 theo ADR-002/07a đã duyệt. 6 gate local đạt, 12 files/119 tests (47 mới), inputs YAML/mock không drift; không sửa preview legacy. Controller/guards/signal đa tab và cleanup callback chờ review task con; UI wiring/verify flow và API/browser tiếp tục theo FE-01-01, task cha/GAP không tự đóng. Không áp semantics Transfer dev2, không tự chọn budget retry/poll hoặc mapping quyền. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-CLIENT-SESSION/2026-11-17-6bceb5d/result.md]].

Ngày18/11/2026, theo yêu cầu trình duyệt UI mock FE-01-01: đã khởi động Vite mock port5174, gửi mở panel (queued) và hướng dẫn review. Chưa có xác nhận duyệt UI; giữ task/integration/browser verification mở. [[digitalbanking-docs/docs-frontend/evidence/FE-01-01/2026-11-18-6bceb5d/run-02.md]].


### Cập nhật ngày 18/11/2026 — CUSTOMER sau đăng nhập

Người phụ trách FE chốt trong chat: “tôi muốn sau khi đăng nhập thành công thì vào phần dashboard của customer, và trên màn hình chính của customer thì bỏ phần hiển thị trạng thái hoạt động của tài khoản ( đang hoạt động )”. Quyết định này thay thế phần giữ màn phiên chung sau login **đối với CUSTOMER**: trong preview auth v2, người dùng có userType và role CUSTOMER đến tổng quan `/customer?authPreview=v2`, dùng cùng controller phiên; không seed phiên customer riêng. Màn tổng quan không hiển thị status tài khoản; chi tiết vẫn đọc status theo contract. Vai trò khác giữ màn phiên chung; chưa chốt mapping GAP-07. Preview riêng vẫn tồn tại. Bản mock đang chờ review, không chứng minh runtime v2 hay quyền/ownership BE. Chi tiết: [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-03.md]].


### Run-04 ngày 18/11/2026 — trang chủ customer theo ảnh tham khảo

Theo yêu cầu người phụ trách FE trong chat 18/11, trang chủ mock dùng topbar thương hiệu/lời chào, sidebar trắng với icon và vùng active kiểu ảnh tham khảo. Menu chỉ có Trang chủ, Thông tin tài khoản và Hồ sơ của tôi, là các màn v2 đã nối trong FE-02-01. Nội dung chính hiển thị masked account, số dư khả dụng/asOf và thông tin tài khoản đọc từ GET /accounts; không dựng lãi suất, thẻ, vay, hóa đơn, khuyến mãi hoặc số liệu tổng hợp không có nguồn. Transfer/history có contract nhưng UI v2 thuộc task khác nên chưa mở menu ở đây. Dashboard tiếp tục không có nhãn trạng thái; màn chi tiết vẫn hiển thị status. Browser mock đã xem tại `/customer?authPreview=v2`; ảnh và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-02-01/2026-11-18-b9ba604/run-04.md]]. Chờ review UI, không khẳng định API thật.


### FE-FND-03-ICONS — ngày 18/11/2026

Task con FE-FND-03 theo yêu cầu iconography trong chat. Đã dựng SVG ba nhóm, catalog và component tái sử dụng; typecheck/lint đạt. Người phụ trách FE chốt áp dụng customer mock hiện tại trong chat; đã thay icon menu/account/empty và có audit screenshot trước/sau. Trạng thái Chờ review UI/mock; Không đổi logic/route/API hoặc đóng FE-FND-03. [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-ICONS/2026-11-18-b9ba604/run-01.md]].

## Thứ tự demo UI được chốt ngày 18/11/2026

Người phụ trách FE muốn hoàn thành các task có UI demo trước khi thiết kế lại và duyệt UI cuối. FE-01/02 và FE-FND-03-ICONS hiện giữ trạng thái demo đang chỉnh, chưa phải UI/mock được duyệt. Có thể mở FE-04-01-MOCK phạm vi CUSTOMER read-only theo contract v2 FE/mock; trước khi làm phải lập phiếu riêng và rà filter/response theo nguồn. FE-03-01/02 vẫn giữ phần phụ thuộc GAP-02/08/09 và xác nhận contract/version giao FE. Không tự tích hợp BE hoặc merge từ mốc demo. [[digitalbanking-docs/docs-frontend/evidence/FE-DOC-03/2026-11-18-b9ba604/run-03.md]].
## Cập nhật thực thi M5 / GAP-08 — 28/11/2026, DEC-INT-024

Trạng thái mới nhất cho các dòng FE-REL-V1-M5, FE-03-01/02 và GAP-08/09: **Đang làm / đã nối code v1, chưa nghiệm thu**. User chốt triển khai và budget 3 manual retry/15 phút; form/review/recipient/POST/OTP/result đã nối guard GAP-09. API QA thật đạt 201/replay/conflict/428/wrong-correct OTP/same-key continuation/GET; component form submit double-click đạt. Những dòng phía dưới “POST còn chờ GAP-08” phản ánh mốc trước run-04, được thay bằng cập nhật này. 202 runtime không phát; xử lý FE phòng vệ. Browser critical flow/review/merge còn mở; kết quả BE regression/invariant và full FE gates chỉ theo phiếu run-04, không đóng M5/M4 bằng mock. [[digitalbanking-docs/docs-frontend/management/18-gap08-m5-handoff.md]], [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M5/2026-11-28-b368888/run-04.md]].
### M5 / run-05 — QA login403

28/11/2026: khắc phục allowlist local QA thiếuhttp://127.0.0.1:5176; HTTP Origin qua Vite đạt login202/OTP200/session200/accounts200/logout204, negative origin vẫn403. Không đổi mật khẩu/code/contract; `.env` ignored. Phiếu evidence FE-REL-V1-M5/2026-11-28-b368888/run-05.md. M5 vẫn Đang làm, không đóng stress BE/browser/review từ sửa cấu hình này.

## Đọc bổ sung nhánh audit-E2E ngày 02/12/2026

Theo yêu cầu chat, đã fetch và đọc `origin/audit-E2E@bdee2c9`, thêm một commit tài liệu/evidence trên nền `c1092cc`, không đổi source FE/BE/common/OpenAPI so với HEAD. Audit nhóm 03 bổ sung Chrome OTP/gửi lặp/recovery và hai vector INT06-03 đạt trong lượt audit; vẫn có hai Fail receipt thiếu thời gian/tài khoản che. Các nhóm khác ghi lỗi resend OTP, logout đa tab, thiếu staff transaction lookup/maker–checker/audit filters, audit bền BE và policy còn mở. Audit dùng OpenAPI 1.2.0/V26; không kiểm phần passcode 1.3.0 hoặc Fraud Review local chưa commit được bổ sung sau đó. Chưa chạy lại tests/API/browser, chưa đóng GAP/task hoặc merge. [Phiếu đối chiếu](../evidence/FE-DOC-GAP-REVIEW/2026-12-02-c1092cc/run-01.md).

## FE-01-01-OTP-COOLDOWN / P0-OTP — 02/12/2026

Người dùng yêu cầu triển khai P0-OTP và lưu tài liệu chi tiết trong chat. Đã tách deadline resend/verify trên login form dùng chung v1/v2; giữ request lock, expiry/terminal và attempt metadata từ server. **Chờ review — 14/14 regression OTP component/mock đạt**; lint/types/API generation/format/build đạt bằng CLI Node 22.14.0. Full FE 288/289 có một timeout dashboard M5; rerun nguyên file 6/6 đạt, vẫn giữ vấn đề độ ổn định gate. Wrapper pnpm check bị chặn dependency/TTY; browser/API thật chưa chạy lại. [Run-01 và logs](../evidence/FE-01-01-OTP-COOLDOWN/2026-12-02-c1092cc/run-01.md), [báo cáo thực hiện chi tiết](../evidence/FE-01-01-OTP-COOLDOWN/2026-12-02-c1092cc/result.md). Không đóng FET-02, task cha FE-01-01, lỗi logout đa tab hoặc GAP khác từ sửa này; chưa commit/push/merge.

## FE-01-01-MULTITAB-LOGOUT / P0 — 03/12/2026

Theo yêu cầu chat, đã sửa runtime v1 lấy CSRF mới trước logout, Web Lock lifecycle theo origin, guard actor/context và chống POST lặp. Dữ liệu local xóa ngay; signal peer phát sau lượt logout; chỉ 204 xác nhận server. **Chờ review — full FE 304/304 và các gates static/build đạt; QA API/controller thật đạt stale/concurrent/duplicate logout**. Không thay BE/contract hoặc đóng GAP-05/FET-13; browser Chrome hai tab, cookie jar/Web Locks/BroadcastChannel thực và HTTPS chưa kiểm lại. Chi tiết/lệnh/log tại [run-01](../evidence/FE-01-01-MULTITAB-LOGOUT/2026-12-03-c1092cc/run-01.md), [báo cáo thực hiện](../evidence/FE-01-01-MULTITAB-LOGOUT/2026-12-03-c1092cc/result.md). Không commit/push/merge.

### P1 — Biên nhận chuyển tiền / 03/12/2026

FE-03-02-RECEIPT bổ sung thời điểm tạo và tài khoản nguồn/nhận che từ response server vào receipt v1, giữ reference/status/Money chính xác; FAILED 422 thiếu dữ liệu đọc GET theo reference một lần, không đổi outcome hoặc gửi lại POST. UI loading/lỗi đọc có thông báo an toàn; pending/unknown không hiển thị receipt terminal. Đã có 37 checks transfer đạt (9 ca receipt mới, MSW không cho request không có handler); lint/typecheck/OpenAPI/format đạt. Full regression 313/313 đạt với hai worker (lượt mặc định 9 Fail), build đạt; chi tiết ghi tại [phiếu chạy](../evidence/FE-03-02-RECEIPT/2026-12-03-c1092cc/run-01.md). Trạng thái task con: FE checks đạt; chưa browser/API thật và chưa review UI, chưa đóng defect audit ở mức E2E hoặc task cha FE-03-02/M5.


### P1 — Staff tra cứu / 03/12/2026

Đã bổ sung UI v1 tra soát giao dịch theo customerId/accountId/reference, bộ lọc/page và account detail exact ID, cùng menu/link từ danh sách tài khoản sang chi tiết và lịch sử. Quyền theo lát read Operations/Admin/Auditor từ common 07; Auditor không đọc customer profile. Chỉ triển khai GET đã có contract, không mở GAP-03 phone search hoặc maker–checker. Test/gate và giới hạn tại [run-01](../evidence/FE-04-01-STAFF-LOOKUP/2026-12-03-c1092cc/run-01.md). Chưa duyệt UI/API/browser, chưa đóng task cha/FET hoặc merge.

### P1 — Audit search / 03/12/2026

FE-07-01-AUDIT-SEARCH bổ sung đầy đủ filter theo searchAudit v1, validation/UTC/page/size/asOf, metadata và hash-chain fields detail theo allowlist, export dùng snapshot bộ lọc đã áp dụng. AuditSearch 17/17 đạt trong full; lint/typecheck/DTO/format/build đạt. Full 346/347 do test integrated M5 form timeout 20s; giữ regression gate mở; kiểm riêng dashboard M5 đạt 6/6, không tăng timeout hoặc đổi logic. Chưa API/browser/review UI, chưa đóng FE-07-01/GAP hoặc nghiệm thu audit bền/tamper, chưa commit/push/merge. [Phiếu và log](../evidence/FE-07-01-AUDIT-SEARCH/2026-12-03-c1092cc/run-01.md).

### FE-FND-03-UIUX-REVIEW — 04/12/2026

Theo yêu cầu người dùng tham khảo skill FE mới, đã rà source/CSS/docs bằng checklist UI/UX Pro Max và đối chiếu baseline dự án. [Đề xuất UXR-01..08](../evidence/FE-FND-03-UIUX-REVIEW/2026-12-04-c1092cc/review.md) ưu tiên lỗi form/readiness, staff navigation/contrast và focus khi chuyển bước; tiếp theo tokens, dashboard, state feedback/mobile và đo hiệu năng. [Phiếu chạy](../evidence/FE-FND-03-UIUX-REVIEW/2026-12-04-c1092cc/run-01.md) ghi nền dirty, phép tính contrast tĩnh và Python CLI không chạy được. Trạng thái: Chờ review đề xuất — mức đọc source; chưa sửa UI/contract, chưa browser/API/gates mới, chưa có phê duyệt thiết kế hoặc đóng FE-FND-03/FE-REL-02/M7/GAP.

## FE-FND-03-UIUX — 04/12/2026

Người dùng cho triển khai UXR-01..08 và yêu cầu ghi tài liệu rõ ràng. Đã triển khai form/readiness, navigation/focus, token, dashboard/state/mobile và lazy host theo số đo build. Bản review04/12 trước đó giữ là lịch sử đọc source; kết quả thực thi theo [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]] và [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Full regression cuối đạt382/382 test,55/55 file; UIUX-TEST-01 timeout đã đóng sau sửa polling heading và một lượt full pass, không tăng timeout. Trạng thái Đã triển khai/checks đạt; UI cuối, phần browser critical flow/FE-TEST-03/API thật/merge chưa nghiệm thu; không đóng GAP hoặc task cha.


## FE-FND-03-UI-REFRESH — 05/12/2026

FE-FND-03-UI-REFRESH: user cho triển khai visual Banking Essential sau login, giữ màn đăng nhập chờ chốt. Đang kiểm chứng; UI cuối/browser/API/FE-TEST-03 và merge còn riêng. [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. Không đóng task cha/GAP.


## FE-REL-FRONTEND-PUSH — 05/12/2026

Người dùng yêu cầu “push lên nhánh frontend giúp tôi”. Đã xuất bản mã nguồn/tài liệu tại [54d2550](https://github.com/TNoLisme/cloude/commit/54d2550d711c3ec7332af16e601aa17d9719c760), xác minh origin/frontend trùng SHA nguồn. Giữ9commit FE cũ, không kéo115commit lịch sử nhánh tích hợp/BE; không force/merge main hoặc đưa backend implementation đang dirty lên.383tests đã đạt,200source/scripts khớp,5gates worktree đích đạt. [Phiếu và receipt](../evidence/FE-REL-FRONTEND-PUSH/2026-12-05-c1092cc/run-01.md). Hoàn thành phần xuất bản nguồn; UI/browser/API/task cha/GAP/merge giữ trạng thái riêng.

## Lịch sử kiểm chứng trên nhánh audit-E2E

Các mục dưới đây ghi kết quả lịch sử của từng revision trên audit-E2E. Phạm vi FE của bản tích hợp lấy theo bản đã công bố trên nhánh frontend.

### Audit E2E nhóm 02 ngày 29/11/2026

FE-02-01, FE-04-01 và lát đọc customer FE-05-01 / FE-REL-V1-M3 có kết quả Chrome với BE QA và MSW tắt. Checklist đạt 7 Pass, 1 Fail, 0 Blocked. Ca Fail là hạn mức mặc định cho customer chưa có cấu hình, liên quan OI-API-05. Chi tiết lỗi 404 ngoài contract, dấu vết C3 và header correlation nằm trong phiếu chung. Các mốc review và merge vẫn theo tracker. [Báo cáo audit nhóm 02](../../integration-e2e-audit/evidence/group-02/2026-11-29-2249-c1092cc/run.md)

### Audit E2E nhóm 03 ngày 29/11/2026

FE-03-01/02, FE-REL-V1-M5 và GAP-02/08/09 có bằng chứng Chrome với BE QA và MSW tắt. Checklist 13 Pass, 2 Fail, 0 Blocked. Hai ca Fail cùng thiếu timestamp và tài khoản che trên màn kết quả gửi tiền. OTP, gửi lặp, mất phản hồi/retry cùng intent và reload/đổi phiên đã kiểm. Hai vector INT06-03 đạt trong lượt này. Mốc nghiệm thu M5 và review vẫn theo bàn giao 29/11. [Báo cáo audit nhóm 03](../../integration-e2e-audit/evidence/group-03/2026-11-29-2310-c1092cc/run.md)

### Audit E2E nhóm 04 ngày 29/11/2026

FE-REL-V1-M4, FE-06-01, FE-04-01 (STAFF-TX), FE-05-02 và GAP-03/07 có kết quả Chrome với BE QA và MSW tắt. Checklist 2 Pass, 3 Fail. Hai phát hiện mức Cao là thiếu luồng tra cứu giao dịch staff theo FR-023/049 và thiếu C3 bền cho GET approval trả 403. Chi tiết tài khoản và metadata checker/thời điểm approval còn thiếu trên FE. Quyền profile Auditor chờ BA/Security đồng bộ SRS và handoff. [Báo cáo audit nhóm 04](../../integration-e2e-audit/evidence/group-04/2026-11-29-2326-c1092cc/run.md)

### Audit E2E nhóm 05 ngày 29/11/2026

FE-05-01/02, FE-08-01 và lát maker–checker M6 có báo cáo Chrome với BE QA và MSW tắt. Checklist 2 Pass, 4 Fail do thiếu form đề xuất và thao tác checker thật cho cả hạn mức lẫn role/privilege. API QA xác minh cutover, approve/reject, C2, cả bốn thao tác role/privilege và thu hồi phiên. Trần hạn mức chưa chốt OI-API-05 là điều kiện mở ghi. Sai thứ tự khóa JSON khi replay, mã từ chối tự duyệt và ADM-OI-11 được đánh giá riêng theo ảnh hưởng MVP. [Báo cáo audit nhóm 05](../../integration-e2e-audit/evidence/group-05/2026-11-29-2338-c1092cc/run.md)

### Audit E2E nhóm 06 ngày 30/11/2026

FE-06-02 và GAP-11 có báo cáo Chrome/API QA, MSW tắt. Checklist 3 Pass, 3 Fail. Lỗi Cao gồm thiếu thao tác review Operations trên FE theo FR-048 và thiếu audit C3 bền cho bốn request fraud trả 403. Hai rule Must đạt theo cấu hình QA; mặc định large-value BRD/SRS 50 triệu khác design/runtime 10 triệu, BA/BE cần đồng bộ trước nghiệm thu. FR-047 Should và các tiện ích đọc có mức ưu tiên riêng. [Báo cáo audit nhóm 06](../../integration-e2e-audit/evidence/group-06/2026-11-30-1022-c1092cc/run.md)


### VP-01 — QA baseline ngày 03/12/2026

Đã chuẩn bị project riêng `banking-qa-vp01` trên `audit-E2E@bdee2c9`: Node22.14.0/pnpm10.34.9, Java21, PostgreSQL16/V26; FE API mode5181, MSW tắt. `pnpm check` exit0, 43 file/252 test; HTTP smoke 6 actor đạt; Chromium login→OTP→accounts→reload đạt và 6 correlation/request ID khớp log BE. Chỉ kiểm chuẩn bị QA, không đóng FE-01/02, các GAP/review đang mở hay D1–D5. Policy Fraud/Limit mới vẫn cần triển khai riêng. [Phiếu VP-01](../../integration-e2e-audit/evidence/VP-01/2026-12-03-184921-bdee2c9/run.md), [hướng dẫn tái lập](<../../integration-e2e-audit/vu phuong/qa/README.md>).

### Runner VP-03 ngày 04/12/2026

Smoke trên `952044a` kiểm phần FET-01/03/04/08 qua Chrome, BE QA thật và MSW tắt. Login OTP, chuyển nội bộ khác chủ, đối soát ledger, history hai phía và logout có bằng chứng. Biên nhận thiếu thời điểm và hai tài khoản đã che, giữ Fail tại VP-06. Runner chờ review, trạng thái tích hợp FE-01/03/04 vẫn theo từng task. [Phiếu VP-03](../../integration-e2e-audit/evidence/VP-03/2026-12-04-145514-952044a/run.md)

### VP-04 ngày 04/12/2026

FE-01/FET-02 đã tách thời hạn chờ resend và verify cho OTP đăng nhập. Chrome API v1 với BE QA thật xác nhận mã hiện tại dùng được sau 429 cooldown và 429 hết quota resend. Ca CUSTOMER và ADMIN vào đúng workspace. Component tests kiểm riêng verify 429, expired và locked. Chờ review FE theo FE-TEST-03. [Phiếu VP-04](../../integration-e2e-audit/evidence/VP-04/2026-12-04-151122-952044a/run.md)

### VP-05 ngày 04/12/2026

FE-01/FET-13 có Chrome QA sau sửa logout v1 đa tab. Tab bị stale CSRF lấy proof mới và thử lại logout một lần sau 403. Đã kiểm 204, 401 ở cả hai tab và cảnh báo khi mất mạng. C3 logout bền còn mở theo VP-18. Chờ review FE; GAP-05 giữ mốc Security/HTTPS riêng. [Phiếu VP-05](../../integration-e2e-audit/evidence/VP-05/2026-12-04-152109-952044a/run.md)

### VP-06 ngày 04/12/2026

FE-03-01/02 có biên nhận v1 dùng thời điểm và tài khoản che từ BE. Chrome QA xác nhận hai ca cùng chủ/khác chủ, history CREDIT phía người nhận và ledger/usage/audit. Kiểm recipient cùng validation trước T1, các trạng thái FAILED sau T1 có suite PostgreSQL chọn lọc. Review FE và kiểm step-up/replay theo VP-07 còn mở. [Phiếu VP-06](../../integration-e2e-audit/evidence/VP-06/2026-12-04-153010-952044a/run.md)

### VP-07 ngày 04/12/2026

FET-05/06/07 và E2E-TRF-03/04/05B có kiểm chứng mới trên `audit-E2E@0a41ee5` cộng test/runner VP-07. Chrome API thật đạt 22/22 assertion: step-up 428 → OTP sai/đúng, double click, bỏ response sau commit rồi replay cùng key/body, reload/tab mới/404/GET terminal/đổi actor giữ cảnh báo đúng. PostgreSQL kiểm biên tiền và proof binding, đồng thời 10 request, replay 201/422, TTL/purge. FE kiểm riêng Retry-After, ba retry lỗi/15 phút monotonic và OTP continuation. Không đổi hành vi runtime; chờ review task, giữ gate nghiệm thu M5/HTTPS và audit AUTH VP-18 riêng. [Phiếu VP-07](../../integration-e2e-audit/evidence/VP-07/2026-12-04-182900-0a41ee5/run.md).

### VP-09 · Restart JVM thật ngày04/12/2026

FET-07/E2E-TRF-04C được kiểm qua Chrome/API thật: proxy nhận201 đã commit rồi kill JVM trước khi trảresponse, khởi động JVM mới và replay exact201 cùng intent. Browser hiển thị Unknown; reload không POST và mất reference trong memory. GET thủ công trảCOMPLETED, cờ GAP-09 vẫn giữ do không còn binding live attempt. Chrome10/10 và snapshot PostgreSQL đạt; không đổi mãFE hoặc chốt UI/M5 tổng. [Phiếu VP-09](../../integration-e2e-audit/evidence/VP-09/2026-12-04-191046-3aa2157/run.md). Chờ review tích hợp.

### VP-10 ngày 04/12/2026

BE/HTTP PostgreSQL đã kiểm biên trần 50M/100M, 422 vượt trần và 503 thiếu/sai policy trên proposal/APPROVE. REJECT và GET hạn mức đã duyệt đạt khi policy lỗi. Generated types v1 được đồng bộ và kiểm tra. FE-05-01/02 tiếp tục theo gate UI maker–checker VP-13 và FET-09. [Phiếu VP-10](../../integration-e2e-audit/evidence/VP-10/2026-12-04-200928-276cdf1/run.md).

### VP-12 ngày 04/12/2026

Chrome/API v1 thật xác nhận FE-05-01 đọc đúng bản CUSTOMER trước/sau cutover đã duyệt, dùng cùng ngày và số đã dùng. PostgreSQL 141/141 đạt gồm race và effect. UI staff maker–checker và lifecycle production giữ mốc review riêng. [Phiếu VP-12](../../integration-e2e-audit/evidence/VP-12/2026-12-04-203933-3e3a349/run.md).

### VP-13 ngày 04/12/2026

FE-05-02 bổ sung metadata quyết định chỉ đọc. GAP-07-B/C vẫn mở cho action write. GET approval v1 thiếu current/proposed theo contract và còn cần chốt nguồn target cho form maker. [Phiếu VP-13](../../integration-e2e-audit/evidence/VP-13/2026-12-04-210822-4dd6c11/run.md).

#### VP-13 · FET-09 v1

FE-05-01/02 đạt Chrome/API QA cho exact-ID maker, REVIEW → OTP → PENDING, checker APPROVE/REJECT, direct deny và customer cutover. Approval payload current/proposed đã đồng bộ v1. Backend vẫn là gate quyền theo request và scoped detail. Provisioning/backfill production theo VP-11/18. [Phiếu FET-09](../../integration-e2e-audit/evidence/VP-13/2026-12-04-212756-4dd6c11/run.md).

### VP-14 ngày 04/12/2026

FE-02-01, FE-04-01, FE-06-01 và lát đọc approval đã có kết quả VP-14 trên Chrome/API v1. Bổ sung workspace staff account detail và transfer exact reference. Giữ phone/user search và quyền hồ sơ Auditor ở VP-23, durable C3 ở VP-18. [Phiếu VP-14](../../integration-e2e-audit/evidence/VP-14/2026-12-04-215431-428562b/run.md).

### VP-15 ngày 04/12/2026

FE-08-01 đạt QA Chrome/API v1 cho bốn role/CHECKER operation, REJECT, revocation và stale/replay ở PostgreSQL. GAP-03 vẫn giao VP-23 cho nguồn target production; QA exact-ID có dev flag. [Phiếu VP-15](../../integration-e2e-audit/evidence/VP-15/2026-12-04-220832-4a52adf/run.md).

### VP-16 ngày 04/12/2026

Fraud LARGE_VALUE v2, 50M inclusive, được kiểm với BE/API và hiển thị cờ staff. Thao tác review giữ phạm vi VP-17. [Phiếu VP-16](../../integration-e2e-audit/evidence/VP-16/2026-12-04-221521-1dd27fa/run.md).

### VP-17 ngày 04/12/2026

FE-06-02 bổ sung review Fraud v1 cho Operations, giữ Admin/Auditor read-only. Audit C3 tổng theo VP-18. [Phiếu VP-17](../../integration-e2e-audit/evidence/VP-17/2026-12-04-222346-470e62a/run.md).

### VP-19 ngày 04/12/2026

FE-07-01 và lát export GAP-12 có kiểm chứng browser QA với tải CSV/JSONL thật, SHA-256 khớp C2 và 413/429. Manifest ngoài hợp đồng v1 giao VP-21/23. [Phiếu VP-19](../../integration-e2e-audit/evidence/VP-19/2026-12-04-224530-99077fb/run.md).

### VP-24 · Demo HTTPS và DR ngày 05/12/2026

FE-REL-01/03, FET-01/13/15 có evidence mới trên SPA đóng gói, Nginx TLS và Spring demo API v1 thật. Cookie Secure/HttpOnly/Strict, CSRF, direct URL/account masked, logout, ownership, maker self-approve, audit export và rate limit đã kiểm. FE truyền CSP nonce của HTML cho Ant Design; Zod `jitless`, không bật inline script/eval. `pnpm check` đạt 272/272; Chrome không có CSP violation trong luồng. DR đo RTO29,953s và RPO cận trên2,788s; đối soát tiền và chuỗi audit đạt. Chờ review demo; không ghi Cloud/M5/AC-030 toàn bộ đạt. CCCD (CUS-OI-01) và retention/hold giữ phần chưa chứng minh; email kiểm riêng ở provider/PostgreSQL, không có fixture Chrome. [Phiếu VP-24](../../integration-e2e-audit/evidence/VP-24/2026-12-05-000818-6304243/run.md).

### VP-25 · Hồi quy và bàn giao ngày 05/12/2026

Full FE `corepack pnpm check` đạt272/272; full BE đạt2470/2470 sau ba sửa fixture/expectation test, không sửa application source. Critical browser chạy API/SMS/PG QA thật: own/intrabank receipt, OTP cooldown/quota, CSRF/logout đa tab, step-up/replay, staff reads, Limit/Role, Fraud và Audit export. Có ảnh dashboard đã load ở360/768/1440; CSS200% chỉ là smoke, native browser zoom/focus review vẫn mở. HTTPS/DR demo đạt RTO29,867s/RPO cận trên2,621s.

Kết luận sản phẩm NO-GO: R25-01 High thiếu durable C3 cho bốn POST Admin403; R25-02 Notification đánh dấu10 row FAILED trước gửi gateway; anon format và VP23A–G/CCCD giữ mở. Không tự đóng M5, user UI approval hoặc sign-off. [Report, ma trận và hướng dẫn tái lập](../../integration-e2e-audit/evidence/VP-25/2026-12-05-003539-07112ff/run.md).


### Cập nhật FINAL — 05/12/2026

FINAL-FIX đạt kiểm chứng kỹ thuật: FE-01 native credentials, FE-05 durable default lifecycle, FE-08 hold/retention theo ủy quyền chat05/12. Full FE đủ6 gate, 275/275 test; browser tính năng mới15/15 và hồi quy16/16 luồng (14 Pass lượt chính,2 Pass kiểm lại, giữ bằng chứng Fail ban đầu). UI review/human sign-off và cloud/AI acceptance chưa được tự đóng. Phiếu FE-FINAL-CREDENTIALS và báo cáo FINAL-FIX là nguồn kết quả revision mới, giữ nguyên lịch sử VP23/24/25.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].


### GO-LIVE incremental — 05/12/2026

CCCD self masked/AAD/C2 đã có backend/API/UI theo DEC-GOLIVE-003; fullFE6 gate282/282 và backend targeted105/105. Chưa đóng task cha trước browser/full-release. Staff directory production và Auditor masked đã qua browser thật; frontend dependency audit toàn graph442 dependency không còn advisory sau ws8.23.0 (lockfile cập nhật trong dải jsdom). Account lifecycle, backend dependency triage và toàn bộ freeze gates tiếp tục Đang làm; evidence GO-LIVE/2026-12-05-163222 và FE-GOLIVE tương ứng.


Account status UI/API đã nối canonical maker-checker, enum/target guard, terminal/C2/version/balance enforcement backend. Frontend-account-status-01:6 gate285/285/49files,3 ca mới review/payload/CSRF/role/maker/terminal/decision target. Account-status-04:70/70 backend. Browser/full frozen release tiếp tục Đang làm; không coi gate targeted là toàn bộ nghiệm thu.


DEC-GOLIVE-009: Account dialog title bắt đỏ (legal hold fallthrough) rồi sửa đúng status; secondary/focus tokens tăng contrast trên existing surfaces. Frontend-accessibility-01 đủ6 gate285/285/49files. Static WCAG pair checks5/5 đạt trong contrast-tokens-01, không thay native zoom/keyboard/computed style hoặc human UI review; gate cuối vẫn mở.


### GO-LIVE accessibility và focus — bản trước freeze

Native-zoom-browser-04 PASS/cleanup0: chrome.tabs zoom2.0,1440→720 CSS pixels, DPR1→2, CSS/body zoom1/visualScale1; password+OTP bằng Tab/type/Enter cho Customer/Staff,5 view không page overflow, modal Tab/Escape/return focus. Unfocused CCCD border3.563:1;4 focus controls ring3px#2868B2. Native03 bắt lỗi Cancel mất focus do conditional unmount; RTL strengthened tái hiện đỏ, shared cleanup restore opener đã sửa. Frontend-focus-final-01 đủ6 gate286/286/49files.

Axe accessibility-browser-04:15 states,0 WCAG2A/AA/2.1AA violations. Earlier01–03 giữ nguyên: genuine Link/Tertiary contrast + virtual Select ARIA đã sửa; riêng Trusted modal còn đang antZoomIn opacity0.922735 là visual-state timing. Runner screenshot animations=disabled fast-forward finite transitions rồi assert opacity1 trước axe, không suppress rules hoặc đổi DOM. Incomplete logo nằm trong artwork aria-hidden/decorative; collapsed combobox được kiểm expanded listbox/controls thật. Không ghi whole-WCAG certification hoặc human sign-off. Final frozen reruns vẫn phải đạt.


### GO-LIVE final — frozen application f06c50a

Gate kỹ thuật ngoài cloud/AI đạt trên frozen application f06c50a: backend2520/2520,line coverage90.35%/branch72.88%;frontend6gate286/286;16/16original journeys;FIDO/default/hold15checks,CCCD/Account9checks;axe15states0violations,native200%/keyboard/focus với bounds và stable CDP surfaces;slow Notification50SENT/0FAILED;recovery full+precommit,HTTPS/DR và20RPS600s+mixed/reconciliation đạt. All/prod FE audit0,127JAR libs0OSV advisory. Các Should hoãn chỉ theo DEC-GOLIVE-006; không giảm Must.

Kết quả hiện hành: [digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md](../../integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md). Đây là kết luận kỹ thuật Single-bank/Core Simulated/synthetic, không human sign-off, cloud/AI acceptance hoặc actual deployment. Các báo cáo NO-GO/Blocked cũ giữ nguyên theo revision và được thay bằng matrix/evidence mới trong phạm vi đã xử lý.
Rà soát 05/12/2026 theo yêu cầu người điều hành xác nhận source advisory đã có SystemOne runtime, kết hợp OR với rule, bảng ngưỡng V27. Dòng tiến độ trên phản ánh run-06, cần đối chiếu bổ sung [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-07.md|run-07]]. Lượt này chạy 64 test backend đạt, bao gồm PostgreSQL và migration. Đề xuất BE-AI-02 còn mâu thuẫn về cùng chủ, mức cảnh báo và độ tin cậy mục đích tự khai. Dữ liệu bên nhận, purpose và velocity 24h chưa triển khai. Hosted SystemOne/browser/load chưa được chạy lại trong lượt rà soát.

DEC-AI-03 ngày 05/12/2026 triển khai rule và SystemOne với aggregate hai phía, purpose lưu cùng transfer/history, policy version V30 và hai lượt advisory để hiện rule sớm. Bộ rule khởi điểm chuỗi 10 phút được người điều hành duyệt trong chat. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md|Phiếu run-08]] ghi kết quả kiểm chứng và các mốc nghiệm thu còn mở.

## Hồ sơ review advisory mới nhất — 05/12/2026

[[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-10.md|Run-10]] đối chiếu source và hoàn thiện docs-common/backend. Nguồn hiện hành [[digitalbanking-docs/docs-common/design/06. transfer-advisory.md|design/06]] và [[digitalbanking-docs/docs-backend/modules/fraud/archive/BE-AI-03-verification-report.md|BE-AI-03 verification]]. Dữ liệu hai phía/purpose/velocity/SystemOne và staff trace đã có source. Các đoạn run-06/07 nói chưa triển khai là lịch sử. Task cha giữ mở: browser thật, owner review và ADV-REV về độ trễ/liên kết trace muộn chưa đóng. Không đồng nhất component/API smoke với FE-TEST-03.

## PR #21 — đồng bộ advisory với audit-E2E ngày 08/12/2026

Xử lý xung đột yuiyL/audit-E2E, giữ guard và route staff đã audit. Extension dùng migration V34–V38 sau baseline V1–V33 và hợp đồng v1.5.0. Kết quả chạy mới và phạm vi chưa nghiệm thu ở [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-b6f220f/run-01.md|phiếu PR #21]].

## PR #21 — sửa CI và đường liên kết advisory

Chuẩn hóa cấu hình và fixture, phục hồi ranh giới công khai Transfer–Fraud, chuyển việc ghép mã giao dịch sang projection đọc V39. [Kế hoạch, phạm vi và kết quả kiểm](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-93f0a5c/run-01.md).
## DOC-ROOT-README · Mục 3 — 11/12/2026
README được nối Mục 3 ERD từ migration Flyway V1–V39, kèm danh mục 37 bảng `banking`; mục 1–2 giữ nguyên. Phiếu run-07 ghi nguồn migration, kiểm tra tĩnh và giới hạn (chưa introspect database runtime). Task vẫn Chờ review; mục 4–7 chưa viết.
## DOC-ROOT-README · Mục 4 — 11/12/2026

README được nối Mục 4 với bốn bảng API xác thực, tài khoản, chuyển khoản/giao dịch và quản trị/Maker-Checker; đối chiếu mapping controller với OpenAPI v1.5.0. Ghi rõ điều kiện đăng ký runtime/default-off và không đưa operation OpenAPI thiếu controller. Phiếu run-09 ghi kết quả inventory/check tĩnh; task vẫn Chờ review, Mục 5 và Mục 7 còn mở.

## DOC-ROOT-README · Mục 4 đối chiếu route — 11/12/2026

README được nối Mục 4 với bốn bảng endpoint theo nhóm, đối chiếu controller mapping với OpenAPI v1.5.0; `FidoController` có hai mapping alias riêng và maker-checker có proposal tài khoản lẫn approval. Run-09 có kết luận parser sai; run-11 ghi lần quét lại: 53 mapping API v1 trên 28 controller lớp khớp đủ 53 operation OpenAPI sau chuẩn hóa biến path; task vẫn Chờ review. Không có API/browser/runtime check. [[digitalbanking-docs/docs-frontend/evidence/DOC-ROOT-README/2026-12-10-source/run-11.md]]

## DOC-ROOT-README · Read stress counters — 11/12/2026

`k6_customer_read.js` bổ sung counter nhóm HTTP cho profile đọc và giữ ba endpoint cùng đường dẫn summary. Phiếu [run-15](../evidence/DOC-ROOT-README/2026-12-10-source/run-15.md) ghi kiểm tra tĩnh và giới hạn: không tạo phiên qua OTP, không chạy k6 tới remote CloudFront, không tái tạo report/PNG từ dữ liệu chưa chạy mới; không có kết quả load mới. DOC-ROOT-README tiếp tục Chờ review.

## Ghép MVP FE–BE ngày 08/12/2026

Thực hiện yêu cầu merge vào codex/fe-be-v1-integration trong chat 08/12/2026. FE frontend@01ec3d1b và BE audit-E2E@016a0a74 đã merge qua PR #22 tại320af77775365928943f9d3e27e6b7401989593e. CI15 FE/BE/Docker đạt; full FE397 passed,1 opt-in skip và16/16 API/browser synthetic đạt với cùng application tree. Kết quả kiểm, QA harness, SHA và receipt tại phiếu dưới đây. FE-REL-V1-M7 và mốc main tiếp tục theo phạm vi review, FET và Cloud riêng. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].

Chuẩn hóa cấu hình và fixture, phục hồi ranh giới công khai Transfer–Fraud, chuyển việc ghép mã giao dịch sang projection đọc V39. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-08-93f0a5c/run-01.md|Kế hoạch, phạm vi và kết quả kiểm]].


## Tích hợp AI v4 ngày09/12/2026

PR23 ghép yuiyL7363fc9b vào integrationf51b267a, giữ Banking Essential/OTP/CSRF và thêm v4/V40. Đã kiểm API20/20, Chrome9/9, native OTP/replay2/2, security/trace/ledger9/9 và59biên rule; provider double được ghi rõ, hosted chưa chạy. Full CI cuối và receipt merge đang theo dõi trong [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md]]. Không thay human/owner sign-off hoặc mốc main.


Kết quả mốc tích hợp AI v4 ngày09/12/2026: PR #23 merged tại 114bfa005b5cde1d9fcdb0d176ac958411d4e8e2; CI #20 đủ FE434pass/2live skip, fullBE clean check và Docker build đạt.59biên rule,29API/security/trace/ledger và15Chrome checks đạt, cả4transfer QA có ledger cân bằng/audit. Evidence/receipt đồng bộ lên codex/fe-be-v1-integration. Hosted SystemOne chưa chạy do thiếu cấu hình; không đóng human/BA/Risk/Security/Cloud/main. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md]].


## Đồng bộ local ngày10/12/2026

| Task | Phạm vi | Trạng thái | Evidence |
|---|---|---|---|
| FE-REL-V1-LOCAL-SYNC | Pull code tích hợp về C:/project/cloude để người dùng test thủ công | Đã fast-forward lên8e7429eb, app/contract khớp HEAD; công việc cũ có snapshot/stash; chờ manual test | [Phiếu đồng bộ](../evidence/FE-REL-V1-LOCAL-SYNC/2026-12-10-8e7429eb/run-01.md) |

Không apply lại thay đổi cũ vào bản test, không chạy lại functional gates hoặc đánh dấu task cha/FE-TEST-03/main đạt trong lượt này.

Cập nhật10/12/2026: sửa lỗi PowerShell không có pnpm bằng cài pnpm10.34.9 vào user npm prefix; frozen install đạt và standard Windows PATH tìm được pnpm.cmd. [Phiếu run-02](../evidence/FE-REL-V1-LOCAL-SYNC/2026-12-10-8e7429eb/run-02-pnpm.md). Chưa khởi động hoặc nghiệm thu runtime.


## FE-02-01-ACCOUNT-UI — 10/12/2026

| Task | Phạm vi | Trạng thái | Evidence |
|---|---|---|---|
| FE-02-01-ACCOUNT-UI (con FE-02-01) | Theo ảnh chat10/12: tổng số dư, thẻ tài khoản và form ngày → lịch sử; bỏ ngày mở/cập nhật/status/customerId và export PDF; chỉ FE | Chờ review UI/mock — lint/typecheck/API/format/build đạt; 436 tests pass/2 skip; Chrome MSW 1440/768/360 đạt | [Run-01](../evidence/FE-02-01-ACCOUNT-UI/2026-12-10-8e7429e/run-01.md) |

Không đóng FE-02-01/FE-04-01 hoặc GAP/review/integration dựa trên thay đổi UI này.


## FE-CUSTOMER-UI-REFINE — 10/12/2026

| Task | Phạm vi | Trạng thái | Evidence |
|---|---|---|---|
| FE-CUSTOMER-UI-REFINE (FE-02-01/04-01/05-01) | Hồ sơ + masked accounts; modal CCCD; bộ lọc lịch sử xanh/icon/asOf; hạn mức hai cột, bỏ usage/asOf | Chờ review UI/mock — phạm vi trạng thái đã chốt; lint/typecheck/API/format/build đạt; full436pass/2skip + targeted cuối8/8; Chrome MSW1440/768/360 đạt | [Run-01](../evidence/FE-CUSTOMER-UI-REFINE/2026-12-10-8e7429e/run-01.md) |

Không sửa BE hoặc đóng task cha/integration/merge từ kết quả mock.


## FE-03-01-TRANSFER-UI — 10/12/2026, liên kết cuối form

Bỏ hai link Đối chiếu kết quả / tra soát và Lịch sử giao dịch cuối M5TransferPage theo chat người dùng; guard/route/menu/recovery semantics giữ nguyên. Chờ review UI/mock — lint/typecheck/API/format/build đạt,13/13tests và Chrome MSW đạt; không đóng FE03-01/02/GAP. [Run-01](../evidence/FE-03-01-TRANSFER-UI/2026-12-10-8e7429e/run-01.md).


## FE-MONEY-INTEGER-UI — 10/12/2026

FE-FND-02/FE02/03/04/05: formatter bỏ ,00 nhưng giữ phần lẻ khác0 theo chốt chat; input tiền nguyên→payload .00, giữ precision/BE/schema/policy. Chờ review UI/mock;86targeted và full452pass/2skip, lint/typecheck/API/format/build, Chrome MSW đạt; không đổi BE/contract. [Run-01](../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Không đóng task cha hoặc tự nghiệm thu/merge.


## FE-STAFF-UI-REFINE — 10/12/2026

Task con FE-FND-03, liên quan FE-04/05/06/07/08: thiết kế lại staff cards/forms/button/icon và modal vận hành dữ liệu theo chỉ đạo chat10/12. Trạng thái Đang kiểm chứng, chờ review UI. Đã có screenshot mock8 màn ×3 viewport; không nghiệm thu API thật/task cha/GAP/merge. [Phiếu chạy](../evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e/run-01.md) ghi kết quả checks thực tế.

Kết quả cuối FE-STAFF-UI-REFINE: browser mock8 màn×3 viewport và modal vận hành đạt; lint/typecheck/API/format/build đạt. Regression tổng449 passed/3 failed/2 skipped;3 ca thất bại đều đạt khi chạy riêng, nhưng chưa có full green. Maker–checker bỏ prefix icon ở ô nhập sau timeout và5/5 test cuối đạt; giữ icon tiêu đề/nút. Trạng thái Đã triển khai, chờ review UI, giữ giới hạn regression tổng và integration; không đóng task cha/GAP/merge. Chi tiết tại phiếu FE-STAFF-UI-REFINE10/12 ở trên.

## FE-REL-FRONTEND-PUSH / FE-REL-AUDIT-PREP — 10/12/2026

User chỉ đạo push FE mới lên frontend và chuẩn bị integration→audit-E2E. Đang thực hiện: xuất bản snapshot FE/docs/contract liên quan, giữ riêng lịch sử BE; commit/đối chiếu integration và audit. Chưa cập nhật audit-E2E hoặc nghiệm thu E2E. [Phiếu](../evidence/FE-REL-FRONTEND-PUSH/2026-12-10-8e7429e/run-01.md).

Kết quả FE-REL-FRONTEND-PUSH10/12: source frontend5e4074c7 đã push và xác minh remote; snapshot FE/contract khớp integration application1195e56e (local).5checks worktree FE đạt; giữ full regression449pass/3fail/2skip và rerun riêng. Audit-E2E vẫn016a0a74; fast-forward/merge-tree/dry-run đạt; handoff/script dry-run có tại phiếu. Chưa push audit-E2E hoặc remote integration, chưa kích hoạt CD/nghiệm thu E2E. Biên bản được commit docs riêng, không đổi source.

## FE-REL-AUDIT-PR — 10/12/2026

Theo chỉ đạo mới trong chat, thực hiện push integration→PR audit-E2E→đợi CI/checks/review đạt→merge→theo dõi CD/AWS. Đang thực hiện; không bypass checks hoặc ghi nghiệm thu nghiệp vụ. [Phiếu](../evidence/FE-REL-AUDIT-PR/2026-12-10-0bf67466/run-01.md).

FE-REL-AUDIT-PR10/12: PR #24 đã merge1f117d62 sau CI #23 xanh (FE452pass/2skip, BE check/Docker pass). CD #4 xanh ở mức workflow: FE syncS3/invalidation và ECR image publish đạt; SSH EC2 skipped do thiếu4Secrets vàEC2_DEPLOY_PATH, chưa ghi BE AWS đã deploy. Đang chờ người vận hành chọn/cấu hình, vẫn theo dõi CI sau merge #24. [Báo cáo](../evidence/FE-REL-AUDIT-PR/2026-12-10-0bf67466/release-summary.md).

Chốt FE-REL-AUDIT-PR10/12 theo phản hồi user “Chốt FE và ECR; quản trị viên sẽ deploy EC2 riêng”: PR #24 merged1f117d62, CI #23 trước merge và #24 sau merge đều success; CD #4 success ở FE S3/CloudFront và ECR image sha-1f117d6. EC2 skipped, giao quản trị và không ghi đã deploy/health/migration/E2E AWS. Hoàn tất phạm vi thao tác PR/CI/CD FE-ECR đã chốt; các task nghiệp vụ và nghiệm thu giữ riêng. final-ci-cd.json/release-summary.md ghi bằng chứng cuối; biên bản sau merge còn local.

## FE-DEPLOY-LOGIN-CHECK — 10/12/2026

User hỏi cách đăng nhập và cung cấp https://d16vng0h5ovplr.cloudfront.net/login. Browser form username/password đúng; GET capabilities200 JSON và session401 Problem AUTH_SESSION_EXPIRED khi chưa đăng nhập. Hướng dẫn dùng account/password DB deploy, OTP theo kênh môi trường; chưa có credentials Cloud, không dùng helper QA local/OTP mẫu hoặc thử login. Không đổi code/BE/config. [Phiếu và probe](../evidence/FE-DEPLOY-LOGIN-CHECK/2026-12-10-f9e549f7/run-01.md).

## FE-01-01-LOGIN-MESSAGES — 12/12/2026

Task con FE-01-01: chỉnh form login dùng chung v1/v2 theo chat người dùng: chỉ hiện thông báo sai username/password, không code/mã hỗ trợ/thông báo phiên; bỏ nút kiểm tra lại phiên, giữ ghi chú đăng ký/recovery vắng mặt. Không đổi BE hoặc contract. Đang kiểm tra; UI kết quả chưa duyệt, chưa browser/API thật, task cha và GAP không tự đóng. [Phiếu chạy](../evidence/FE-01-01-LOGIN-MESSAGES/2026-12-12-f9e549f7/run-01.md).

Kết quả FE-01-01-LOGIN-MESSAGES: chờ review UI; AuthFlow 22/22 và lint/typecheck/API generated/format/build đạt. AuthPreview 2/3 ở budget mặc định 20s; rerun riêng với timeout60s đạt3/3, journey22.5s nên giữ vấn đề timing. Full suite/gate chưa xanh; chưa browser/API thật hoặc commit/push/merge. Phiếu và logs ở liên kết task phía trên.

## FE-REL-AUDIT-TO-MAIN — 12/12/2026

Theo chat người dùng, đưa audit-E2E sang main qua PR và kiểm tra trước merge. Remote main bea52f66 / audit1f117d62, phân kỳ14/53 commit. Giữ lịch sử main, không đưa chỉnh login dirty local vào PR này. Đang chuẩn bị; chưa merge/nghiệm thu UI/E2E. [Phiếu](../evidence/FE-REL-AUDIT-TO-MAIN/2026-12-12-f9e549f7/run-01.md).

FE-REL-AUDIT-TO-MAIN12/12: hoàn tất đồng bộ code nhánh qua PR #26, merge9c52b055 sau CI #26 success (changes/FE/BE/Docker đạt). Chỉ conflict tracker, giữ bằng chứng hai phía. Audit1f117d62 là ancestor của main, FE/BE source không diff; main giữ lịch sử riêng. PR #25 đã đóng vì được thay bằng #26. CI #27/CD #18 sau merge đang chạy khi ghi; chưa kết luận deploy/E2E. Chỉnh login local12/12 chưa nằm trong audit/main. [Kết quả và lệnh xác minh](../evidence/FE-REL-AUDIT-TO-MAIN/2026-12-12-f9e549f7/run-01.md).

### FE-05-01 — Chẩn đoán hạn mức hosted 12/12/2026

Theo yêu cầu chỉ giải thích, không sửa code: ảnh demo_customer_1 hiện hai effective fields chưa có thông tin, phù hợp với thiếu cấu hình hạn mức đang hiệu lực. Đã đối chiếu FE/BE/contract/default provisioning; chưa có response/DB hosted để kết luận chưa backfill hay cấu hình không còn hiệu lực. Không sửa ứng dụng/dữ liệu, không đóng task cha hoặc nghiệm thu integration. [Phiếu chẩn đoán](../evidence/FE-05-01-DIAGNOSIS/2026-12-12-f9e549f/run-01.md).

### FE-04-01-COMPLETED-HISTORY — 12/12/2026

Theo chat người dùng: lịch sử customer chỉ hiện thành công COMPLETED, không hiện FAILED/PENDING. Đã cố định status trong HistoryView v1/preview và URL điều hướng, lọc API trước phân trang; giữ detail/staff/API schema. Đang kiểm tra component và gates; chưa duyệt UI/browser/API hosted, không đóng FE-04-01 hoặc mốc tích hợp/merge. [Phiếu chạy](../evidence/FE-04-01-COMPLETED-HISTORY/2026-12-12-f9e549f7/run-01.md).

Kết quả FE-04-01-COMPLETED-HISTORY: lint/typecheck/API generated/format/build và diff-check đạt; tests liên quan khi chạy tách đạt adapter3/3, preview12/12, dashboard10/10. Lượt chung ban đầu19pass/6fail (timeout/receipt M5), rerun từng nhóm với maxWorkers1/testTimeout60s đạt; chưa coi full suite/default20s gate xanh. Chờ review UI/browser/API hosted; chưa deploy. Chi tiết lệnh/kết quả trong phiếu trên.

### FE-02-01-PROFILE-PHONE — 12/12/2026

Yêu cầu hiện số điện thoại đầy đủ trong hồ sơ customer. Điều tra source xong: BE trả phoneMasked, contract self hiện vẫn mask và DTO dùng chung staff. Mốc điều tra ban đầu chờ chốt field phone nullable chỉ self; đã được người dùng chốt tiếp trong DEC-SELF-FULL-NUMBERS-20261212 và chuyển triển khai tại FE-02-01-SELF-FULL-NUMBERS phía dưới. Không còn blocker phạm vi này; review/acceptance giữ riêng. [Phiếu và phương án](../evidence/FE-02-01-PROFILE-PHONE/2026-12-12-f9e549f7/run-01.md).

## FE-03-02-RECEIPT-UI — 12/12/2026

Theo chat người dùng12/12: màn thành công bỏ dòng Trạng thái, đổi nhãn completedAt thành “Thời gian hoàn thành giao dịch” (thiếu completedAt vẫn ghi Thời điểm tạo), đổi nút về form thành “Thực hiện giao dịch khác” với icon quay lại và box riêng. Review và receipt dùng TransferSummary.module.css: số tiền lớn trên nền nhẹ, nhãn trên/giá trị đậm bên dưới, phân cách từng trường, xuống dòng cho dữ liệu dài và mobile. Receipt chỉ dùng field server/reference/status khớp; số tài khoản vẫn masked, không dựng dữ liệu từ form. Review giữ recipient đã xác minh, nội dung và mục đích; nút xác nhận/sửa, OTP/retry/guard giữ nguyên. Chờ review UI, không thay nghiệm thu task cha/API thật. [Phiếu chạy](../evidence/FE-03-02-RECEIPT-UI/2026-12-12-f9e549f7/run-01.md).

Kết quả FE-03-02-RECEIPT-UI12/12: Chờ review UI/mock; lint/typecheck/build/format/diff đạt; component19/19 và Chrome MSW review→success→reset1440/768/360 đạt. [Phiếu và ảnh](../evidence/FE-03-02-RECEIPT-UI/2026-12-12-f9e549f7/run-01.md). Không đóng FE-03-01/02 hoặc nghiệm thu API thật.

## FE-REL-NEW-CODE-MAIN — 12/12/2026

Theo chat người dùng “push code mới lên nhánh main giúp tôi”: xuất bản các sửa login/history/transfer receipt và evidence có sẵn; giữ các thay đổi riêng của main. Đang kiểm tra trước PR/merge, không đóng task cha hoặc GAP phone. [Phiếu xuất bản](../evidence/FE-REL-NEW-CODE-MAIN/2026-12-12-f9e549f7/run-01.md).

Kết quả FE-REL-NEW-CODE-MAIN12/12: PR #27 merged main9e6692ef sau CI #30/run48963897257 success (FE pnpm check đạt, backend skipped đúng path). Local lint/type/API/format/build đạt; full suite tuần tự timeout20s đạt463pass/2skip; lượt pnpm check parallel ban đầu458pass/5fail/2skip giữ trong evidence. Đã fetch xác minh commit4ddaf17c là ancestor main và source FE khớp. Không đóng UI/API thật/GAP phone/task cha; receipt này còn local sau merge.

## FE-01-01-QUICK-LOGIN-UI — 12/12/2026

Theo ảnh/chat người dùng: thiết kế lựa chọn PIN/sinh trắc/FIDO thành box riêng với khoảng cách/phân cách, icon bảo mật, nền xanh nhẹ, nhãn hai dòng và mũi tên. Giữ native guard/username/pending/cooldown/contract. Đang kiểm browser và checks; chưa duyệt UI, không đóng FE-01-01/GAP-04, chưa commit/push. [Phiếu](../evidence/FE-01-01-QUICK-LOGIN-UI/2026-12-12-4ddaf17c/run-01.md).

Kết quả QUICK-LOGIN-UI12/12: Chờ review UI; lint/typecheck/format/API/build đạt, AuthFlow22/22 đạt. Chrome headless component harness1440/768/360 đạt khoảng cách60px, no overflow, keyboard/username/pending/capability checks; ảnh và giới hạn native test tại phiếu trên. Chưa commit/push, không đóng task cha/API thật.

## FE-03-01-OTP-UI — 12/12/2026

Áp dụng kiểu OTP login cho M5 challenge theo chat người dùng: shared CSS/input6–8 ô, card/icon/countdown/action, giữ canVerify/canResend/intent/key/body và purpose API riêng. Không đổi ngưỡng step-up/hard limit. Regression56/56 đạt; đang hoàn tất browser/docs, chờ review UI, chưa API thật/commit/push/merge. [Phiếu/ảnh](../evidence/FE-03-01-OTP-UI/2026-12-12-4ddaf17c/run-01.md).

Kết quả FE-03-01-OTP-UI12/12: Chờ review UI/mock; lint/type/API/format/build đạt,4file/56test đạt (AuthFlow22/cooldown14/dashboard10/controller10). Chrome MSW1440/768/360 đạt OTP sai/resend/đúng,6–8ô/Enter, không overflow/pageerror và giữ cùng key/body; desktop thêm expired/cancel đạt. Không kiểm BE thật/invariant, không đóng task cha/GAP hoặc push/merge; [phiếu và ảnh](../evidence/FE-03-01-OTP-UI/2026-12-12-4ddaf17c/run-01.md).

## FE-04-01-COLLAPSIBLE-FILTER — 12/12/2026

Theo chat người dùng: thêm Thu gọn/Mở rộng bộ lọc lịch sử customer (v1/preview); mặc định mở, giữ draft/filter/URL/query/COMPLETED khi ẩn. Checks lint/type/API/format/build đạt;15/15 regression tests và Chrome mock1440/768/360 đạt keyboard/hidden-tab/draft/query/no-refetch/no-overflow. Chờ review UI; chưa API hosted hoặc đóng task cha, chưa commit/push bản chỉnh mới. [Phiếu và ảnh](../evidence/FE-04-01-COLLAPSIBLE-FILTER/2026-12-12-4ddaf17c/run-01.md).

## FE-02-01-HEADER-SECURITY — 12/12/2026

Đã bỏ nút Bảo mật khỏi customer header theo ảnh/chat người dùng, giữ mục menu và Đăng xuất. Lint/type/format/build đạt; Chrome MSW1440/768/360 xác nhận menu mở được workspace, header không còn nút trùng, logout hiện và không overflow/pageerror. Chờ review UI, không đổi API/quyền hoặc đóng task cha; chưa commit/push. [Phiếu/ảnh](../evidence/FE-02-01-HEADER-SECURITY/2026-12-12-4ddaf17c/run-01.md).

## FE-02-01-SELF-FULL-NUMBERS — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage. Người dùng đã chốt toàn bộ đề xuất, thay blocker PROFILE-PHONE về phạm vi. Đã đồng bộ common07/security/modules/SRS/OpenAPI1.10.0 và implementation owner HTTP DTO/FE/mock; đang kiểm tra ownership/foreign/staff/crypto/no-store và hồi quy. Chưa BE/BA/Security sign-off, API hosted/UI acceptance/task cha chưa đóng; không commit/push/merge/deploy. [Phiếu](../evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md).

Kết quả SELF-FULL-NUMBERS12/12: implementation theo chốt đã có; BE local PostgreSQL/HTTP/architecture/unit86/86 đạt, FE targeted56/56 và lint/type/API/format/build đạt. Browser MSW1440/768/360 kiểm full self/null/zero đầu/nguồn tiền/filter và masked counterpart/email/storage/URL đạt. Self-only response fields mới, staff giữ masked, không migration. Full FE lượt rộng còn lỗi timeout/selector và đã dừng, không ghi full gate xanh. Chờ review UI/owner và hosted API/browser trên deployment mới, task cha/GAP khác không đóng; chưa commit/push/merge. [Phiếu và artifacts](../evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md).

## FE-REL-SELF-NUMBERS-CLOUD — 12/12/2026

Theo yêu cầu push main và theo dõi cloud: xuất bản quick login/transfer OTP/history filter/header/self phone-STK cùng contract/docs/evidence; chờ full CI FE/BE/Docker trước merge, theo dõi CD hiện có và ghi rõ EC2 nếu skipped. Không đóng task cha/owner/human UAT từ thao tác release. [Phiếu](../evidence/FE-REL-SELF-NUMBERS-CLOUD/2026-12-12-4ddaf17c/run-01.md).

Kết quả release12/12: PR #28 đã merge main d43fa690; CI PR #32 và CI main #33 success cả FE/BE/Docker, CD #21 success. FE CloudFront đã phục vụ root asset mới; BE ECR sha-d43fa69 đã publish. SSH EC2 skipped vì thiếu cấu hình, quản trị triển khai riêng theo chốt hiện hành. Chưa xác minh runtime BE mới/hosted flow hoặc nghiệm thu task cha. [Biên bản cuối](../evidence/FE-REL-SELF-NUMBERS-CLOUD/2026-12-12-4ddaf17c/release-summary.md) bổ sung local sau merge, chưa push receipt-only.

## FE-04-01-TX-READABILITY — 12/12/2026

Theo chat/ảnh người dùng: customer detail bỏ trạng thái/dòng chiều, đổi nhãn thời gian, bố cục amount/time/detail dễ đọc. Dùng shared +xanh/−đỏ theo CREDIT/DEBIT ở history/home/staff; INTERNAL trung tính. Shared back controls có icon/nền xanh, giữ flow. Đang kiểm tra UI/mock; không đổi BE/contract hoặc đóng task cha. [Phiếu](../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

Kết quả TX-READABILITY12/12: Chờ review UI/mock; full FE65file/464test pass,2live opt-in skip,0fail; lint/type/API/format/build đạt. Chrome1440/768/360 đạt signed amount/color, INTERNAL neutral, detail groups/time/no status-direction, back icon/background/keyboard/filter preservation và text/money dài. Detail browser dùng fetch stub đúng contract vì UIUXPreview chưa có handler v1 detail; không hosted API acceptance hoặc đóng task cha. Source/docs/evidence dirty, chưa commit/push/merge mới. [Phiếu/ảnh](../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).

## FE-08-01-ROLE-LAYOUT — 12/12/2026

Task con FE-08-01 theo yêu cầu chat/ảnh: thiết kế form quản trị vai trò thoáng hơn, có phân cấp. Ba fieldset đánh số, select rộng đều, thao tác/vai trò hai cột, textarea4hàng/count, summary và footer CTA; responsive xếp dọc. Giữ contract/permission/validation/cursor/OTP/controller. Browser dữ liệu tổng hợp1440/768/360 không tràn ngang, review CHECKER mở đúng, không có request ghi; targeted4/4 đạt. Checks chung đang hoàn tất, chờ review UI; không đóng task cha/GAP/integration hoặc merge. [Phiếu/ảnh](../evidence/FE-08-01-ROLE-LAYOUT/2026-12-12-31798035/run-01.md).

Kết quả ROLE-LAYOUT12/12: targeted RoleDirectory4/4 và browser1440/768/360 đạt, review CHECKER mở đúng, không request ghi; lint/typecheck/API/format/build đạt (build có warning chunk lớn). Full regression dừng sau file customer dashboard có3timeout20s, chưa xanh/chưa chạy hết suite; không tăng timeout hoặc sửa ca ngoài phạm vi. Đã triển khai, chờ review UI; không API thật/commit/push/merge. Chi tiết/ảnh/log trong phiếu trên.

## FE-08-RBAC-REVIEW — 13/12/2026

Đọc source/docs theo câu hỏi về maker/checker/Auditor: các gate đã xem phù hợp common07, CHECKER là privilege và phân tách maker/checker theo approval; chung shell không đồng nghĩa chung danh tính. Đề xuất làm rõ roles/CHECKER ở header, phân vùng tạo/theo dõi/duyệt và Auditor read/export. Chưa triển khai hoặc được duyệt policy mới; không runtime tests, không đóng GAP/task cha. [Phiếu review](../evidence/FE-08-RBAC-REVIEW/2026-12-13-31798035/run-01.md).


## FE-STAFF-RESPONSIBILITIES — 13/12/2026

Theo quyết định trong chat sau FE-08-RBAC-REVIEW, đã triển khai nhãn vai trò và CHECKER, tách tạo/theo dõi/duyệt, ưu tiên kiểm toán cho Auditor, giải thích trạng thái chỉ đọc. Chromium tổng hợp đã kiểm tra menu, URL trực tiếp, maker khác checker/đích và 8 ảnh ở 360/768/1440. Lint, typecheck, API, format, build đạt. Hồi quy 466 đạt, 4 lỗi và 2 bỏ qua. Cả 4 ca đạt khi chạy riêng, chưa có lượt tổng đạt toàn bộ. Chờ review UI, chưa nghiệm thu BE, không đóng FE-05-02, FE-07-01, FE-08-01, GAP-07 hoặc merge. [Phiếu và kết quả](../evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/run-01.md).

## FE-STAFF-VI — 13/12/2026

Đã Việt hóa và sắp xếp lại năm danh sách nhân viên v1, đồng bộ bộ lọc, chi tiết và xác nhận liên quan. Giữ mã hợp đồng, quyền và phân tách người đề xuất với người duyệt. Chromium dữ liệu tổng hợp đạt 15/15 ở 360, 768 và 1440 px. Lint, kiểu dữ liệu, OpenAPI, định dạng và bản dựng đạt. Lượt tuần tự 96/97, các ca lỗi đã đạt khi kiểm tra lại theo nhóm. Chưa chạy toàn bộ kiểm thử FE. Chờ review UI, không đóng FE-04-01-STAFF-LOOKUP, FE-05-02, FE-06-01/02, FE-07-01, FE-08-01 hay GAP. Chưa nghiệm thu BE hoặc merge. [Phiếu chạy và ảnh](../evidence/FE-STAFF-VI/2026-12-13-31798035/run-01.md).


## FE-02-01-ACCOUNT-VISIBILITY — 13/12/2026

Theo chat, che toàn bộ số tài khoản chính chủ v1 mặc định, bấm mắt để xem, đồng bộ số và số dư trong Thông tin tài khoản. Hồ sơ luôn hiển thị theo dữ liệu được cấp. Bỏ nút về khu vực làm việc trong Bảo mật của khách hàng. Đã kiểm tra Chromium MSW 1440/768/360, thay đổi bộ chọn và điều hướng. Lượt tuần tự 19/21, 5/5 ca chạy lại đạt, gồm hai ca hết thời gian. TypeScript, lint, API, định dạng và build đạt. Chờ duyệt UI, chưa xác nhận tích hợp hay đóng task cha. [Phiếu và ảnh](../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

## FE-REL-UI-MAIN — 13/12/2026

Người dùng yêu cầu push main sau các điều chỉnh giao diện. Bản xuất bản gồm các thay đổi FE, tài liệu và kiểm tra nêu trên. Chưa đóng task cha hoặc xác nhận môi trường thật. [Phiếu trước khi push](../evidence/FE-REL-UI-MAIN/2026-12-13-31798035/run-01.md).

## FE-REL-V1-AI-ADVISORY / FE-03-01 — 14/12/2026

Khôi phục cấu hình CD cho cảnh báo v4, phân biệt thiếu số dư và vượt hạn mức sau PIN. Chrome + Spring + PostgreSQL QA đạt C1–C5, burst, ba giao dịch 15 triệu qua PIN và OTP. Một lượt SystemOne hosted thành công với kết quả không cảnh báo. Đang kiểm chứng triển khai, chưa nghiệm thu FE-TEST-03. [Phiếu, ảnh và đối chiếu](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-14-5c4e302d/run-01.md).

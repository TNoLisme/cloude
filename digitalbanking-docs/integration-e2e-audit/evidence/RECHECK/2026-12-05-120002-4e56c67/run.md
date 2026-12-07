# Kiểm tra lại E2E trên nhánh audit-E2E

**Kết luận: chưa đủ điều kiện nghiệm thu (NO-GO).** Gate FE/BE đạt; 15/16 kịch bản browser/API đạt sau khi đồng bộ đúng response trong bản sao QA của ca Audit. Bốn POST Admin bị từ chối vẫn thiếu audit C3 bền vững. Các yêu cầu Must còn mở không được chuyển thành Pass.

## Bản chạy và phạm vi

- Ngày bắt đầu 05/12/2026 12:00, kết thúc 2026-12-05T12:41:22.468141+07:00, múi giờ Asia/Ho_Chi_Minh. Source FE/BE: `4e56c6790b5bbbcbb094f1214f13208bc7ceb1b5`. Worktree `cloude-audit-E2E`; worktree `cloude`/`dev2` giữ nguyên.
- [Baseline/toolchain](baseline.json): JDK 21, Node 22.19.0, pnpm 10.34.9, Playwright 1.62.1, Chrome 158.0.8127.108, PostgreSQL 16. API v1, Vite API mode, MSW tắt, actor/DB/SMS tổng hợp riêng từng scenario. Kiểm PID listener Vite trong mỗi manifest.
- [Đối chiếu nguồn](application-comparison.json): 745 input ứng dụng/build khớp VP-25 baseline `07112ff`, không thêm/xóa/đổi byte. JAR được build lại và hash riêng theo từng runtime; không coi các bản JAR build ở hai thời điểm là byte-identical. C3 đã tái lập trên JAR cuối `0d78353970ae3c99ae349ed3a120e4bacd34ca1361c105c29ff396bea2a233e2`.
- Nguồn kỳ vọng: BRD/SRS, Test plan, Security, Modules contract, OpenAPI và [RUNBOOK](../../../RUNBOOK.md). [Ma trận 53 FR/34 AC](../../VP-25/2026-12-05-003539-07112ff/acceptance-matrix.md) và [FET/NFR/SEC/D1–D5](../../VP-25/2026-12-05-003539-07112ff/quality-matrix.md) là ma trận đầy đủ của VP-25; kết quả cũ giữ nguyên theo revision và mức chứng minh.
- Đây là audit, không sửa mã ứng dụng, schema hoặc contract. Bản sao QA tạm dùng để chẩn đoán/chờ đúng query; patch được lưu để review. Không commit/push/merge/phát hành hoặc ghi nhận human sign-off.

## Gate và kiểm chứng mới

| Kiểm | Kết quả | Bằng chứng |
|---|---|---|
| FE `corepack pnpm check` | exit 0, 45 files/272 tests; lint/typecheck/API drift/format/build đạt; còn cảnh báo bundle >500 kB | [Invocation](frontend/invocation.json), [Kết quả](frontend/result-lines.json) |
| BE `check --rerun-tasks --offline`, max-workers=1 | exit 0, 2470/2470, 217 suites, 0 fail/skip; architecture và JaCoCo chạy | [Summary/JUnit](backend-rerun/summary.json) |
| Coverage BE | Line 90,349%; branch 73,828%; hai chỉ số khác nhau | [Counters](backend-rerun/coverage.json) |
| Browser/API | 15 PASS, 1 FAIL; Audit PASS dùng private QA wait đúng query, giữ mọi assertion | [Kết quả tổng hợp](results.json) |
| Probe worker batch 50 | 40 SENT, 10 FAILED chưa gọi gateway; gateway double khỏe chậm 4s | [Probe](slow-notification/result.json), [Giới hạn phạm vi](notification-scope-review.json) |

| Kịch bản | Trạng thái lượt đủ điều kiện cuối | Bằng chứng |
|---|---|---|
| Chuyển tiền và đối soát hai phía | PASS | [Manifest](journeys/journeys.json) |
| OTP/resend/logout đa tab và offline | PASS | [Manifest](journeys/journeys.json) |
| Viewport đã tải dữ liệu | PASS | [Manifest](journeys/journeys.json) |
| Step-up, double click, lost-response/replay, reload | PASS | [Manifest](journeys-rerun/journeys.json) |
| Hạn mức sau cutover | PASS | [Manifest](journeys/journeys.json) |
| Maker–checker hạn mức | PASS | [Manifest](journeys/journeys.json) |
| Tra cứu và phạm vi staff | PASS | [Manifest](journeys/journeys.json) |
| Maker–checker vai trò | PASS | [Manifest](journeys-rerun/journeys.json) |
| Ngưỡng Fraud 50M | PASS | [Manifest](journeys-rerun/journeys.json) |
| Quyết định review cờ | PASS | [Manifest](journeys-rerun/journeys.json) |
| Nhánh audit từ chối đã hỗ trợ | PASS | [Manifest](journeys-rerun/journeys.json) |
| Audit filter/detail/export/C2/quota | PASS (QA wait riêng) | [Manifest](audit-synchronized/journeys.json) |
| SMS mô phỏng và lỗi/retry | PASS | [Manifest](journeys-rerun/journeys.json) |
| Hợp đồng API thật | PASS | [Manifest](journeys-rerun/journeys.json) |
| Khóa đăng nhập | PASS | [Manifest](journeys-rerun/journeys.json) |
| POST Admin phải ghi C3 | FAIL | [Manifest](journeys-rerun/journeys.json) |

Các luồng đọc, OTP, chuyển own/intra-bank, replay, limit/role approvals, Fraud và SMS nêu trên đã chạy qua ứng dụng thật. Chuyển tiền có đối soát số dư, ledger, idempotency, usage/reservation, Audit và outbox trong các snapshot tương ứng. `VITE_QA_ROLE_EXACT_ID=true` chỉ cấp entry staff cho QA; không chứng minh nguồn target production hoặc provisioning.

## Phát hiện và mức ảnh hưởng

### R25-01 — High: POST Admin bị từ chối không có C3

[Bằng chứng JAR cuối](admin-current-artifact/result.json): CUSTOMER POST `/admin/limits`, `/admin/roles`; OPERATIONS không CHECKER POST `/admin/limits/999999999/approve`, `/admin/roles/999999999/approve` đều trả 403/AUTH_FORBIDDEN, nhưng mỗi correlation có 0 audit row. GET `/admin/approvals` đối chứng có đúng một SECURITY_ACCESS_DENIED/REJECTED. Phân quyền chặn được request; lỗ hổng nằm ở truy vết từ chối.

Nguyên nhân tại [SecurityAccessDeniedAuditor.java:160](../../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/common/config/SecurityAccessDeniedAuditor.java): `durableTarget` với POST chỉ nhận Fraud review, trả null cho POST Admin nên không publish sự kiện ghi C3. Owner Common/Audit/Admin + Security, mở lại VP-18. Bổ sung mapping và test bốn vector/control; vẫn giữ quyết định từ chối và fallback log/metric nếu C3 writer lỗi. Ảnh hưởng AC-024, SEC-CHK-05, NFR-023 và gate D4/sensitive-action audit.

### R25-02 — Lỗi API worker batch; scheduled caller đã tránh multi-row claim

Probe trên PostgreSQL thật và worker/repository production tái lập 10/50 FAILED trước khi gửi. Claim cả batch tăng retry_count cho các row đang chờ; lease hết trước lượt gửi, rồi tiêu hao attempt qua các vòng claim.

**Giới hạn quan trọng:** [OutboxPoller](../../../../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/configuration/NotificationConfiguration.java) hiện gọi `worker.processBatch(1)` trong vòng lặp. Do đó probe gọi trực tiếp `processBatch(50)` chứng minh lỗi API batch, **không chứng minh scheduled SMS mặc định đang mất 10/50 thông báo**. Browser/API Notification hiện đã đạt. Owner Notification/VP-20 cần chốt phạm vi hỗ trợ của API batch; giữ fencing và kiểm gateway chậm/timeout/restart. Không dùng probe double như bằng chứng E2E HTTP gateway.

### QA-AUD-01 — Runner Audit bắt nhầm response cũ

Hai lượt riêng fail ở `vp19/browser.mjs:174`: 1 dòng thay vì 2. [Diagnostic](audit-diagnostic/audit/observations/filter-diagnostic.json) chứng minh response bị bắt vẫn có `action=TRANSFER_COMPLETED`, trong khi URL và draft đã bỏ action; DB có đủ CREATED và COMPLETED cùng actor/correlation. `waitForResponse` của runner chỉ so pathname nên bắt response cũ từ reload.

[Patch QA tạm](audit-synchronized-private-runner.patch) thêm quan sát read-only và so query với bốn trường đang áp dụng, giữ nguyên assertion 2 dòng và toàn bộ export/C2/quota. [Provenance](audit-synchronization-provenance.json). Lượt [đúng query](audit-synchronized/audit/observations/result.json) đạt 2 dòng, CSV/JSONL/file hash/AUDIT_EXPORTED, 413, 429, lỗi C2 500 và scope. Runner repository chưa được sửa; bàn giao QA/VP-19/25 để áp dụng/review patch. Đây là lỗi đồng bộ kiểm thử, không phải bằng chứng mất audit trong ứng dụng.

## Yêu cầu/chức năng còn thiếu hoặc chưa chốt

Nguồn và owner chi tiết tại [VP-23A–G](../../../vu%20phuong/tasks/VP-23-followups.md) và ma trận VP-25, source ứng dụng không đổi:

| Phần còn mở | Trạng thái/điều kiện mở lại |
|---|---|
| Passcode/FIDO trusted-device (FR-002/003 Must) | Thiếu enrollment/proof/RP/origin/UI; cần Identity/FE/BA/Security chốt và kiểm positive/revoke/fallback |
| Retention/archival/legal hold (FR-053 Must) | Runtime/chính sách archive/hold/checkpoint/anchor chưa đủ; cần Audit/DB/Security/DevOps |
| Default CUSTOMER 5M/lệnh–20M/ngày và backfill | Thiếu lifecycle caller/authority/provenance; QA seed và maker–checker fixture không đóng provisioning production |
| Account status transition + C2 | Thiếu lifecycle/caller/authority theo VP-23D |
| Scope hồ sơ Auditor/search, nguồn staff target | Contract/authority còn mở; exact-ID QA không thay chức năng production |
| Anonymous audit entityId, CCCD schema | Quyết định trước giữ mở cho owner; không đổi format audit hay thêm schema trong lượt này |
| Inbox/kênh ngoài SMS, unusual Fraud, native zoom/focus | Chưa đủ kiểm chứng/phạm vi; không tự defer yêu cầu Must hoặc coi CSS zoom là native zoom |

## Lượt đỏ, hạ tầng và mức bằng chứng

- Docker VM đầy 100%, khoảng 20 MB trống: 9 scenario chưa chạy tới nghiệp vụ vì PostgreSQL unhealthy. BE đầu tiên được dừng (exit 143); collector từ chối JUnit cũ. [Infrastructure](infrastructure-failure.json), [BE gián đoạn](backend/interruption-summary.json). Không tính các lỗi môi trường này là lỗi chức năng hoặc test pass.
- Người dùng cho phép dọn build cache không dùng. `docker builder prune --all --force --filter until=24h` exit 0, Docker báo thu hồi 17,1 GB; VM sau đó còn khoảng 9,7 GB. Giữ image/container/volume. [Cleanup được duyệt](docker-cache-cleanup.json). Lượt BE đầy đủ sau cleanup mới là gate cuối.
- Transfer đầu tiên dừng do click timeout sau 17 assertion; rerun giữ nguyên runner/oracle đạt 22/22. [Cả hai kết quả](transfer-rerun-analysis.json). Chưa xác định nguyên nhân lần timeout, không gọi đó là bug ứng dụng đã được sửa.
- Một lượt audit bị treo ở browser.newContext và hết timeout 480s; cleanup đúng process/stack QA. [Tool failure](audit-retry-tool-failure.json). Giữ cả các lượt Fail; chỉ lượt đồng bộ query đúng mới xác nhận luồng Audit đạt.
- SIGKILL hai JVM, HTTPS/DR và D5 20 RPS/600s là **bằng chứng VP-25 trước đó, không chạy lại trong RECHECK**. [Danh mục/hash](historical-evidence.json), [kiểm lại tính nhất quán gói cũ](previous-package-revalidation.json). 745 input khớp không biến kết quả cũ thành một lượt chạy mới.
- AI/cloud chưa có runtime/endpoint được giao để kiểm trong lượt này. SRS hiện loại ML/AI fraud scoring khỏi MVP; Fraud ở đây là rule-based. QA local và demo HTTPS cũ không chứng minh triển khai cloud/AI hiện tại đã hoạt động.

## Bàn giao

Ưu tiên sửa High C3 ở VP-18, áp dụng/review patch đồng bộ QA Audit, rồi chốt các Must còn mở theo owner. Worker batch cần xử lý đúng phạm vi caller. Sau thay đổi ứng dụng phải kiểm lại vector gốc và gate phù hợp. Báo cáo audit này hoàn tất; sản phẩm vẫn NO-GO. Chưa có phê duyệt UI/Security/BA hoặc phát hành trong chat này.

Kiểm chứng gói bàn giao: [liên kết/nguồn](validation.json), [so khớp secret QA](secret-scan.json), [cleanup đúng project](cleanup-validation.json), [hash artifact](artifact-manifest.json). Các phép kiểm này không chuyển product NO-GO thành Pass.

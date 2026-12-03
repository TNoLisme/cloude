# Kế hoạch kiểm tra nghiệp vụ trong một tuần

| Thuộc tính | Giá trị |
|---|---|
| Ngày lập | 03/12/2026, Asia/Ho_Chi_Minh |
| Baseline | `audit-E2E@bdee2c9d2a06868bf8ed817a38d4382f283d3a70`, FE/BE `/api/v1` |
| Phạm vi | Toàn bộ nghiệp vụ MVP qua FE, API và BE; ưu tiên Transfer, Ledger, Limit |
| Trạng thái | Phương án thực thi; chưa phải kết quả nghiệm thu |
| Bằng chứng chuẩn bị | [Kiểm tra mới ngày 03/12](<../evidence/preparation-2026-12-03-bdee2c9/run.md>) |

Tuần này dùng lại [TASKS](<../TASKS.md>), [TRACEABILITY](<../TRACEABILITY.md>) và báo cáo nhóm 00–08. Mục tiêu là kiểm phủ nghiệp vụ, sửa hoặc giao xử lý các lỗi trọng yếu và có kết luận dựa trên bằng chứng. Những luồng ghi staff còn thiếu cần người phụ trách FE làm song song; một người vừa xây toàn bộ phần thiếu vừa audit sâu luồng tiền trong bảy ngày có nguy cơ không đạt nghiệm thu.


[Bộ task triển khai VP-01–VP-25](README.md) chia kế hoạch thành từng đầu việc có nguồn, phụ thuộc, tiêu chí hoàn thành và evidence; dùng bảng task để giao việc và cập nhật tiến độ.

## 1. Kết luận từ baseline

- Source FE/BE giữa `c1092cc` và `bdee2c9` không đổi. Báo cáo 29–30/11 còn dùng được để lập backlog, nhưng phải kiểm lại trên revision sửa.
- [Nhóm 03](<../evidence/group-03/2026-11-29-2310-c1092cc/run.md>) có 13 Pass và 2 Fail cùng một lỗi biên nhận FE thiếu thời điểm và tài khoản nguồn/đích đã che; không phải hai lỗi hạch toán. D1–D3 đã có bằng chứng PostgreSQL. Hai vector stress từng timeout đã đạt một lượt; cần chạy lặp trước nghiệm thu.
- Các vấn đề xuyên suốt cần ưu tiên: OTP resend 429 khóa nhầm verify; logout đa tab chưa thu hồi phiên; audit bền cho login/lockout/C3 còn thiếu; gate maker–checker dừng ở fixture migration.
- Staff đọc đã kết nối API, nhưng tạo/duyệt hạn mức, role/privilege và review fraud còn thiếu thao tác FE. D5 và HTTPS/DR chưa có gói bằng chứng nghiệm thu.

## 2. Phân công và giới hạn thời gian

Người điều hành giữ quyền quyết định nghiệp vụ và tập trung khoảng 60% thời gian kỹ thuật vào Transfer/Ledger/Limit: authoritative check, transaction, concurrency, rollback, recovery, hạn mức và đối soát. Phần còn lại dành cho luồng liên module và kết luận toàn dự án.

| Luồng việc | Người cần phụ trách | Đầu ra |
|---|---|---|
| Transfer/Ledger/Limit | Bạn, phối hợp BE provider liên quan | Bằng chứng D1–D3, limits/cutover/default, đối soát dữ liệu và quyết định luồng tiền |
| Session/OTP và staff UI còn thiếu | FE owner, phối hợp Identity/Admin/Fraud | Browser thực hiện được thao tác; test hồi quy và cập nhật design/feature |
| Audit bền và bảo mật | BE Identity/Common/Audit, phối hợp bạn ở Limit | Ma trận sự kiện C1/C2/C3; fail-closed và phân quyền có bằng chứng |
| Runner, tải, môi trường | QA/DevOps hoặc người được giao | QA tái lập, browser runner, D5, HTTPS/backup/restore |

Nếu chỉ có một người, vẫn audit đủ nhóm, nhưng ưu tiên sửa lỗi luồng tiền/phiên/audit và ghi rõ phần thiếu tính năng là Fail hoặc Blocked. Không tự hoãn Must để kịp lịch. Chốt vào cuối ngày 1 những ai thực sự nhận các luồng việc trên.

## 3. Lịch bảy ngày

Mỗi ngày dành khoảng 5 giờ kiểm tra/sửa trọng tâm, 2 giờ chạy lại và 1 giờ đối soát/evidence. Ngày 6 dành đủ cửa sổ tải; ngày 7 là vùng đệm và nghiệm thu, không xếp phát triển tính năng lớn.

| Ngày | Công việc chính | Việc song song | Điều kiện kết thúc ngày |
|---|---|---|---|
| **1 — Ghim bản và gỡ cản kiểm thử** | ENV/SCOPE, dựng QA riêng, toolchain, chạy baseline, điều tra fixture V25/V26; đọc backlog trùng. Chốt policy và danh sách scope chưa rõ | Chuẩn bị runner browser có thể lưu vào repo; runner tải, dữ liệu 50–100 customer, origin/cookie và account balance | Có revision/config/seed, owner mỗi lỗi; red tests phân loại; D5 đủ đầu vào hoặc ghi chính xác thiếu gì |
| **2 — Transfer từ browser tới sổ cái** | Chuyển cùng chủ/khác chủ; amount/scale/balance/ownership/status; receipt; OTP 428→verify→cùng intent; kiểm biên OTP đơn lệnh và tổng ngày | FE sửa resend/biên nhận; Identity/Common xử lý phiên đa tab theo contract | Mỗi ca tiền có UI/API/DB; 428 không tạo transfer/idempotency/reservation; COMPLETED có đúng cặp ledger và usage |
| **3 — Đồng thời, lỗi và phục hồi** | D1/D2/D3: tranh số dư/hạn mức, hai chiều, cùng key; mất response sau commit; audit/outbox/credit failure; commit chưa rõ; fencing | Chạy stress có barrier và connection độc lập 5–10 vòng; kill/restart tiến trình QA, chờ recovery scheduler tự chạy | Không trừ hai lần/âm tiền; FAILED không có money effects; proof thiếu giữ thực trạng và alert; tự phục hồi có log/evidence |
| **4 — Limit và ledger xuyên approval** | Cấp CUSTOMER default có provenance; CUSTOMER/ACCOUNT, biên ngày; maker→checker→cutover→transfer dùng hạn mức mới; reject/stale/replay; đối soát usage và ledger | FE owner nối proposal/decision; BE cấu hình trần và fail-closed, không sửa migration cũ | Trước/sau cutover đúng config; không mất counter; maker khác checker; cùng TX approval/apply/audit; default 5M/20M thực sự đọc và enforce |
| **5 — Kiểm phủ các luồng còn lại** | Customer/account/history; staff lookup; role/privilege và revoke session; fraud review; audit filter/detail/export; notification outage/retry | Tái kiểm nhóm 01/02/04/05/06/07/08 trên revision hiện tại; gom C3 theo endpoint | Mọi luồng trong ma trận có kết quả; feature thiếu được ghi rõ; role sai bị chặn; review/notification không làm thay tiền đã commit |
| **6 — Tải, bảo mật và triển khai** | D5 transfer-target và mixed workload; D4/SEC-CHK; HTTPS/cookie/CORS/CSRF; backup/restore nếu có môi trường | Theo dõi lock/pool/audit chain; đối soát sau tải; sửa nguyên nhân và chạy lại đúng phạm vi nếu fail | Đạt ngưỡng D5 hoặc có kết luận Fail/Blocked; có DB/audit evidence, không chỉ biểu đồ latency; deployment gaps không bị đóng bằng QA HTTP |
| **7 — Hồi quy và quyết định** | Ghim revision nghiệm thu, chạy gates và critical journeys; chạy lại toàn bộ Fail đã sửa; rà traceability và evidence | Review độc lập, thu gọn defect list, hướng dẫn tái lập và demo D1–D5 | Báo cáo E2E-REL-03 có Pass/Fail/Blocked/Chưa chạy/Hoãn hợp lệ; quyết định nghiệm thu theo từng phạm vi |

## 4. Backlog xử lý trước

Ưu tiên dưới đây là thứ tự làm việc, không thay mức Severity trong [Test plan §9](<../../docs-common/09. Test plan.md>). Bất kỳ lỗi tiền/quyền nghiêm trọng mới xuất hiện đều lên đầu và chặn phạm vi.

| Thứ tự | Việc | Căn cứ | Tiêu chí kiểm lại |
|---|---|---|---|
| 1 | Fixture maker–checker đòi V25 trong DB V26 | [Nhóm 00](<../evidence/group-00/2026-11-29-2202-c1092cc/run.md>), kiểm mới 03/12 | Sửa fixture dựa trên migration đã duyệt; chạy lại nguyên suite để kiểm hành vi, không coi lỗi setup là lỗi money |
| 2 | OTP resend 429 và logout đa tab | [Nhóm 01](<../evidence/group-01/2026-11-29-2227-c1092cc/run.md>), [08](<../evidence/group-08/2026-11-30-1055-c1092cc/run.md>) | Cooldown resend không khóa verify còn hiệu lực; logout server-confirmed khiến cả hai tab nhận 401; kiểm mutation sau tab khác bootstrap |
| 3 | Thiếu audit bền AUTH và C3 nhiều endpoint | Nhóm 01/02/04/06/07 | Một ma trận correlation→event cho login/lockout/limits/approval/fraud/audit; lỗi C1/C2 rollback, C3 fallback đúng policy |
| 4 | Default Limit, trần policy và FE maker–checker | [Nhóm 02](<../evidence/group-02/2026-11-29-2249-c1092cc/run.md>), [05](<../evidence/group-05/2026-11-29-2338-c1092cc/run.md>) | Default được provision thật; trần 50M/100M; thiếu trần chặn ghi; thao tác browser đủ proposal/approve/reject/cutover |
| 5 | Stress T2 và recovery triển khai | Nhóm 03, M5 run-06, BE-INT-10 | 5–10 vòng giữ nguyên assertion; restart tiến trình và scheduler tự chạy; không chỉ gọi trực tiếp job trong test |
| 6 | Receipt, staff lookup, role/privilege, review fraud và audit UI thiếu dữ liệu | Nhóm 03/04/05/06/07 | Chạy lại entry point thật, direct URL, role sai, reload; từng feature có browser và API thực |
| 7 | Log lần gửi SMS lỗi, contract 404/header correlation/OpenAPI runtime drift | Nhóm 02/07/08 và nhóm 00 | Có sự kiện lỗi đã lọc cùng trace; một correlation header hợp lệ; status/schema công bố khớp runtime |
| 8 | D5, retention/legal hold, trusted device, HTTPS/DR | Nhóm 00/01/07 | Giao owner và đầu vào từ ngày 1; giữ Must chưa đạt mở, ngoại lệ chỉ khi được chấp thuận rõ |

Không cộng số ca Fail để suy số defect: hai receipt Fail là một defect; resend lặp ở nhóm 01 và 08; C3 có nhiều endpoint cần kiểm riêng nhưng nên cùng luồng xử lý nguyên nhân.

## 5. Ma trận bao phủ toàn dự án

| Nhóm | Nghiệp vụ bắt buộc đối chiếu | Bằng chứng có thẩm quyền |
|---|---|---|
| 01 Identity | Login/MFA, sai/hết hạn/khóa/resend, idle/absolute expiry, logout, đa tab, device/fallback | Browser+HTTP+session/challenge/audit; FET-01/02/13 |
| 02 Customer/Account/History | Số dư/profile che, ownership, read-only history, lọc/phân trang/mốc UTC, limits remaining | Browser+API và snapshot không đổi khi đọc; FET-03/08/09 |
| 03 Transfer/Ledger | Resolve, T0/T1/T2/T3, OTP/binding, duplicate/replay/conflict, unknown/recovery/fencing | Browser+API+PostgreSQL, D1–D3, FET-04–07 |
| 04 Staff read | Customer/account/transaction/approval lookup, phạm vi theo role, direct URL | Browser+API+C3 deny; FET-10/13 |
| 05 Limit/Admin | Default, override, usage, hiệu lực, maker–checker, role/CHECKER, stale/replay và revoke phiên | Browser+API+config/approval/usage/session/audit; FET-09/12 |
| 06 Fraud | Biên rule/value/frequency, fail-open engine/fail-closed audit, ALLOW/BLOCK/ESCALATE/CLOSE | Rule tests+Transfer QA+browser+flags/audit; tiền không đổi sau review |
| 07 Audit/Data | Correlation/filter/detail/export, hash, append-only, masking, retention/legal hold | Browser+file thật+hash/C2 và suite DB/job; FET-11, D4 |
| 08 Notification | OTP đúng actor, outbox terminal, lỗi gateway/retry/lease/exhaustion | Mailbox QA+outbox+log/metric+snapshot money |
| 00 Release | Contract/Flyway, gates, responsive/deep link, tải, HTTPS/DR | CI/build, browser 360/768/1440, D5, restore drill; FET-14/15 |

[TRACEABILITY](<../TRACEABILITY.md>) là coverage dự kiến. Mỗi dòng Must cần kết quả và link evidence theo revision; test API không thay Pass của một thao tác FE chưa tồn tại.

## 6. Các ca tiền không được bỏ

1. **T0/OTP:** 9.999.999,99 / 10.000.000,00 / 10.000.000,01; tổng dự kiến đúng 20M và vượt 20M một đơn vị nhỏ nhất; đa tài khoản cùng customer; binding actor/key/body; proof hết hạn/dùng lại. Fixture phải có hạn mức hợp lệ cho ca đang xét.
2. **T1/idempotency:** cùng key/cùng body 10 request đồng thời; khác body/actor; 409 in-progress; replay terminal 201/422; mất response sau commit rồi retry đúng key/body; không tự tạo key mới khi chưa rõ kết quả.
3. **T2/ledger:** 20 executor với số dư chỉ đủ một phần hoặc toàn bộ; A→B/B→A và cặp độc lập; chạm số dư/hạn mức ±0,01; tiền có 0–2 decimal và từ chối >2 decimal; đúng hai entry DEBIT/CREDIT cùng amount/currency/reference, không partial pair.
4. **Rollback/failure:** credit sau debit, insert ledger thứ hai, usage, outbox, audit C1/C2, DB lock/commit uncertainty; mọi lần kiểm transfer/idempotency/balance/ledger/reservation/usage/audit cùng nhau.
5. **Recovery:** crash sau T1, trước/sau T2 commit; durable claim/lease/fencing, worker cũ, nhiều instance; proof thiếu/mismatch không tự settle; terminal bất biến; scheduler thực sau restart.
6. **Limit:** CUSTOMER/ACCOUNT strictest, default có provenance, effectiveFrom/version/cutover khi T2 đang tranh khóa, ngày Asia/Ho_Chi_Minh qua 00:00; reservation tính một lần, FAILED release đúng; tăng/giảm config không xóa usage.

Trước/sau mỗi ca tiền, đối soát số dư nguồn/đích, số dòng và tổng DEBIT/CREDIT, transfer terminal, idempotency, usage/effects/reservation và audit/outbox theo reference/correlation. Giữ nguyên mười bất biến của Test plan §5.1, kể cả sau tải.

## 7. Chính sách đã chốt và việc còn phải triển khai

| Tham số | Giá trị | Trạng thái |
|---|---|---|
| CUSTOMER default | 5M/lệnh, 20M/ngày | Đã chốt 29/11; provisioning/enforcement chưa nghiệm thu |
| Trần cấu hình được maker–checker duyệt | 50M/lệnh, 100M/ngày, inclusive | DEC-AUDIT-002 ngày 03/12; runtime/config còn phải đồng bộ |
| OTP/step-up | Đơn lệnh ≥10M hoặc tổng dự kiến ngày >20M | DEC-TRF-002, giữ nguyên |
| Fraud LARGE_VALUE mặc định | amount ≥50M, inclusive | DEC-AUDIT-001 ngày 03/12; runtime V21 cũ còn 10M, phải đổi có version |

Không sửa V21 đã phát hành hay rewrite evidence cũ. Ca rule 50M+0,01 dùng rule test; ca Transfer đầy đủ vượt trần 50M phải bị Limit từ chối. Cần kiểm riêng policy rule và đường money hợp lệ.

Auditor đọc profile, vòng đời đổi trạng thái account, passcode/FIDO provisioning, retention/legal hold và HTTPS/DR vẫn cần đối chiếu nguồn/đầu vào. Không suy hai quyết định trên đã chốt những mục đó. Dependency thiếu contract được ghi tại [Modules contract](<../../docs-common/design/05. Modules contract.md>); consumer test dùng mock đúng contract, nghiệm thu tích hợp dùng provider thật.

## 8. Môi trường và lệnh kiểm tra

QA cần Compose project/DB/mailbox/port riêng, PostgreSQL 16, fixture synthetic, origin đúng allowlist, MSW tắt. Bật recovery và notification worker qua `compose.qa.yaml`; mặc định ứng dụng tắt hai worker. Ghim config/rule versions/timezone và kiểm health/migrations trước khi chạy.

Frontend dùng Node 22 (CI pin 22.14.0), pnpm 10.34.9 qua Corepack:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm check
```

API mode dùng `corepack pnpm dev:api --port <FE_QA_PORT> --strictPort` với `VITE_ENABLE_MOCKS=false`, `VITE_API_BASE_URL=/api/v1`, `API_PROXY_TARGET` trỏ QA. `pnpm dev` mặc định chạy mock. Gói hiện chưa có `test:e2e`; phải lưu runner/thủ tục browser tái lập từ ngày 1, không viện dẫn script tạm đã mất.

Backend dùng Java 21, Docker và một worker; chạy từ `digitalbanking-backend`:

```sh
./gradlew --no-daemon --max-workers=1 test --console=plain \
  --tests '*TransferT0T1PostgreSqlIntegrationTest' \
  --tests '*TransferT2PostgreSqlIntegrationTest' \
  --tests '*TransferLimitPostgreSqlIntegrationTest' \
  --tests '*LimitConfigMutationPostgreSqlIntegrationTest' \
  --tests '*LedgerPostingPostgresTest' \
  --tests '*TransferRecoveryCandidatePostgresTest'
```

Lặp stress dùng `--rerun-tasks` và filter đúng method, giữ từng báo cáo theo vòng. Gate cuối là `./gradlew --no-daemon --max-workers=1 check --console=plain` và FE `check` mặc định; không bỏ architecture, sửa kỳ vọng nghiệp vụ để xanh, hoặc dùng kết quả chạy tuần tự che lỗi mặc định.

## 9. D5 và tiêu chí nghiệm thu

Chuẩn bị runner và 50–100 customer synthetic từ ngày 1; số dư/hạn mức đủ cho workload đã chốt, phân bố lưu lượng theo quotas customer/IP thực tế. Không tắt rate limiter. D5 đo transfer-target **20 RPS × 10 phút**, thêm mixed workload theo Test plan §7.6; auth/OTP/retry được phân loại để không làm sai latency transfer.

Yêu cầu **p95 ≤2s, p99 ≤5s, lỗi ngoài dự kiến <1%**, kèm số lượng/tuổi PENDING, DB lock/Hikari/audit-chain contention và đối soát bất biến sau tải. Bộ `perfTest` Identity không thay D5 Transfer. Nếu không có môi trường/fixture, ghi Blocked và điều kiện mở lại.

Nghiệm thu theo Test plan §8.2: Must verified hoặc ngoại lệ tường minh; D1–D5 tái lập; không Critical/High mở trong phạm vi; không âm tiền/ghi nợ kép/lệch ledger/thiếu audit; contract/Flyway và SEC-CHK đạt. Mock, build xanh hay screenshot thành công đơn lẻ không đủ đóng luồng tiền.

Mỗi lượt dùng [mẫu phiếu](<../templates/task-run.md>): revision/config/seed, requirement, command/bước, expected/actual, status, artifact và giới hạn. Báo cáo cuối giữ các lần fail trước, link rerun sửa lỗi và liệt kê rõ phần chưa được kiểm. Ngày 7 bàn giao E2E-REL-03 cùng quyết định theo từng phạm vi; không mặc định đồng nghĩa được merge hoặc phát hành.

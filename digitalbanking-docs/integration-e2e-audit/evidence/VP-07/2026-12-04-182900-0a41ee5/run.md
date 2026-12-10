# VP-07 — Step-up, idempotency và mất phản hồi

**Kết quả: kiểm chứng đạt, chờ review tích hợp.** PostgreSQL 117/117, FE full check 265/265 và Chrome 22/22 assertion đạt. Không phát hiện defect chặn phạm vi VP-07; thay đổi gồm test, runner và tài liệu, không sửa mã nghiệp vụ.

## Bản chạy và nguồn

| Hạng mục | Giá trị |
|---|---|
| Task / người chạy | [VP-07](<../../../vu phuong/tasks/VP-07.md>), Codex, 04/12/2026 Asia/Ho_Chi_Minh |
| Baseline | `audit-E2E@0a41ee545ad5defa80949572ff83f2c8e06b7366` — đã fetch remote qua HTTPS và fast-forward worktree `cloude-audit-E2E`; sạch trước task. Checkout `dev2` và thay đổi của operator được giữ nguyên. |
| Bản được kiểm | FE/BE production cùng baseline; BE JAR dựng bởi Gradle trên source đó. Test và runner VP-07 là delta working tree được định danh bằng hash tại [manifest](manifest.json). Image tag cũ chỉ là lớp Java runtime, JAR mới mount read-only. |
| QA | Project cuối `banking-qa-vp03-5f8132c9`, PostgreSQL16/Flyway V26; origin `http://127.0.0.1:5189`, BE18190/SMS18191/DB15534 loopback. DB mới riêng, không reset DB dùng chung; profile local, MSW tắt. |
| Fixture | `LocalQaSeed`: qa-sender/qa-receiver, source mở đầu 50M, đích 0; CUSTOMER 20M/lệnh/50M/ngày. Đây là cấu hình synthetic có sẵn metadata seed, không chứng minh UI maker–checker hoặc default production 5M/20M. Không thay cấu hình production để vượt test. |
| Toolchain | Java21.0.1, Gradle8.14.3, Node22.19.0, pnpm10.34.9; Playwright1.62.1, Chrome158.0.8127.108, 1440×900, timezone Asia/Ho_Chi_Minh; DB UTC. |
| OpenAPI | v1 `1.2.0`, hash trong manifest. Operation createTransfer/verifyStepUp/resolveTransferRecipient/getTransfer/listTransactions. |
| Nguồn | API §§5–6/8.3; Modules contract §§5/8/10; design/02; DEC-TRF-002/008, DEC-INT-023/024; bàn giao M5, FE-03, API-IDEM-01, FE-AUTH-03, CUST-RESULT và lifecycle FE. |
| Truy vết | E2E-TRF-03/04/05B; FET-05/06/07; AC-010/011/013/033. |

## Thay đổi

- BE T0/T1: bổ sung ba biên 9.999.999,99 / 10.000.000,00 / 10.000.000,01 và bốn biến thể proof sai actor/key/payload/purpose. Rejection không tạo intent, proof đúng còn dùng được; consume lần hai bị chặn.
- BE T2: bổ sung 10 HTTP request đồng thời cùng key/body. Dừng winner sau T1 commit để chín request còn lại quan sát `409 IDEMPOTENCY_IN_PROGRESS` + Retry-After; giải phóng rồi đúng một 201, replay giữ body gốc, balance/ledger/usage/audit/outbox đúng một lần.
- FE controller: bổ sung biên hết 15 phút monotonic ngay cả khi còn retry, và OTP continuation không trừ ngân sách ba retry lỗi. Không đổi policy/runtime.
- Lưu [runner tái lập](<../../../vu phuong/qa/vp07/README.md>), ảnh, snapshot và correlation đã lọc. Cập nhật task/index/FE feature/tracker; giữ các kết quả cũ.

## Ma trận kiểm chứng

| Ca / yêu cầu | Expected và actual | Kết quả / bằng chứng |
|---|---|---|
| Step-up đơn lệnh / AC-033 | Dưới 10M đi T1, đúng/trên 10M nhận 428 trước T1, không transfer/idempotency/reservation/ledger/usage hoặc thay số dư. | Pass — `stepUpSingleAmountBoundaryHasNoMoneyEffectsBeforeT1` ×3, [BE](backend-final.json). T0/T1 dùng handoff T2 test-only nên 503 của nhánh dưới ngưỡng là mốc dừng fixture, không phải response thành công production. |
| Tổng dự kiến 20M/20M+0,01 | Guard customer đếm PENDING trên nhiều nguồn; đúng 20M không bắt OTP, vượt 0,01 bắt OTP; PENDING ngày trước vẫn tính. | Pass — `concurrentDistinctKeysUseCustomerGuardAcrossAccountsAndRespectProjectedBoundary`, `pendingFromPreviousBusinessDateStillCountsUnderTheCustomerGuard`, BE. |
| Proof / AC-033 | Sai OTP 401; sai actor/purpose/key/hash, hết hạn và consumed không bypass; T1 kiểm lại dưới khóa; rollback hoàn lại consume. | Pass — BE T0/T1 binding mới và các ca expiry/rollback hiện có; Chrome OTP sai→đúng dùng provider thật. [Ảnh 428](browser-03/browser/01-stepup-428.png), [kết quả](browser-03/browser/02-stepup-completed.png). |
| Double click / FET-05/06 | Một initial POST; OTP continuation dùng cùng actor/key/body; một effect tiền. | Pass — Chrome có đúng hai POST cho 428 + continuation; hash và assertion trong [result](browser-03/result.json). |
| D2: 10 duplicate / AC-010/011 | Một intent, 9 in-progress khi winner đã commit T1; một terminal receipt và exact replay. | Pass — BE `tenConcurrentHttpRequestsKeepOneIntentAndReplayTheOriginalReceipt`; kiểm đầy đủ balance, hai ledger, movement, settled reservation, usage, C1/outbox. |
| Conflict, replay 201/422 và TTL / AC-010/011/013 | Khác actor/body 409 không lộ dữ liệu; exact status/body cũ, header correlation mới/body gốc. Record còn tồn tại dù hết TTL vẫn replay; TTL terminal ≥24h không bị rút ngắn; purge chỉ terminal hợp lệ hết hạn, bỏ hàng bị khóa và PENDING. | Pass — T0/T1 replay/conflict; T2 `commitsMoneyLedgerBothScopesAuditAndOutboxThenReplaysExactBody`, `commitsBusinessRejectionAfterT1` ×4; Retention ×3; Recovery `purgeSkipsLockedRetryAndPendingRowsAndAllowsKeyReuseOnlyAfterDelete`. Recovery suite dùng seam theo contract cho settlement; evidence này kiểm persistence/purge, không thay restart process VP-09. |
| Mất response sau commit / FET-06 | Forward request thật, nhận 201 và chụp DB rồi abort response tới browser; Unknown; retry thủ công cùng immutable intent nhận replay, không debit lần hai. | Pass — [Unknown](browser-03/browser/03-lost-unknown.png), [replay](browser-03/browser/04-replay-completed.png); `lost-before/03-lost-committed/lost-after.json`, binding hash và BE trace. |
| Retry-After và budget / FET-06 | 409/429 theo cooldown, conflict dừng retry; tối đa 3 retry POST trong 15 phút monotonic, OTP continuation không tính; không key thay thế. | Pass — 10 controller tests gồm hai ca mới; [focused 22 tests](frontend-focused.log), [full check](frontend-check.log). Clock/budget kiểm deterministic bằng injected clock/transport, không giả đây là 15 phút chờ browser. |
| Reload/tab mới / FET-07 | Chỉ generic flag còn lại; raw key/body/reference/OTP không vào storage, không tự resend; tab mới thử tạo intent bị guard chặn. | Pass — [reload](browser-03/browser/06-reload-guard.png), [tab mới](browser-03/browser/07-new-tab-guard.png), assertion storage và số POST. |
| Unknown/404/GET terminal/đổi actor / FET-07 | 404 không chứng minh FAILED; GET terminal sau reload không tự bind và gỡ flag; logout/login actor khác giữ flag và không tự gửi. PENDING không thành COMPLETED/FAILED. | Pass — [404](browser-03/browser/08a-not-found-remains-unknown.png), [GET terminal](browser-03/browser/08-before-session-switch.png), [actor khác](browser-03/browser/09-other-actor-guard.png). PENDING qua defensive controller/RecoveryView tests; không công bố BE async 202. |
| Đối soát mỗi lệnh | Ba transfer tổng 10.003.000,02 VND; mỗi lệnh đúng hai ledger, balance available/ledger bảo toàn, một movement/idempotency, reservation settled, usage count một, C1 created/completed và một outbox đúng correlation. | Pass — các snapshot `stepup-*`, `lost-*`, `reload-*` trong [browser-03](browser-03/result.json). 42 response quan sát khớp log BE, [trace](browser-03/be-correlation.json). Hai response cố ý abort được chứng minh bằng snapshot commit và replay/GET thay vì response browser. |

## Lệnh và kết quả

Chạy từ backend với Java21 và Docker socket local:

```sh
JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home \
DOCKER_HOST=unix:///Users/dllv/.docker/run/docker.sock \
bash ./gradlew --offline --no-daemon --max-workers=1 test \
  --tests '*TransferT0T1PostgreSqlIntegrationTest' \
  --tests '*TransferT2PostgreSqlIntegrationTest' \
  --tests '*TransferRecoveryCandidatePostgresTest' \
  --tests '*IdempotencyRetentionTest'
```

Exit 0, **117 Pass, 0 Fail/Error/Skip**: T0/T1 24, T2 64, Recovery26, Retention3. [JUnit đã lọc](backend-final.json), [log](backend-final.log). Baseline chọn lọc trước bổ sung: [83 Pass](backend-baseline.json). Một lượt trung gian sau bổ sung biên/duplicate đạt 113/113; lượt cuối thêm bốn proof binding đạt 117/117.

Từ frontend: `pnpm check` exit0, **43 file / 265 test Pass**, lint/typecheck/API generation drift/format/build đạt. [Log](frontend-check.log). Focused controller/recovery/view22/22 exit0. Warning build về annotation Zod và chunk >500kB có sẵn, không phải gate failure.

Browser theo README runner: `browser-03` exit0, **22/22 Pass**. Hai lượt trước giữ nguyên: `browser-01` exit1 sau 13 assertion Pass vì selector cảnh báo reload sai text; sửa runner, không sửa UI. `browser-02` exit1, zero assertion: FE proxy nhận 500 cho bootstrap session khi backend stack mới chưa healthy; thêm preflight health và đợi `stack.py up` thành công. Không gán hai lượt này là lỗi tiền hoặc âm thầm đổi thành Pass.

## Review và bàn giao

Self-review đã đọc diff/test assertions/runner theo correctness, readability, architecture, security và performance; không có phát hiện chặn thay đổi. Test dùng seam hiện có, không thêm bean fake production, endpoint lookup-by-key hoặc dependency mới. Các ca tiền browser dùng provider thật/PG thật, HTTP local và SMS mô phỏng. `git diff --check` đạt; bản log lưu đã chuẩn hóa whitespace cuối dòng; hash source/JAR/image và lệnh/exit được giữ tại manifest. Evidence kiểm không chứa disposable password/crypto key/mailbox token; key/body/OTP chỉ memory, ảnh che input nhạy cảm.

Không phát sinh lựa chọn chính sách hoặc dependency thiếu contract nên không thêm DECISIONS/Modules contract. **Review tích hợp của owner vẫn chưa có**; task để Chờ review. Không dùng kết quả này đóng M5 tổng, HTTPS/DR/D5, audit AUTH VP-18, recovery restart thật VP-09 hoặc thay các kế hoạch VP-08–25. Các phần ngoài phạm vi giữ trạng thái hiện có.

QA riêng và Vite đã dừng sau khi thu bằng chứng; volume riêng được giữ, không xóa dữ liệu.

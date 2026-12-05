# Phiếu chạy FE-REL-V1-M5 / GAP-08 + M5 / run-04

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 28/11/2026 Asia/Bangkok / Codex |
| Task | FE-REL-V1-M5: FE-03-01/02-API; nối GAP-02/GAP-09 vào submit/step-up/result |
| FE SHA / working tree | Nền b3688886c3bf77d1b5da81d07cbaec5a122edd9d; dirty từ M4, GAP-02/09, chưa commit; không gán kết quả cho HEAD |
| BE / contract | dev2@740ab5f đã ghép + sửa M4/GAP-02 trong tree; OpenAPI 1.2.0 /api/v1; hash nguồn F747E45873C3C48DD4DEC933E92E2CC3F2981B50DA25E4D4E86E66BA8EE686D9 |
| Nguồn đã đọc | AGENTS.md/FE README, roadmap/lifecycle/template, tracker M5/GAP-08, FE-03 và design CUST-TRANSFER/RESULT, API-IDEM/RETRY, FE-AUTH-03/SEC-03, common 07/Security/OpenAPI create/step-up/resend/get, BE TransferController/TransferCreateOutcome và QA smoke, handoff 14/17, source client/auth/history/recipient/guard |
| Phạm vi được phép | User chốt trong chat 28/11/2026: “tôi đồng ý với đề xuất đó của bạn hãy thực hiện theo”, sau đề xuất thực hiện GAP-08 + nối M5, kiểm BE thật rồi trình mốc merge; UI hiện có làm nền, thiết kế cuối tách riêng |
| Mức chứng minh | Đang triển khai/kiểm chứng, chưa có kết quả mới tại lúc mở phiếu |

## 2. Sẵn sàng và quyết định

- BE baseline hiện tại không phát POST transfer 202: TransferController.mapOutcome có Completed/Failed/StepUp/InProgress/Conflict/Replay/Committed; TransferCreateOutcome.Replay chỉ nhận 201/422. OpenAPI 202 vẫn “đề xuất”; không kích hoạt async hoặc sửa BE để tạo 202. FE xử lý phòng vệ PENDING có schema/ref hợp lệ, không xem thành công.
- Replay/TTL/binding/correlation theo common 07 giữ nguyên. Manual retry cùng key/body, không auto retry.
- Ban đầu hỏi user ngân sách retry cụ thể, làm phần độc lập trước. User tiếp tục “tôi đồng ý với đề xuất đó của bạn hãy thực hiện theo”; ghi nhận chốt 3 retry thủ công trong 15 phút monotonic từ send đầu, OTP verify→same-key resend không tính retry lỗi; DEC-INT-024. Không auto retry.
- Nối guard GAP-09 trước mọi callback mạng; key/payload/OTP chỉ memory. Storage/lock lỗi không gửi. Unknown không dùng key mới; reload về đối chiếu.
- Không tự merge/push/đóng M5 khi chỉ code/component đạt; mốc merge phải có review/check/API/browser evidence và xác nhận cụ thể.

## 3. Phạm vi dự kiến

Transport Idempotency-Key có validate; adapter transfer/OTP/resend/receipt typed v1; controller một logical intent giữ immutable key/body, role/session clear, 428 OTP, retry/429/in-progress/conflict/unknown, terminal refetch; form source/destination/amount/review + existing recipient resolver, own-account destination theo YAML; BE vectors và invariant proof, UI/API/browser checks theo khả năng thực tế.

## 4. Kết quả kiểm tra

| Lệnh / kiểm tra thực tế | Kết quả |
|---|---|
| Gradle test `--tests '*TransferApiContractTest' --tests '*HealthEndpointTest' --tests '*TransferControllerHttpTest' --no-daemon --max-workers=1` | Exit0, BUILD SUCCESSFUL 3m7s sau sửa adapter JDBC fraud tuân flag module; bootstrap failure cũ đã xử lý ở lát này. |
| Vitest controller/recovery/shared client | 3 file, 43/43 pass (controller8 + recovery7 + client28), 14.18s. |
| Vitest transfers/v1 + V1CustomerDashboard lần đầu | 27/28 pass; form rỗng gây refine Money ném exception. Đã sửa refine guard `isMoney && moneyToMinorUnits`, không nới contract. |
| Vitest dashboard sau fix | 4/4 pass, 29.71s. |
| Thêm test form M5 thật qua component, chạy lại dashboard | 5/5 pass, 42.82s; source/recipient/amount/review, double-click một POST, Idempotency-Key/CSRF header, receipt terminal và gỡ cờ đúng attempt. Không gọi là browser E2E. |
| Compose QA `--env-file .env -p banking-qa-m5 -f compose.yaml -f compose.qa.yaml up -d --build --wait` | Build/healthy exit0; localhost API18088/SMS18089/Postgres15438; credential ngẫu nhiên chỉ `.env` ignored, không in vào evidence. Lần tạo env đầu lỗi PowerShell array nối chuỗi chỉ có APP_QA_PASSWORD; đã sửa từng dòng, không dùng credential user. |
| Node22 `scripts/qa-m5-contract.mjs` | Exit0: DB_SESSION/login OTP/session/CSRF, recipient/limits; 201 COMPLETED + exact201 replay + header replay/current correlation, changed-body409; reference GET; 428 → OTP sai401 → đúng200 → cùng key/body201 + replay201; logout204. QA LARGE_VALUE HIGH không auto-block, không dựng 422 giả. |
| Gradle full hai class T0T1/T2 (architecture tự chạy cùng) | **97/101 pass, 4 fail**, 14m44s. T0T1 16/17, T2 59/62, architecture22 pass. Hai fail assertion current schema25 vs actual26 (GAP-02); đã sửa expectation26, đang chạy lại. Hai stress20executor funded10/funded20: SQLState55P03 `pg_advisory_xact_lock` lock timeout → transient503, cần kiểm lại độc lập. Không sửa financial code hoặc tăng timeout production để làm xanh. Các vector khác terminal422/concurrency/replay/commit-ack đạt trong lần broad run này; chưa bỏ gate4fail. |
| Toolchain | Dùng `C:\Program Files\nodejs\node.exe` v22.14.0 + repo executables. Lần đầu gọi pnpm mặc định dùng node24/pnpm11 và EPERM symlink, không đạt gate; đã chuyển đúng Node22, không cài lại dependency. |
| Full FE chain lint → tsc → check-api → prettier → vitest → vite build | Exit0; lint/typecheck/OpenAPI v1-v2/format đạt; 42 file, 240/240 test pass, 414.65s; build3499 modules/18s. Cảnh báo annotation Zod/bundle lớn500kB, không lỗi build. Full suite này chạy dashboard4 test trước lúc bổ sung test mới; không ghi nhầm241 full-suite. |
| Final delta lint → tsc → prettier → Vitest dashboard + transfers/v1 | Exit0; 5 file,29/29 pass,82.44s; gồm dashboard5, resolver4, recovery-view5, controller8, recovery7. Kiểm lại sau thay đổi invalidation callback recipient và test submit mới. |
| Gradle chạy lại đúng4 ca fail: T0T1.httpAuthorizationOwnershipAndTtlBeforeHandoff; T2.commitsMoneyLedgerBothScopesAuditAndOutboxThenReplaysExactBody; T2.twentyExecutorsObserveAuthoritativeBalanceUnderLock (2 tham số), architecture tự chạy | **24/26 pass,2fail**,4m25s. Hai ca schemaV26 nay pass, gồm settlement201/ledger/replay. Hai stress vẫn fail: funded10 SQL55P03 lock timeout, funded20 statement timeout khi pg_advisory_xact_lock. Không coi lỗi chỉ do chạy chung FE; đã lặp lại độc lập. |
| Chrome CUA | `computer-use` đã đọc skill/guidance/confirmations/api. Inventory có Chrome và tab Digital Banking nhưng cửa sổ đang LMS. Click newtab lỗi geometry; recovery activate/capture bị automatic approval review từ chối vì LMS riêng tư ngoài banking scope. Đã dừng, không workaround/screenshot giả, hỏi user mở tab banking5176 riêng. Browser critical flow chưa đạt. |

Toàn bộ test dùng fixture/data synthetic. Không lưu password/OTP/cookie/key thực trong phiếu. Full regression output và broad failure không bị đổi thành pass do smoke đạt.

### Đối chiếu AC/FET của M5

| Mục | Expected | Actual / mức chứng minh | Trạng thái |
|---|---|---|---|
| FET-04 form/review/create | Schema/CSRF/ownership/terminal server, không double-submit | API QA201 + UI component review/double-click/receipt + PostgreSQL settlement/ledger pass sau fix schema; browser chưa chạy | Một phần, chưa nghiệm thu |
| FET-05 step-up | 428 trước T1, verify cùng binding rồi gửi cùng key/body | API QA428/sai401/đúng200/cùng-key201; controller test payload/key invariant; BE vectors pass trong broad suite trừ các failure được liệt kê | API/component đạt, browser còn mở |
| FET-06 replay/retry | Terminal201/422 exact, conflict/in-progress/correlation, không double ledger | QA201 replay/header/current correlation/conflict; controller network retry/409/cooldown/422; BE broad terminal422/commit-ack vectors đạt; stress20executor fail | Gate BE stress + browser còn mở |
| FET-07 unknown/reload | Không key mới unknown; cờ không dữ liệu; đối chiếu đúng attempt | Recovery/controller/component tests đạt; POST đã wrap guard; browser reload/logout/multitab chưa kiểm | Chưa nghiệm thu |

### Câu hỏi phát sinh và môi trường

- Đã hỏi user chốt hướng giữ runtime timeout BE và bổ sung kiểm thử contention→transient error→khôi phục cùng intent→ledger, hoặc giữ blocker giao BE. Không tự thay timeout production, không sửa acceptance để bỏ lỗi. Đây là quyết định mới còn chờ, không đảo lại quyết định retry FE đã chốt.
- Vite API-only đang chạy tại127.0.0.1:5176, proxy QA18088; Compose project riêng banking-qa-m5 còn giữ để kiểm browser sau khi user mở tab banking. `.env` được xác minh ignored. Không dừng/xóa stack DB cá nhân `cloude-postgres`/`digitalbanking-backend-postgres` có sẵn. Khi kết thúc QA phải dọn đúng project riêng và credential disposable.

## 5. Tài liệu / review

Đã thêm management/18, DEC-INT-024; đồng bộ README/feature/design/tracker/log/issues và bàn giao BE/Security riêng. Adapter fraud conditional và test Flyway26 được giải thích ở handoff BE. M4 browser/manual không tự đóng. Chưa commit/push/merge.

## 6. Kết quả lần chạy

Đã nối code M5 v1 và API QA/FE gates đạt; **chưa đủ đóng M5/merge**. Hai stress BE đã fail lặp lại, chờ chốt hướng xử lý; browser critical flow và review/xác nhận mốc merge cụ thể còn mở. UI thiết kế cuối vẫn riêng, chưa tự ghi duyệt. Code đang dirty cùng thay đổi task trước, chưa tạo commit trộn. Không coi hai ca stress là đã miễn gate.

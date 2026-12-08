# GO-LIVE — kết quả kỹ thuật ngoài cloud và AI

**ĐẠT gate kỹ thuật cho Single-bank/Core Simulated, dữ liệu synthetic**, lúc 05/12/2026 21:50 +07:00. Không còn Must hoặc finding ứng dụng High/Critical đã xác định còn mở trong phạm vi audit này. Đây là ứng dụng mô phỏng theo BRD/SRS, không phải nghiệm thu ngân hàng xử lý tiền/dữ liệu khách hàng thật, chứng nhận compliance, human sign-off hoặc bằng chứng hạ tầng cloud/AI đã sẵn sàng. Chưa triển khai.

Người điều hành đã ủy quyền trong chat chốt phương án, sửa toàn bộ blocker ngoài cloud/AI, cập nhật tài liệu, chạy đầy đủ bản cuối; sau đó đổi chỉ đạo thành “commit đi tôi tự push”. Codex chỉ commit local nhánh audit-E2E, không push/merge/deploy. Quyền và thay đổi chỉ đạo tại DEC-GOLIVE-001–009/007 bổ sung; [trạng thái push](push-status.json) ghi người điều hành tự push, chưa có remote write.

## Bản được kiểm

- Nhánh `audit-E2E`, base `aa69d1021852077b6d9f618b46791d524da48415`, frozen **application** `f06c50ae510aad124726a3ae4a17a073dea84f38`; 1058 input gồm toàn bộ mã/build/test/public/scripts FE/BE và OpenAPI. [Manifest ứng dụng](application-source-manifest.json).
- JAR SHA256 `5dce0bb077f1022f2cd376b1ad3863706a0a2fe4a43d3eaa58030f8fad434d1d`. Tất cả runner cuối dùng chính JAR này; không rebuild sau full gate. API `/api/v1`, schema V1–V33; V1–V32 không sửa lại.
- [Manifest QA cuối](qa-source-manifest.json), 86 input, revision `46ec2559f8759b62b7a2f58f78bf27cde913edf5`. Sau freeze ứng dụng chỉ sửa QA: oracle HTTPS V27→V33 (thêm count33 + protected fields), và native bounds/CDP surface capture. Giữ [manifest QA ban đầu](qa-source-manifest-initial.json), [bản sau oracle](qa-source-manifest-schema.json). Các app source/JAR không đổi; native supplementary có byte source bằng canonical QA cuối, ghi provenance riêng.
- JDK21, Node22.19.0, pnpm10.34.9; runtime PG16, restricted banking_app, provider thật; SMS recipient và authenticator UV tổng hợp. Browser Chrome158 và CFT159 cho native extension; hai runner chuyển tiền/cutover dùng Chromium headless151 khi system Chrome startup không ổn định. Không đổi assertions/timeouts để lấy xanh. Python QA [versions](qa-python-tools.txt); credentials/config/raw logs ở private temp ngoài Git.

## Gate cuối

| Gate | Kết quả mới trên frozen application | Bằng chứng |
|---|---|---|
| Backend check, gồm architecture/PG/security/money | 2520/2520 Pass,0 Fail/Skip,223 suites | [JUnit/summary](backend-final-full/summary.json) |
| Coverage | line 90.35%; branch 72.88% (báo riêng, không gọi branch≥80%) | [Counters](backend-final-full/coverage.json),[XML](backend-final-full/jacoco.xml) |
| Frontend6 gate | lint/types/API generation/format/tests/build đều exit0;286/286,49files | [Output](frontend-final-full/gate-output.txt) |
| Identity performance riêng | 5/5 Pass,0 skip | [Summary](backend-final-performance/summary.json) |
| Luồng E2E gốc | 16/16 Pass,cleanup0 từng stack; API thật,QA exact-ID false | [16 journeys](final-journeys/journeys.json) |
| Trusted-device/FIDO/default/hold |15 checks Pass | [Feature flows](final-feature-lifecycle/observations/result.json) |
| CCCD/Account lifecycle |9 checks Pass | [Customer/Account](final-customer-account/observations/result.json) |
| Axe critical UI |15states,0 WCAG2A/AA/2.1AA violations; incomplete được review | [Review](accessibility-review.md),[Scan](final-accessibility/observations/result.json) |
| Native browser200%/keyboard |5layouts,4focus controls,6check groups; thêm media-query/control bounds và ảnh surface thật | [Native](final-native-zoom/observations/result.json),[Stable surface](final-native-layout-surface-stable/observations/result.json) |
| Notification chậm |50 SENT,0FAILED,50distinct calls,lease30s,delay4s/max5 giữ nguyên | [Probe](final-slow-notification/probe/result.json) |
| Recovery/JVM crash | Full +SIGKILL trước commit, snapshot validator đều đạt; không sửa money sau lỗi | [Full](final-recovery-03/full/result.json),[Snapshots](final-recovery-03/full/snapshot-validation.json),[Precommit](final-recovery-03/precommit/result.json) |
| HTTPS/restore/tamper | D4 đạt; encrypted backup/financial snapshot/append-only/chain đạt; RTO29.825s,RPO cận trên3.036s | [HTTPS](final-https-dr/d4/result.json),[DR](final-https-dr/dr/restore.json) |
| Target20RPS600s |12000requests,12000đạt,p9525.43ms,p9941.4ms,errorRate0 | [Load](final-load/target/load.json),[Reconcile](final-load/target/reconciliation.json) |
| Mixed/negative/replay |200/200đạt theo oracle;4xx cố ý không tính là unexpected | [Mixed](final-load/mixed/load.json),[Reconcile](final-load/mixed/reconciliation.json) |
| Dependency scans | FE all/prod0advisory;127/127thư viện JAR được inventory,0OSV advisory | [FE all](frontend-final-dependency-audit/all.json),[FE prod](frontend-final-dependency-audit/production.json),[JAR](backend-final-dependency-audit/summary.json) |

Load chạy riêng sau toàn bộ test workload khác. Reconciliation kiểm cân bằng available/ledger, đúng một debit/credit effect, ledger pair, usage/idempotency/reservation/outbox/C1/C2/chain và không số dư âm; không dùng HTTP201 đơn thuần thay bằng chứng tiền. Recovery giữ scheduler60s/lease120s/min-age300s/backoff thật, không tự gọi scheduler hoặc chữa tiền. Host được ngăn **idle sleep tạm thời** chỉ trong vòng đời pipeline để không làm session/clock của bài test mất hiệu lực.

## Các blocker đã xử lý

- Kịch bản16/Admin POST403: durable C3 thật và correlation, không chỉ chặn HTTP. Tất cả16 luồng chạy mới đều đạt.
- Notification claim1 ngay trước send thay vì giữ lease cho50row; timeout/retry/crash/concurrent/fencing/idempotency giữ nguyên.
- Trusted-device: real WebAuthn enrollment/signed login/revoke/expiry/owner/UV/OTP fallback theo contract đã chốt; không coi metadata thiết bị là proof.
- Hạn mức CUSTOMER durable5M/20M trước activation/money; SYSTEM provenance, guarded preview/backfill, không ghi đè row đã duyệt, C2 rollback.
- Retention≥5năm/archive sau4năm/hold ưu tiên/checkpoint/anchor; canonical OTP maker/checker place/release và encrypted archive copy. Chứng minh bằng policy và dữ liệu tuổi synthetic/PG tests, không tuyên bố đã quan sát5năm hoặc purge production.
- Account canonical maker/checker+OTP, expected status_version chống stale/ABA; ACTIVE↔LOCKED, CLOSED terminal, đóng chỉ khi cả hai balance0, cùng row lock với money, C2 rollback. Không thêm lifecycle mở account/tiền đầu vào ngoài scope.
- Auditor masked exact-ID theo SRS; production staff directory Admin+ROLE_MANAGE, bounded keyset, không PII/self/CUSTOMER. Không dựa cờ QA; refetch/error không dùng retained target data để submit.
- CCCD optional AES-256-GCM +AAD owner/field, self/CSRF/recentMFA, row lock và C2; tamper/row-swap503, không plaintext/hash/cipher trong log/DTO/audit. Frontend clear/no storage/no auto retry unknown response và owner/session guard.
- Anonymous audit giữ full SHA256/Base64URL canonical, exact lookup thật, không rewrite lịch sử; legacy/domain audit type whitelist đồng bộ.
- Backend Boot4.1.3/BOM supported, Springdoc3.1.1/BC1.87; frontend dependencies vá lỗ hổng. Official Jackson2 compatibility giữ public JSON/JCS/audit hashes; có kế hoạch bỏ shim trước major kế tiếp trong thời hạn upstream hỗ trợ. ProblemWriter sửa Writer→OutputStream mà vẫn giữ security/CORS/cookie headers.
- UI sửa contrast Link/Tertiary/control boundary/focus selector, ARIA Select thật, title Account và focus restore khi unmount. Không suppress axe hoặc gọi CSSzoom là native.

## Traceability, phạm vi Should và giới hạn

[53FR/34AC nguồn](requirements-source.json), [47 phần AC](acceptance-matrix.json): 43 Pass, 4 Hoãn; [70 trục FET/SEC/MONEY/NFR/D1–D5](quality-matrix.json): 69 Pass, 1 Hoãn; [26 vector gốc](original-defect-vectors.json) đều có fresh evidence. Không giảm Must để đóng task.

DEC-GOLIVE-006 hoãn rõ Should: inbox/email ngoài SMS (FR041), unusual device/time/recipient nâng cao (FR047), DLP toàn văn description (FR025; giữ validation/cảnh báo/no-log), observation99.9%uptime sau deploy (NFR005). Các Should hiện có vẫn được kiểm. Không có Critical/High advisory trong inventories đã quét tại thời điểm scan; không suy thành không thể có lỗ hổng. Phạm vi scan không gồm host JDK/OS/container image/build plugins/test-only dependency graph. Bundle frontend còn warning chunk>500kB, build vẫn đạt; tối ưu split/lazy-load là cải tiến tiếp theo.

Review: [tự review kỹ thuật](technical-review.md), không gán independent/human sign-off cho thay đổi chưa được người độc lập duyệt. Cloud/AI, uptime thực tế và hạ tầng production ngoài yêu cầu này.

## Bằng chứng đỏ và môi trường

Giữ nguyên các lượt đỏ incremental, full backend diagnostic và từng repair. Full diagnostic10 lỗi được [phân loại](backend-boot41-full-01/findings.json), gồm bug Servlet thật và fixture/oracle cũ; full2520 cuối mới là gate chấp nhận. Row-swap, stale directory cache, dialog title, legacy audit whitelist và Cancel focus đều có regression đỏ trước sửa.

Recovery lần đầu thiếu requests nên chưa tới ứng dụng. Lần02 Fail thật ở replay401 sau host Idle Sleep918s; [phân tích môi trường](final-recovery-02/environment-findings.json) và backend-events được giữ nguyên, không đổi thành Pass. Lần03 là lượt end-to-end mới trong môi trường ngăn idle sleep. [Oracle HTTPS cũ](https-schema-oracle-red/result.json) là đối chiếu read-only DB33 với expected27, không giả một full HTTPS failure. Ảnh native Playwright clip sai và surface trước khi animation hoàn tất được giữ làm diagnostic; visual review dùng stable surface1440px, opacity1 và bounds thật.

## Tái lập và đóng gói

Thiết lập JDK21/Node22/pnpm10/Docker, Playwright1.62.1/axe4.14.1 và requests theo versions QA. Chạy backend `bash ./gradlew --no-daemon --max-workers=1 check` và task `perfTest` riêng; frontend `corepack pnpm check` và native `pnpm audit --json` cả all/prod. Các runner VP25/26/27/29/30, VP09,VP24,VP22 và probe Notification trong QA; xem README từng runner, dùng private state ngoài repo, chạy một stack fixed-port tại một thời điểm. Không chạy test workload khác cùng lượt latency.

[Validator gói](validate-release.py) kiểm nguồn/hash/links/gates/traceability/JAR/secret/cleanup, không thay product tests. [Kết quả validator](package-validation.json), [cleanup](cleanup.json), [artifact hashes](artifact-manifest.json). Lệnh orchestration/raw logs giữ private và có SHA trong summary. Không đưa config/env/cookie/OTP/key/raw backend log vào repo; chỉ ảnh/quan sát synthetic đã kiểm. Giữ volume QA theo chính sách, chỉ dừng container/network do task sở hữu; không prune tài nguyên khác.

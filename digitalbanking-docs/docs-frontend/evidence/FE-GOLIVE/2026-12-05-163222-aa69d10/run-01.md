# FE-GOLIVE — phiếu triển khai và kiểm chứng

Ngày05/12/2026 · base aa69d10 · audit-E2E · Đang làm. Người điều hành ủy quyền chốt phương án và tích hợp các mục chặn go-live ngoài cloud/AI trong chat cùng ngày.

Nguồn: FE README/tracker, FE-02/05/06/07/08, FE architecture/UI/auth/security/test standards, STAFF-CUSTOMER/ROLE/APPROVAL design, SRS/07/OpenAPI, Modules contract.

Đầu ra: masked Auditor read, staff directory nguồn thật cho role proposal, account status canonical approval, CCCD masked self-management, accessible focus/zoom. Test browser/API/PG thật sau contract; mock chỉ trong unit tests. Không gán dirty tree cho commit sạch.

Báo cáo tổng: [[digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md]]. Không tự ghi human sign-off hoặc release approval.


## Incremental 05/12 — CCCD và dependency

Frontend-national-id-01: pnpm check6 gate exit0,282 tests/48files; dependency-ws-01 native audit442 dependencies,0 advisory. NationalIdPanel3 ca: clear-before-send+CSRF/focus/no storage, unknown transport no retry+reload mask, owner change abort/discard. Backend national-id-02:105pass/0fail. Row-swap regression có red thật (200 thay503) rồi AAD owner/field green. Browser thật CCCD và full freeze gates chưa chạy, giữ Đang làm. Các log raw/private ngoài repo, public summary/JUnit đã sanitize trong evidence GO-LIVE.


## Incremental — Account status

Frontend-account-status-01 full6 gate exit0:285tests/49files; AccountStatusActions3ca mới. Account-status-04:70pass0fail, gồm canonical OTP/maker/checker/replay/zero closure/stale ABA/row-lock money race/C2 rollback +migration/domain/OpenAPI/architecture. Lượt account-status-01 đỏ do so JSON replay theo thứ tự key (JSONB đảo key); đã sửa oracle so JSON tree. Lượt02/03 còn lỗi test dùng BIGINT challenge_id như UUID; sửa đúng challenge_ref + consumed_at IS NULL, lượt04 xanh. Không nới business assertions. VP27 browser đang chạy; full-release giữ mở.


VP27 customer-account-browser-01 PASS/cleanup0 trên Chrome158:9 checks thật (CCCD self masked/encrypted/C2/reload/clear/focus/Escape/no storage/owner isolation, account synthetic0 trước test, OTP maker/checker LOCKED→ACTIVE→CLOSED/version/C2/terminal). Không mock API; QA exact-ID false. Account-status-05 ops/recovery/lifecycle/architecture37/37; full-source freeze chưa chốt.


DEC-GOLIVE-009: Account dialog title bắt đỏ (legal hold fallthrough) rồi sửa đúng status; secondary/focus tokens tăng contrast trên existing surfaces. Frontend-accessibility-01 đủ6 gate285/285/49files. Static WCAG pair checks5/5 đạt trong contrast-tokens-01, không thay native zoom/keyboard/computed style hoặc human UI review; gate cuối vẫn mở.


## GO-LIVE accessibility và focus — bản trước freeze

Native-zoom-browser-04 PASS/cleanup0: chrome.tabs zoom2.0,1440→720 CSS pixels, DPR1→2, CSS/body zoom1/visualScale1; password+OTP bằng Tab/type/Enter cho Customer/Staff,5 view không page overflow, modal Tab/Escape/return focus. Unfocused CCCD border3.563:1;4 focus controls ring3px#2868B2. Native03 bắt lỗi Cancel mất focus do conditional unmount; RTL strengthened tái hiện đỏ, shared cleanup restore opener đã sửa. Frontend-focus-final-01 đủ6 gate286/286/49files.

Axe accessibility-browser-04:15 states,0 WCAG2A/AA/2.1AA violations. Earlier01–03 giữ nguyên: genuine Link/Tertiary contrast + virtual Select ARIA đã sửa; riêng Trusted modal còn đang antZoomIn opacity0.922735 là visual-state timing. Runner screenshot animations=disabled fast-forward finite transitions rồi assert opacity1 trước axe, không suppress rules hoặc đổi DOM. Incomplete logo nằm trong artwork aria-hidden/decorative; collapsed combobox được kiểm expanded listbox/controls thật. Không ghi whole-WCAG certification hoặc human sign-off. Final frozen reruns vẫn phải đạt.


## GO-LIVE final — frozen application f06c50a

Gate kỹ thuật ngoài cloud/AI đạt trên frozen application f06c50a: backend2520/2520,line coverage90.35%/branch72.88%;frontend6gate286/286;16/16original journeys;FIDO/default/hold15checks,CCCD/Account9checks;axe15states0violations,native200%/keyboard/focus với bounds và stable CDP surfaces;slow Notification50SENT/0FAILED;recovery full+precommit,HTTPS/DR và20RPS600s+mixed/reconciliation đạt. All/prod FE audit0,127JAR libs0OSV advisory. Các Should hoãn chỉ theo DEC-GOLIVE-006; không giảm Must.

Kết quả hiện hành: [digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md](../../../../integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md). Đây là kết luận kỹ thuật Single-bank/Core Simulated/synthetic, không human sign-off, cloud/AI acceptance hoặc actual deployment. Các báo cáo NO-GO/Blocked cũ giữ nguyên theo revision và được thay bằng matrix/evidence mới trong phạm vi đã xử lý.

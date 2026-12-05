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

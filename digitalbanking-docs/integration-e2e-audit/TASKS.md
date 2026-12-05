# Danh sách task audit E2E

Giao việc theo nhóm. Các mã dưới đây dùng để thực thi và truy vết từng ca trong một báo cáo nhóm. Kết quả từng lượt nằm trong [thư mục bằng chứng](evidence/README.md).

## A. Chuẩn bị bản chạy

| Task | Đầu ra | Phụ thuộc |
|---|---|---|
| [E2E-ENV-01](groups/00-readiness-release.md#e2e-env-01) | Baseline QA, health, migration, phiên bản hợp đồng và kiểm tra đường FE → API thật | Bản FE/BE được giao, QA synthetic |
| [E2E-SCOPE-01](groups/00-readiness-release.md#e2e-scope-01) | Danh mục GAP/phạm vi legacy, các câu hỏi và người phụ trách | BRD/SRS, tracker, quyết định mới nhất. Đọc nguồn song song với ENV |

## B. Phiên, khách hàng và các luồng đọc

| Task | Đầu ra | Phụ thuộc |
|---|---|---|
| [E2E-AUTH-01](groups/01-auth-session.md#e2e-auth-01) | Password → OTP → workspace và kết quả sai/hết hạn/gửi lại OTP | ENV-01 |
| [E2E-AUTH-02](groups/01-auth-session.md#e2e-auth-02) | Lockout, bootstrap, idle/absolute timeout, logout, cache và CSRF | ENV-01, có phiên QA hợp lệ |
| [E2E-AUTH-03](groups/01-auth-session.md#e2e-auth-03) | Passcode/FIDO, thiết bị tin cậy và fallback theo contract | ENV-01, điều kiện GAP-04 |
| [E2E-CUST-01](groups/02-customer-accounts-history.md#e2e-cust-01) | Hồ sơ, số dư, chi tiết tài khoản và quyền sở hữu | ENV-01, phiên CUSTOMER |
| [E2E-CUST-02](groups/02-customer-accounts-history.md#e2e-cust-02) | Lịch sử, lọc/phân trang, chi tiết và tính chỉ đọc | ENV-01, phiên CUSTOMER, lịch sử seed hoặc giao dịch QA có nguồn |
| [E2E-CUST-03](groups/02-customer-accounts-history.md#e2e-cust-03) | Hạn mức hiện tại, còn lại và ranh giới ngày | ENV-01, phiên CUSTOMER, fixture hạn mức/usage |
| [E2E-OPS-01](groups/04-staff-reads.md#e2e-ops-01) | Tra cứu khách hàng/tài khoản/giao dịch theo vai trò | ENV-01, phiên staff, bàn giao GAP-07 M4 |
| [E2E-OPS-02](groups/04-staff-reads.md#e2e-ops-02) | Danh sách và chi tiết phê duyệt, kiểm phạm vi maker/checker | ENV-01, approval fixture và phiên staff |
| [E2E-AUD-01](groups/07-audit-data.md#e2e-aud-01) | Tra cứu audit và nối sự kiện với giao dịch hoặc hành động nguồn | ENV-01, audit fixture có correlation |
| [E2E-AUD-02](groups/07-audit-data.md#e2e-aud-02) | Tải CSV/JSONL thật, đối chiếu filter, quyền và giới hạn | ENV-01, Auditor/Admin, dữ liệu export |

## C. Luồng ghi, khôi phục và job

| Task | Đầu ra | Phụ thuộc |
|---|---|---|
| [E2E-TRF-01](groups/03-transfers-recovery.md#e2e-trf-01) | Xác minh người nhận và lỗi/quota GAP-02 | ENV-01, GAP-02, phiên CUSTOMER, dữ liệu đích |
| [E2E-TRF-02](groups/03-transfers-recovery.md#e2e-trf-02) | Chuyển cùng chủ/khác chủ, validation, biên nhận và đối chiếu tiền | ENV-01, dữ liệu đủ số dư/hạn mức |
| [E2E-TRF-03](groups/03-transfers-recovery.md#e2e-trf-03) | `428` → step-up → tiếp tục cùng intent | ENV-01, mailbox và cấu hình QA giúp chạm ngưỡng |
| [E2E-TRF-04](groups/03-transfers-recovery.md#e2e-trf-04) | Gửi lặp, timeout, replay và khôi phục trên browser | ENV-01, GAP-08/09, kịch bản lỗi QA có sẵn |
| [E2E-TRF-05](groups/03-transfers-recovery.md#e2e-trf-05) | D1–D3, PostgreSQL thật, đối soát timeout T2/rollback/recovery | ENV-01, bộ test BE và QA riêng |
| [E2E-ADM-01](groups/05-maker-checker.md#e2e-adm-01) | Tạo/duyệt/từ chối thay đổi hạn mức, xác nhận hiệu lực | ENV-01, GAP-07/08 staff, fixture maker/checker |
| [E2E-ADM-02](groups/05-maker-checker.md#e2e-adm-02) | Cấp/thu role và CHECKER, tác động đến quyền phiên | ENV-01, GAP-03/07/08 staff, fixture maker/checker/target |
| [E2E-FRD-01](groups/06-fraud.md#e2e-frd-01) | Phát sinh cờ từ giao dịch và thấy cờ đúng trên staff UI | ENV-01, fixture/runner fraud, nguồn transfer QA đã xác nhận |
| [E2E-FRD-02](groups/06-fraud.md#e2e-frd-02) | Review cờ, phạm vi quyền, audit và số dư/sổ cái giữ đúng trạng thái | ENV-01, GAP-07/11, cờ QA có thể xử lý |
| [E2E-AUD-03](groups/07-audit-data.md#e2e-aud-03) | D4, toàn vẹn audit, phân loại, lưu giữ và legal hold | ENV-01, suite BE/Security, dữ liệu lưu giữ chuyên biệt |
| [E2E-NOT-01](groups/08-notifications.md#e2e-not-01) | OTP và outbox kết quả, gửi lỗi/retry và masking | ENV-01, mailbox QA, transfer/outbox fixture hoặc runner BE |

## D. Hồi quy và review

| Task | Đầu ra | Phụ thuộc |
|---|---|---|
| [E2E-REL-01](groups/00-readiness-release.md#e2e-rel-01) | Contract, CI, browser responsive, deep link, build và cấu hình deploy | ENV-01, revision đang xét |
| [E2E-REL-02](groups/00-readiness-release.md#e2e-rel-02) | Báo cáo tải D5 và kiểm bất biến sau tải | ENV-01, readiness D5 và QA riêng được giao |
| [E2E-REL-03](groups/00-readiness-release.md#e2e-rel-03) | Báo cáo review, ma trận bao phủ có kết quả và danh sách việc còn thiếu | Các phiếu đã chạy hoặc đã ghi rõ ca chưa chạy/bị chặn |

Các mã rút gọn trong cột phụ thuộc cùng tiền tố `E2E-`. Sau ENV-01, có thể giao các nhóm đọc song song với các nhóm ghi đủ điều kiện. Dùng dữ liệu seed có nguồn cho nhóm đọc để giảm phụ thuộc vào luồng ghi. M5 hiện tạm hoãn nghiệm thu. Kết quả audit cung cấp bằng chứng để review các [điều kiện quay lại M5](../docs-frontend/management/19-m5-open-items-m6-handoff.md).

## Kết quả nhóm 07 ngày 30/11/2026

E2E-AUD-01 có 3 Fail. E2E-AUD-02 có 3 Pass trong phạm vi v1. E2E-AUD-03 có 1 Pass và 2 Fail. Các phần Blocked gồm đổi trạng thái tài khoản, thử retention theo tuổi dữ liệu và xác minh bảo mật trên môi trường HTTPS. Review FE-07-01/FET-11 và GAP-10/GAP-12 còn mở. [Báo cáo nhóm 07](evidence/group-07/2026-11-30-1036-c1092cc/run.md)

## Kết quả nhóm 08 ngày 30/11/2026

E2E-NOT-01 có 1 Pass và 2 Fail. SMS đã gửi đúng actor, retry giữ nguyên giao dịch và ledger. FE khóa verify khi resend nhận 429. BE thiếu log lần gửi lỗi theo AC-025. FET-02, AC-025 và scope inbox tại GAP-10 còn mở. [Báo cáo nhóm 08](evidence/group-08/2026-11-30-1055-c1092cc/run.md)


## GO-LIVE final — frozen application f06c50a

Gate kỹ thuật ngoài cloud/AI đạt trên frozen application f06c50a: backend2520/2520,line coverage90.35%/branch72.88%;frontend6gate286/286;16/16original journeys;FIDO/default/hold15checks,CCCD/Account9checks;axe15states0violations,native200%/keyboard/focus với bounds và stable CDP surfaces;slow Notification50SENT/0FAILED;recovery full+precommit,HTTPS/DR và20RPS600s+mixed/reconciliation đạt. All/prod FE audit0,127JAR libs0OSV advisory. Các Should hoãn chỉ theo DEC-GOLIVE-006; không giảm Must.

Kết quả hiện hành: [digitalbanking-docs/integration-e2e-audit/evidence/GO-LIVE/2026-12-05-163222/run.md](evidence/GO-LIVE/2026-12-05-163222/run.md). Đây là kết luận kỹ thuật Single-bank/Core Simulated/synthetic, không human sign-off, cloud/AI acceptance hoặc actual deployment. Các báo cáo NO-GO/Blocked cũ giữ nguyên theo revision và được thay bằng matrix/evidence mới trong phạm vi đã xử lý.

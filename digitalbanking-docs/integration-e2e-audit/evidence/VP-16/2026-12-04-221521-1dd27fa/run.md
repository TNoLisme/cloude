# VP-16 — Mặc định LARGE_VALUE 50 triệu

Baseline audit-E2E@1dd27fa, worktree sạch. Bắt đầu 04/12/2026 22:15 +07:00. Đã đối chiếu AGENTS, VP-16, nhóm 06, Fraud design §4/7/8/9, Test Plan §7.5, DEC-AUDIT-001/002, Modules Transfer/Fraud và chain V1–V26. Truy vết E2E-FRD-01, T-FRAUD-B01–B08, FR-044–046/048 và AC-026.

V21 cấp LARGE_VALUE_TRANSFER v1 ở 10M và HIGH_FREQUENCY_TRANSFER v1 >5/600s. Quyết định đích thay mặc định bằng version tiến. QA flow 50M sẽ dùng Limit thật đã duyệt trên dữ liệu synthetic riêng, tách khỏi provisioning mặc định production VP-11.

## Rollout và rollback

V27 dùng một mốc primary trong cùng transaction. Nếu LARGE_VALUE_TRANSFER v1 đúng seed V21 còn mở, giữ v1 với `effective_to=cutover` và tạo v2 HIGH, `auto_block=false`, 50M inclusive ở đúng cutover. Nếu đã có cấu hình chỉnh sửa hoặc phiên bản riêng thì giữ các row đó. Deploy chạy Flyway một lần, xác minh rule đang có hiệu lực và không có overlap, đối chiếu kiểm checksum/flags, restart API rồi xác minh lại sau health. Nếu cần rollback nghiệp vụ, tạo một version forward mới được phê duyệt tại mốc kế tiếp; lưu version 1/2 và các flag/audit đã tạo. Không sửa migration cũ hoặc ghi lại cờ lịch sử.

## Kiểm chứng

| Ca | Quan sát |
|---|---|
| Deploy/restart | V27 fresh deploy, restart đúng container QA và xác nhận v1 10M kết thúc đúng lúc v2 50M bắt đầu, severity HIGH, flag-only. HIGH_FREQUENCY v1 vẫn >5/600s. [Mốc restart](backend-restart.txt). |
| 49.999.999,99 và 50M | Maker/checker QA đã cấp 50M/100M qua API có OTP. Hai lệnh đều 428 rồi verify và terminal 201. Dưới biên không cờ; đúng 50M tạo một LARGE_VALUE_TRANSFER v2 OPEN + một C2, chuyển tiền vẫn COMPLETED. |
| 50M+0,01 và 10M | Vượt trần trả 422 LIMIT_EXCEEDED trước T1. 10M yêu cầu OTP nhưng không có LARGE_VALUE. Evaluator kiểm đủ ba biên. |
| Browser staff | Operations và Admin đọc list/detail, reference khớp giao dịch flagged. [Operations](browser-02/staff-flag-operations.png) · [Admin](browser-02/staff-flag-admin.png). |
| Tiền và audit | 3 transfer hoàn tất, mỗi record có hai ledger, một movement, usage và reservation settlement một lần, idempotency COMPLETED. Hai cột số dư bảo toàn tổng 160M, chỉ có một fraud flag. [Snapshot](browser-02/money-snapshot.json) · [Kết quả HTTP/Chrome](browser-02/result.json). |

Lượt BE đầu có 2 Fail do assertion phiên bản schema hardcode và ca +0,01 kỳ vọng OTP thay vì Limit preflight. Đã dùng check migration canonical và sửa vector bám contract. [JUnit lượt đầu](baseline-junit-summary.json). Các ca fault dùng ngưỡng 10M test-only để giữ nguyên vector tiền và khôi phục 50M sau từng ca. Lượt Chrome đầu dừng vì runner gọi nhầm helper mailbox, trước chuyển tiền; dùng DB QA mới để chạy lại. HTTPS và review mutation Fraud ở task riêng VP-24/17.

[Cách chạy browser](<../../../vu phuong/qa/vp16/README.md>).

**Backend 130/130**, exit 0, PostgreSQL16, Java 21. Gồm TransferT2 70, evaluator 19, các adapter Fraud, V21/V27 và canonical migration checksum, ArchUnit. V27 test DB mới, upgrade v26 có cờ thật liên kết v1 và rule đã được chỉnh thủ công. Fault engine vẫn tiếp tục theo fail-open; C2 lỗi hoàn tác T2. [JUnit cuối](backend-junit-summary.json).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \\
 --tests '*FraudRuleEvaluatorTest' --tests '*FraudV*MigrationPostgreSqlIntegrationTest' \\
 --tests '*CanonicalMigrationChainPostgreSqlIntegrationTest' --tests '*TransferT2PostgreSqlIntegrationTest' \\
 --tests '*FraudFlagIT' --tests '*FraudJpaRepositoryIT'
```

E2E-FRD-01 và mặc định V27 đạt trong phạm vi QA. Đã dừng stack cô lập. Deployment thật cần xác minh rule đang hiệu lực trên từng môi trường theo runbook; dữ liệu tùy chỉnh giữ nguyên.

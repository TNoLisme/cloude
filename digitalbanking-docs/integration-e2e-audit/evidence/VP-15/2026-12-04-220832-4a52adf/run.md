# VP-15 — Role, đặc quyền CHECKER và thu hồi phiên

Bắt đầu 04/12/2026 22:08 +07:00 trên nhánh audit-E2E@4a52adf, worktree sạch. OpenAPI v1.2.0 SHA-256 `dfdb8d54cbdcfbee7d246eec68733941186f4da6b94107869877b075110f47ec`. Đọc VP-15, VP-23, FE-08/05, API §§5.6/6.5/8.8, Security §5, Modules §5/12, nhóm 05 và AGENTS. Truy vết E2E-ADM-02, FET-12/13, UC-013, FR-050/051, AC-019/024/028.

VP-23 sở hữu nguồn chọn target production. VP-15 dùng exact-ID synthetic trong API mode QA để kiểm hành vi thật theo contract, giữ đường chọn sản phẩm theo gate của checklist. Tái sử dụng hộp review/OTP/intent của VP-13 và workspace staff hiện có.

## Kiểm chứng

Chrome 152, Node 22.14.0, HTTP local, MSW tắt và PostgreSQL16. Maker `qa-admin`, checker `qa-checker`, target `qa-maker`. Với mỗi đề xuất, browser đối chiếu PENDING giữ quyền/phiên, 428 → OTP → retry đúng idempotency key/body/proof và double click không gửi ghi lần hai. Checker xem operation/target từ projection có allowlist. Nhập chính mình bị khóa; Operations không có entry và POST trực tiếp trả 403.

| Thao tác | Kết quả trên API thật | Phiên target |
|---|---|---|
| ASSIGN_ROLE AUDITOR | APPLIED, version 0→1, thêm AUDITOR | Phiên cũ 401; login lại có role mới |
| REVOKE_ROLE AUDITOR | APPLIED, version 1→2, trả về OPERATIONS | Phiên cũ 401; login lại bỏ AUDITOR |
| GRANT_PRIVILEGE CHECKER | APPLIED, version 2→3, thêm CHECKER | Phiên cũ 401; login lại có CHECKER |
| REVOKE_PRIVILEGE CHECKER | APPLIED, version 3→4, bỏ CHECKER | Phiên cũ 401; login lại mất CHECKER |
| ASSIGN_ROLE rồi REJECT | REJECTED, version 4 giữ nguyên | Phiên hiện có còn 200 |

Sau mỗi APPLY, reload target về login rồi tạo phiên mới. SQL đọc role/version/privilege và đối chiếu chính xác hai event REQUESTED + APPROVED/REJECTED cho mỗi ca. [Kết quả và snapshot từng bước](browser-01/result.json) · [PENDING](browser-01/01-pending.png) · [APPLIED](browser-01/02-applied.png) · [REJECTED](browser-01/03-rejected.png).

Backend **109/109** gồm AdminMakerChecker, Identity role mutation, HTTP decision và AC028 trên PostgreSQL16. Kiểm stale, replay, hai checker tranh chấp, rollback audit, tự duyệt và quyền sai. [BE JUnit](backend-junit-summary.json).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \\
 --tests '*RoleChangePostgreSqlIntegrationTest' --tests '*AdminAc028AcceptancePostgreSqlIntegrationTest' \\
 --tests '*ApprovalDecisionHttpPostgreSqlIntegrationTest' --tests '*AdminMakerCheckerPostgreSqlIntegrationTest'
```

[Cách tái lập](<../../../vu phuong/qa/vp15/README.md>). Vite và Docker QA đã dừng, volume synthetic giữ lại. Route đề xuất exact-ID nằm sau cờ explicit ở dev; **VP-23** nhận nguồn chọn targetUserId production. Không mở search hoặc quyền ghi mới.

Frontend Node 22.14.0. ESLint, TypeScript, OpenAPI, Prettier, Vitest **270/270** và Vite build đạt. Lượt lint đầu phát hiện alias LimitRequest dư sau khi tách modal; đã xóa và chạy lại. Build có cảnh báo chunk >500 kB. [Kết quả FE](frontend-test-summary.json).

```sh
./node_modules/.bin/eslint . --max-warnings=0
./node_modules/.bin/tsc -b
node scripts/check-api.mjs
./node_modules/.bin/prettier --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=/tmp/vp15-fe.json
./node_modules/.bin/vite build
```

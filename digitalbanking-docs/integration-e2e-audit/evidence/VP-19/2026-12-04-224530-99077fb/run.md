# VP-19 — Tra cứu audit và xuất file qua browser

Baseline audit-E2E@99077fb, worktree sạch. Bắt đầu 04/12/2026 22:45 +07:00. Đã đọc AGENTS, VP-19/18, FE-07, STAFF-AUDIT, lifecycle FE, API §8.6, Audit design, nhóm 07 và DEC-INT-025. Truy vết E2E-AUD-01/02, FET-11/13, AC-018–024. Dùng thống nhất design workspace v1 có sẵn và schema v1.

## Kết quả

- Workspace v1 có filter theo reference, correlation, actor, action và thời gian Việt Nam; request UTC và query URL giữ filter khi back/reload. Detail hiển thị metadata có schema, liên kết reference/correlation và không render payload mở. Chrome phân biệt empty, 404 và denied read. [Ảnh detail](browser-01/01-audit-detail.png).
- Chrome tải CSV/JSONL thật với filter đã áp dụng, bỏ pagination, giữ mặc định 10.000. Cả hai parse ra hai audit ID giống nhau. SHA-256 của bytes khớp C2 AUDIT_EXPORTED bền. C2 được ghi trước khi server tạo response file; fault CHECK cô lập trả 500 AUDIT_WRITE_FAILED và không có attachment. [CSV](browser-01/csv-synthetic-sample.csv) · [JSONL](browser-01/jsonl-synthetic-sample.jsonl) · [Kết quả Chrome](browser-01/result.json).
- 413 hiển thị hướng thu hẹp bộ lọc, 429 có Retry-After và khóa thao tác tiếp. Admin không thấy nút export và gọi trực tiếp bị 403. Customer GET audit 403. Transport vẫn hủy request khi đóng/rời màn và giải phóng object URL; adapter test kiểm abort. [413](browser-01/03-export-413.png) · [429](browser-01/04-export-429.png).
- Reference fixture liên kết transfer, ledger, account, audit, usage, reservation và outbox qua [snapshot nguồn](browser-01/transfer-audit-snapshot.json). AUTH và role C2 của nguồn khác đã kiểm ở VP-18/15.
- Audit design OI-AUD-12 đề cập signed manifest; contract v1 và DEC-INT-025 công bố MIME, attachment và fileHash trong C2. Chênh lệch header/scope được giao VP-21/23. Retention và legal hold thuộc VP-23.

Node 22.14.0, Vite API v1, Chrome 152, PostgreSQL 16 QA synthetic, MSW tắt. **FE 272/272**, lint, tsc, OpenAPI, Prettier và build đạt; build cảnh báo chunk >500 kB. **BE 74/74**, Java 21 và Gradle offline. [FE summary](frontend-test-summary.json) · [BE JUnit](backend-junit-summary.json). Vite và stack riêng đã dừng.

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \\
 --tests '*AuditModulePostgreSqlIntegrationTest' --tests '*AuditDetailProjectionTest' \\
 --tests '*AuditQueryServiceTest' --tests '*AuditChainVerifierTest'
./node_modules/.bin/eslint . --max-warnings=0
./node_modules/.bin/tsc -b
node scripts/check-api.mjs
./node_modules/.bin/prettier --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=/tmp/vp19-fe.json
./node_modules/.bin/vite build
```

[Cách chạy Chrome](<../../../vu phuong/qa/vp19/README.md>).

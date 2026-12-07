# VP-17 — Operations review Fraud trên Chrome/API v1

Baseline audit-E2E@470e62a sạch. Bắt đầu 04/12/2026 22:23 +07:00. Đã đối chiếu AGENTS, VP-17/16/18, nhóm 06, FE-06, OPS-FRAUD, API §8.7, Fraud design và Security §5. Truy vết E2E-FRD-02, FET-10/13, FR-048, AC-026/027.

Bốn quyết định và quyền FRAUD_REVIEW theo contract v1. Giữ dữ liệu tiền và ledger. Ma trận C3 tổng của VP-18 còn task riêng.

## Sửa lỗi và kết quả

- Sửa backend 500 khi review cờ có `matched_value` SQL NULL. Mapper đường khóa NOWAIT từng đưa null vào Jackson. Giữ SQL NULL hợp lệ theo schema và thêm ca hồi quy cạnh tranh với matched_value null.
- Operations dùng hộp xác nhận ALLOW/BLOCK/ESCALATE/CLOSE, notes theo schema, giữ filter và tải lại list. Hiển thị quyết định, reviewer và thời điểm server. Trong lúc chờ response khóa submit đồng bộ; 409, 5xx, timeout và mất kết nối yêu cầu GET xác định trạng thái trước khi cho xử lý tiếp. ESCALATE giữ khả năng chuyển terminal ở lần kế tiếp.
- Chrome + API v1 thật, MSW tắt, PostgreSQL16 và actor tổng hợp. Bốn quyết định trả 200; reload giữ đúng trạng thái. OPEN → UNDER_REVIEW → CLOSED đạt. Stale modal trả 409 và đọc lại, không gửi lại. Case BLOCK commit 200 trước khi proxy browser bỏ response, sau đó GET thấy terminal và đúng một C2.
- Admin và Auditor không có nút ghi, POST đều 403. Customer 403 và anonymous 401. Hai 403 Admin/Auditor còn thiếu C3 bền theo correlation, giao VP-18. [Quan sát C3](browser-03/c3-observation.json).
- File digest nghiệp vụ trước/sau giống nhau đối với transfer, balance, ledger, movement, usage, limit, approval, idempotency, reservation, effect và outbox. [Trước](browser-03/money-before.json) · [Sau](browser-03/money-after.json). [Kết quả Chrome/API](browser-03/result.json) · [ALLOW](browser-03/01-allowed.png) · [BLOCK](browser-03/02-blocked.png) · [ESCALATE](browser-03/03-escalated.png) · [CLOSE](browser-03/04-closed.png).

Lượt Chrome đầu dừng ở selector Ant Design, lượt thứ hai tái hiện 500 ở đường ghi thật; lần thứ ba dùng JAR sửa và stack synthetic mới, exit 0. Đã dừng container/network riêng sau khi ghi evidence.

## Gates

**BE 51/51** PostgreSQL/JUnit, gồm cuộc đua terminal đúng một reviewer thắng, lock conflict và quyền HTTP. **FE 271/271**, Node 22.14.0, ESLint, TypeScript, OpenAPI, Prettier và Vite build đạt. Vite cảnh báo chunk >500 kB. [BE JUnit](backend-junit-summary.json) · [FE](frontend-test-summary.json).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \\
 --tests '*FraudFlagIT' --tests '*FraudJpaRepositoryIT' --tests '*ReviewFraudFlagRequestTest' \\
 --tests '*IdentityTransportSecurityIntegrationTest'
./node_modules/.bin/eslint . --max-warnings=0
./node_modules/.bin/tsc -b
node scripts/check-api.mjs
./node_modules/.bin/prettier --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=/tmp/vp17-final-fe.json
./node_modules/.bin/vite build
```

[Cách chạy browser](<../../../vu phuong/qa/vp17/README.md>). Phần E2E review và C2 trong VP-17 đạt QA; C3 đã bàn giao VP-18.

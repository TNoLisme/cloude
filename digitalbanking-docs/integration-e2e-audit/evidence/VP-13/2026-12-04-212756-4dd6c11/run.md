# VP-13 — FET-09: maker–checker hạn mức trên API v1

| Hạng mục | Giá trị |
|---|---|
| Revision nền | `audit-E2E@4dd6c118ba7fb92cec6c484c684d714a92186089` + metadata VP-13 từ lượt trước đang ở working tree. Lượt này thêm triển khai BE/FE và runner, chưa commit. |
| Ngày và chỉ đạo | 04/12/2026 Asia/Ho_Chi_Minh. Người dùng yêu cầu “xử lý hết trong phạm vi có thể làm, nếu việc đó là của task khác thì thôi còn không thì phải xử lý hết”. |
| Căn cứ | BRD BP-005/BR-039/BRL-008/032, SRS UC-011/FR-033/051, API §§3.4–3.6/5.6/6.5/7.2.14/8.5/8.8.4–5, Modules §10/12, Security §5 và DEC-AUDIT-002. |
| Contract | OpenAPI v1.2.0; SHA-256 `dfdb8d54cbdcfbee7d246eec68733941186f4da6b94107869877b075110f47ec`. |
| Truy vết | FET-09, E2E-ADM-01A/B/C, FR-033/051, AC-017/019/028. |

## Quyết định trong phạm vi VP-13

- Maker dùng workspace khách hàng theo ID đã có, dùng kết quả GET hồ sơ và tài khoản để xác định target. Giữ API sở hữu quyền và ownership. Maker/chức vụ staff dùng map MVP từ API §3.4–3.5. Checker cần detail nhìn thấy theo scope, CHECKER, PENDING và khác maker; backend re-check authority, version và khóa.
- Bổ sung projection LIMIT_CHANGE `proposed` và `current` từ provider Limit qua `limit.api.LimitRules` sau khi đã kiểm scope approval. `current` ở đúng scope, mốc đọc PENDING, null khi provider xác nhận chưa có config và bỏ qua khi provider vắng. Format phẳng tương thích được giữ; không xuất expectedVersion hoặc result lịch sử giả.
- Dùng chung hộp xác nhận và flow `SENSITIVE_ACTION` cho proposal/decision. Transport giữ key, canonical body và proof theo intent trong bộ nhớ. Chặn double click đồng bộ, chủ động xử lý Retry-After và 409; refetch từ BE sau quyết định. Mặc định khách hàng và C2 giữ theo hợp đồng. VP-11/18 tiếp tục sở hữu provisioning/backfill và phạm vi audit activation, VP-15 sở hữu role mutation.

## Kiểm tra

| Ca | Kết quả |
|---|---|
| Maker → OTP → PENDING | Chrome submit từ hồ sơ có target exact-ID. 428 rồi verify 200 và POST 201. Key/body giữ nguyên và challenge header đúng. Customer giữ limit cũ. |
| Quyền | Maker thấy action khóa trên yêu cầu của mình, auditor bị chặn khi mở direct URL và POST trực tiếp trả 403. BE suite kiểm cả self-approve của actor có privilege, stale/replay/proof binding và rollback. |
| Checker APPROVE và cutover | Checker thấy current version 1 và proposed. Browser approve 200 APPLIED sau OTP; GET customer trước cutover vẫn 20M/50M và sau cutover là 5M/20M. PostgreSQL chốt khoảng hiệu lực nối liền và audit C2. |
| Checker REJECT | Proposal thứ hai → OTP → 200 REJECTED. Chrome thấy REJECTED; GET customer và usage giữ nguyên, config thứ hai không ACTIVE. C2 REQUESTED/REJECTED đúng một lần. |
| Double click và lỗi policy | Cả bốn thao tác browser cố ý click đôi khi verify, mỗi thao tác có đúng 2 POST ghi gồm 428 và continuation. Tests FE kiểm đúng trần, +0,01, response 422/503 giữ dữ liệu và retry cùng key/body. |

**FET-09 trên Chrome/API v1 QA đạt.** Java 21, PostgreSQL 16/Flyway, Chrome 152 và sandbox synthetic riêng. [Kết quả browser](browser-02/result.json) · [Ảnh APPLIED](browser-02/01-applied.png) · [Ảnh sau cutover](browser-02/02-cutover.png) · [Ảnh REJECTED](browser-02/03-rejected.png) · [Snapshot approve](browser-02/db-approval-1.json) · [Snapshot reject](browser-02/db-approval-2.json).

**Hồi quy:** BE **89/89**, Node 22.14.0 FE **270/270** cộng ESLint, tsc, OpenAPI, Prettier và build đạt. Lượt Vitest mặc định parallel timeout ở ca preview Transfer; chạy lại với 2 worker đạt. Build báo chunk >500 kB. [JUnit BE](backend-junit-summary.json) · [Test FE](frontend-test-summary.json).

Lượt Chrome đầu dừng ở proposal thứ hai khi Vite HMR xảy ra trong lúc chờ response; giữ ảnh đã chụp, runner chưa ghi result vì promise timeout từ lượt đó. Lượt xác nhận dùng DB synthetic mới, sửa runner chờ response đồng thời và đếm POST. Đã dừng Vite và gỡ container/network của cả hai project, giữ volume QA riêng.

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \
 --tests '*ApprovalReadHttpPostgreSqlIntegrationTest' \
 --tests '*ApprovalQueryServiceTest' \
 --tests '*AdminMakerCheckerPostgreSqlIntegrationTest' \
 --tests '*LimitApprovalHttpPostgreSqlIntegrationTest'
./node_modules/.bin/eslint . --max-warnings=0
./node_modules/.bin/tsc -b
node scripts/check-api.mjs
./node_modules/.bin/prettier --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=/tmp/fet09-final-fe-retry.json
./node_modules/.bin/vite build
```

[Cách chạy Chrome](<../../../vu phuong/qa/vp13/README.md>). Evidence đáp ứng lát VP-13 trên QA; không gán kết quả provisioning/backfill cho VP-11 hoặc đóng xác minh audit activation của VP-18.

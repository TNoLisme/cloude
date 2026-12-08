# Phiếu VP-13 — FE maker–checker hạn mức

| Mục | Giá trị |
|---|---|
| Lượt chạy | 04/12/2026 21:08 +07:00; `audit-E2E@4dd6c118ba7fb92cec6c484c684d714a92186089`; worktree sạch sau commit VP-12 |
| Contract | OpenAPI v1.2.0, SHA-256 `1deb775bfe5f107ba0d749eb67c8148ff2d94765a91a744fd756aa0d1ca66002` |
| Nguồn | AGENTS, checklist VP-13/15, FE README/roadmap/lifecycle, FE-05, GAP-03/07/08, STAFF-LIMIT/STAFF-APPROVAL-DETAIL, API §§5.6/6.5/7.2.14/8.5/8.8.4–5, Security §5, DEC-AUDIT-002, nhóm 05 |
| Truy vết | FET-09, E2E-ADM-01A/B/C, UC-011, FR-033/051, AC-017/019/028 |
| Phạm vi | Đối chiếu schema, target/capability; phần hiển thị metadata theo contract đã duyệt độc lập với mutation. |

## Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Điều kiện mở lại |
|---|---|---|
| GAP-07-B/C, capability | Session v1 trả roles và privileges, không trả permission ghi. Baseline M4 chỉ cho phép role mở khu vực staff và API tự kiểm quyền, chưa chốt mapping action write. | Người phụ trách FE/Security xác nhận cơ chế capability hoặc ma trận action theo scope trước khi tích hợp mutation. |
| Payload GET approval | API §7.2.14 và §8.8.4 nói checker dùng current/proposed. Runtime trả payload phẳng và bỏ expectedVersion; OpenAPI vẫn để object tự do. | Owner BE xác nhận projection v1 theo requestType và allowlist checker được phép dùng; chưa render payload raw. |
| Nguồn target | `getAdminCustomer` và `getAdminCustomerAccounts` đọc exact ID có kiểm quyền; tìm kiếm rộng GAP-03 còn mở. | Chốt dùng exact-ID entry với hai operation đã có hoặc cung cấp contract nguồn chọn khác, kèm điều kiện phân quyền. |
| Readiness nền | VP-10 trần BE/HTTP đạt. VP-12 QA cutover đạt. VP-11 chưa mở lifecycle/backfill production. | QA synthetic có thể tiếp tục độc lập. Chưa có nghiệm thu FET-09 hoặc mốc merge. |

Đã hỏi người điều hành trong chat về phần contract còn thiếu; phần thay đổi độc lập trong tracker vẫn có thể tiến hành.

Người dùng trả lời ngày 04/12/2026 **“Tuân thủ BRD/SRD”** trong chat. Đã đối chiếu BRD BP-005, BR-039, BRL-008/032 và SRS UC-011, FR-033/051. Nguồn quy định xác thực, maker khác checker, scope và audit, chưa bổ sung schema projection/checker capability. Exact-ID vẫn có endpoint đọc với quyền tương ứng; chưa ghi nhận duyệt nguồn chọn hoặc policy ghi mới.

## Thay đổi và kiểm chứng

Giữ workspace staff v1 làm reference chính. Refero trả `NO_SUBSCRIPTION`; dùng hướng dẫn typography cho giao diện tác nghiệp và bố cục Panel/Descriptions đã có. Các trường tên người xử lý, mốc quyết định và mốc áp dụng xuất hiện khi GET có giá trị. Không render payload/result tự do.

| Mức | Quan sát |
|---|---|
| UI test | Bao phủ APPLIED/REJECTED/PENDING. Chỉ GET, hiển thị metadata chịu schema, nút ghi bị khóa. |
| Chrome + API thật | Kiểm workspace checker cho PENDING và APPLIED. Fixture tạo/duyệt qua API thật với hai actor khác nhau, OTP và CSRF hiện hành. Không có POST Admin từ trang. [Kết quả](browser-02/result.json) · [Ảnh PENDING](browser-02/01-pending.png) · [Ảnh APPLIED](browser-02/02-applied.png). |
| Contract tại runtime | GET PENDING/APPLIED chỉ có các key phẳng customerId/accountId/perTransactionLimit/dailyLimit/currency/effectiveFrom/reason. Không có current/proposed/result trong hai response GET đã kiểm. GET session checker trả role ADMIN và privilege CHECKER, không có field authority ghi. |
| PostgreSQL | Snapshot approval APPLIED có maker/checker khác người, C2 REQUESTED và APPROVED đúng một lần, một config CUSTOMER ACTIVE 5M/20M, không có counter usage. [DB](browser-02/db-approval.json). |
| BE regression | **80/80** ca đạt trên PostgreSQL16, gồm AdminMakerChecker, LimitApprovalHTTP, AdminOpenApiContract, AdminAC028 và architecture. [JUnit](backend-junit-summary.json). |

[Lượt Chrome đầu](browser-01/result.json) đọc được PENDING, fixture decision nhận 403 sau khi UI bootstrap xoay CSRF. Runner lấy lại token qua GET session trước khi ghi fixture và thử lại trên cùng DB synthetic, tạo approval thứ hai. Snapshot ghi riêng approval APPLIED của lượt thành công và config pending còn lại của lượt đầu. Dừng project QA sau snapshot.

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \\
  --tests '*AdminMakerCheckerPostgreSqlIntegrationTest' \\
  --tests '*LimitApprovalHttpPostgreSqlIntegrationTest' \\
  --tests '*AdminOpenApiContractTest' \\
  --tests '*AdminAc028AcceptancePostgreSqlIntegrationTest'
```

[Cách chạy Chrome](<../../../vu phuong/qa/vp13/README.md>).

## Review và phần còn mở

Metadata chỉ đọc đã được đối chiếu bằng Chrome/API thật. Form maker, quyết định checker trong UI và FET-09 còn cần contract projection, nguồn target và authority đã chốt. Provisioning/backfill production thuộc VP-11/18. Chưa có xác nhận review UI ghi, tích hợp hoặc merge.

### Gate FE

Node **22.14.0** theo package, dùng các binary đã cài trong `node_modules`. ESLint, TypeScript build, OpenAPI v1/v2, Prettier, Vitest **268/268** và Vite build đạt. Build có cảnh báo chunk >500 kB. Hai lần chạy môi trường Node 24.18.0 gặp 42 lỗi ở các suite mock/v2; chạy lại đúng version ghim cho kết quả xanh. [Báo cáo test đã lọc](frontend-test-summary.json).

```sh
./node_modules/.bin/eslint . --max-warnings=0
./node_modules/.bin/tsc -b
node scripts/check-api.mjs
./node_modules/.bin/prettier --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
./node_modules/.bin/vitest run --reporter=json --outputFile=/tmp/vp13-node22-test.json
./node_modules/.bin/vite build
```

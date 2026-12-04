# VP-14 — Audit các luồng đọc v1

Bắt đầu 04/12/2026 21:54 +07:00, `audit-E2E@428562b187558d4c0d1e131424a3e4c83d0e527b`, worktree sạch. OpenAPI v1.2.0 SHA-256 `dfdb8d54cbdcfbee7d246eec68733941186f4da6b94107869877b075110f47ec`.

Nguồn: AGENTS, VP-14, audit nhóm 02/04, FE-02/04/06, tracker GAP-03/07, API §§3.5–3.6/8.2/8.3/8.4/8.8.5, Modules, Security §5. FET-03/08/10/13 và E2E-CUST-01/02, E2E-OPS-01/02. Chỉ kiểm hệ thống local và dữ liệu tổng hợp.

## Ma trận entry → operation → scope

| Entry v1 | API | Role và scope |
|---|---|---|
| Dashboard, hồ sơ, danh sách và tài khoản customer | `getMyProfile`, `listAccounts`, `getAccount` | CUSTOMER self. Tài khoản khách khác 403, ID không có 404. |
| Lịch sử, chi tiết và tra kết quả customer | `listTransactions`, `getTransaction`, `getTransfer` | CUSTOMER tham gia giao dịch; tài khoản filter thuộc mình. ID/reference ngoài scope 403. |
| Staff exact-ID | `getAdminCustomer`, `getAdminCustomerAccounts`, `getAccount` | Operations/Admin đọc hồ sơ, tài khoản. Auditor đọc danh sách và chi tiết tài khoản; GET hồ sơ 403 theo DEC-INT-008. |
| Staff tra mã tham chiếu | `getTransfer` | Operations/Admin/Auditor read single-bank, quyền server. API `listTransactions`, `getTransaction` cũng kiểm HTTP theo cùng ma trận. |
| Danh sách và chi tiết approval | `listApprovals`, `getApproval` | Operations/Admin thấy yêu cầu mình tạo. CHECKER thấy thêm loại được phép; filter chỉ thu hẹp. Ngoài scope hoặc ID vắng 404. Auditor và Customer không được đọc. |

## Thay đổi và kiểm chứng

- Nối account detail từ danh sách staff và tra cứu transfer theo reference qua API hiện có. Auth bootstrap hỗ trợ deep link, reload. Tái sử dụng component account detail và formatter tiền. Verify ID phản hồi khớp với URL. Giữ card, form, màu và trạng thái điều hướng từ design system của workspace. Tái sử dụng hướng dẫn thiết kế của Refero và bố cục repo; connector không có trong session.
- Giữ metadata approval maker/checker/mốc thời gian v1 và projection được phép của VP-13. Kiểm cả LIMIT_CHANGE và ROLE_CHANGE, không render JSON tự do.
- Lượt Chrome đầu dừng khi bấm menu tài khoản từ trang hồ sơ vừa tải riêng. Danh sách tài khoản chưa chạy trên route hồ sơ, khiến menu quay về dashboard. Sửa để query list độc lập khi mở hồ sơ; ca sau dùng entry dashboard/card đúng checklist. Lượt FE đầu chạm assertion cũ về danh sách GET khi vào hồ sơ; cập nhật test để kiểm GET độc lập với hồ sơ.
- Chrome dùng một giao dịch thật 2.100,01 VND để kiểm DEBIT/CREDIT, 22 row history synthetic chỉ đọc và hai approval fixture. Sau setup, PostgreSQL snapshot READ ONLY trên tiền, sổ cái, chuyển tiền, idempotency, reservation, effect, usage/config, approval và outbox. Snapshot trước/sau giống nhau.

### Backend và ma trận audit

PostgreSQL Testcontainers **108/108** đạt, Java 21, Gradle 8.14.3. [JUnit BE](backend-junit-summary.json).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \\
  --tests '*SessionCustomerAccountReadPostgreSqlIntegrationTest' \\
  --tests '*ApprovalReadHttpPostgreSqlIntegrationTest' \\
  --tests '*TransferT2PostgreSqlIntegrationTest'
```

Hai deny approval Auditor trả HTTP đúng (403) nhưng thiếu C3 bền cùng correlation khi đọc PostgreSQL. Sáu response 403 khác ở lượt này có C3. 404 được theo dõi riêng. [Quan sát theo correlation](browser-03/c3-observation.json). [VP-18](<../../../vu phuong/tasks/VP-18.md>) nhận hạng mục C3 và không thay kết luận scope 403/404 của VP-14.

### Bàn giao theo task

- **VP-23** nhận quyền profile Auditor giữa SRS và contract đã chốt, phone/user search và các scope chưa được công bố. Nguồn hiện hành và phản hồi 403 đã kiểm qua API thật.
- **VP-11/12** sở hữu default/usage/cutover hạn mức customer. **VP-13/15** sở hữu mutation approval. VP-14 chỉ đọc.
- Lỗi 404 ngoài OpenAPI đã ghi từ nhóm 02 thuộc GET hạn mức, chuyển **VP-21** để đồng bộ contract; không thuộc các GET VP-14.

[Cách chạy Chrome](<../../../vu phuong/qa/vp14/README.md>).

### Gate FE

Node 22.14.0, **270/270** Vitest với 2 worker. ESLint, TypeScript, OpenAPI v1/v2, Prettier và Vite build đều đạt. Build báo cảnh báo chunk >500 kB. [Kết quả FE](frontend-test-summary.json).

```sh
./node_modules/.bin/eslint . --max-warnings=0
./node_modules/.bin/tsc -b
node scripts/check-api.mjs
./node_modules/.bin/prettier --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js
./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=/tmp/vp14-final-fe.json
./node_modules/.bin/vite build
```

### Chrome/API thật

**Đạt 46 lượt có correlation** gồm 31 HTTP 200, 8 HTTP 403 và 7 HTTP 404. Browser kiểm trang 20+2 dòng, ngày Việt Nam đổi sang UTC đúng biên, chi tiết/back/reload và lịch sử DEBIT/CREDIT. Kiểm cả ba role staff, hai loại approval, đổi Customer A→B và Checker→Auditor trong cùng context. [Kết quả](browser-05/result.json) · [Tra cứu staff](browser-05/05-staff-transfer.png) · [History trang 2](browser-05/02-history-page-2.png) · [Scope sau đổi phiên](browser-05/07-staff-session-switch.png). [Snapshot trước](browser-05/db-before.json) và [sau](browser-05/db-after.json) bằng nhau.

Lượt browser-04 runner bắt nhầm response accounts đang trả từ trang hồ sơ trước khi điều hướng; đã chờ request hồ sơ kết thúc rồi chạy lại và lấy bằng chứng browser-05 cho source cuối. C3 read-only được chụp ở browser-03 trước khi restart stack để xác minh thay đổi style. Các lượt dùng cùng DB synthetic. Vite và container/network QA đã dừng sau kiểm chứng.

**Trạng thái VP-14:** phạm vi đã có API/contract đạt. Ba hạng mục ngoài phạm vi đã có task nhận ở trên. Không đánh dấu phần quyền profile Auditor trong SRS là đã nghiệm thu.

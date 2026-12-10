# Phiếu chạy FE-02-01-ACCOUNT-UI / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-02-01 / FE-02-01-ACCOUNT-UI |
| FE SHA / working tree | Nền 8e7429ebcb6baff0809710440c1277e829dce054; chưa commit. Tree đầu vào dirty: DECISIONS.md, guide local, tracker; untracked .pnpm-store/, .tmp/, backend/bin/, evidence FE-REL-V1-LOCAL-SYNC/. Giữ nguyên thay đổi có sẵn. |
| BE / môi trường | Không sửa BE; kiểm chứng FE với dữ liệu tổng hợp |
| Contract | OpenAPI v1 1.9.0; SHA256 29E16AA2324E04AB2959A197427EE495C94723436FF9170115B85D168B47FE88; listAccounts/getAccount/listTransactions |
| Mức chứng minh | Đọc source / component / Chrome + MSW synthetic |
| Nguồn đã đọc | README, tracker FE-02-01/FE-04-01 và GAP-05/07; roadmap; lifecycle; template; FE-02/04; CUST-ACCOUNT; standards UI/API/security/testing; common SRS, API contracts, security, Modules contract; YAML AccountSummary/AccountDetail |
| Phạm vi | Chỉ UI thông tin tài khoản theo ảnh tham chiếu trong chat hiện tại |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ / quyết định người dùng | Tiếp tục |
|---|---|---|
| UI | Chat 10/12/2026: “không hiển thị các mốc thời gian như ngày mở, cập nhật, trạng thái và mã khách hàng”; “phần xuất pdf dự án không có thì không cần chức năng đó”; “chỉ chỉnh sửa UI chứ không sửa BE”. Ảnh là tham chiếu cấu trúc/field, không dùng số tài khoản/tên/số dư trong ảnh làm fixture. | Có |
| Dữ liệu | Số tài khoản giữ masked từ server; tên từ auth.user.displayName của customer self. Tổng số dư khả dụng dùng BigInt; không thay contract/quyền. | Có |
| Lịch sử | Dùng route/filter hiện có, from inclusive/to exclusive theo UTC+07. Không thêm export hoặc API. | Có |

## 3. Thay đổi và kịch bản

Đã triển khai: tổng số dư dạng vòng, danh sách tài khoản, che/hiện số dư và form tài khoản/khoảng ngày → lịch sử hiện có. Loading/error/empty độc lập; detail 403/404 không hiển thị dữ liệu.

## 4. Đối chiếu hoàn thành

Các lệnh chạy tại digitalbanking-frontend trên Windows, Node22.14.0/pnpm10.34.9, ngày10/12/2026 Asia/Bangkok, bản working tree chưa commit.

| Kiểm tra | Kết quả thực tế |
|---|---|
| pnpm check | lint/typecheck/api:check (v1+v2)/format:check đạt; full test mặc định dừng thủ công vì tải/chậm, không ghi full check đạt |
| pnpm test --maxWorkers=1 src/features/accounts/v1/AccountInformation.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx | 9 pass/1 timeout20s ở test dashboard, không có assertion failure |
| pnpm test --maxWorkers=1 --testTimeout=60000 src/features/accounts/v1/AccountInformation.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx | PASS 2 files/10 tests, 70.43s, bắt đầu04:44:59; test từng timeout đạt11.313s khi chạy lại |
| pnpm lint; pnpm typecheck; pnpm build | PASS sau thay đổi cuối; build có cảnh báo dependency Zod annotation và chunk >500kB |
| pnpm format:check | PASS sau thay đổi cuối |
| node .tmp/account-ui-browser.cjs | PASS Chrome headless + MSW, 1440/768/360, không tràn ngang; che/hiện, không metadata/export, accountId/from/to UTC trong route lịch sử; không pageerror. Chạy lại sau sửa đơn vị thẻ tài khoản đạt. |
| git diff --check | PASS; chỉ cảnh báo chuẩn hóa LF→CRLF trong docs |
| pnpm test --maxWorkers=1 --testTimeout=60000 | PASS 65 files + 2 skipped; 436 tests pass + 2 skipped; bắt đầu04:46:18, 603.18s. [Log đầy đủ](full-tests.log). |

FET-03/08/14 chỉ chứng minh subset UI bằng fixture. Không nghiệm thu API thật hoặc BE invariant.

Ảnh thật từ MSW: [desktop](account-1440.png), [tablet](account-768.png), [mobile](account-360.png); [browser result](browser-result.json). Đã xem trực tiếp ảnh desktop/mobile. Preview đã mở thành công: http://127.0.0.1:5198/customer/accounts/3001?uiuxPreview=v1 (pnpm dev:mock --port5198).

## 5. Tài liệu và review

Đã cập nhật CUST-ACCOUNT, FE-02, FE-04, tracker và DECISIONS trong cùng thay đổi. Người dùng chưa duyệt kết quả UI; chưa có PR/merge.

## 6. Kết quả lần chạy

Chờ review UI/mock. Checks FE và Chrome + MSW đạt trong phạm vi trên. Không kiểm API thật, không sửa BE/schema/mocks, không push/merge hoặc đóng task cha. Kết thúc10/12/2026 khoảng04:57 UTC+07; source chưa commit trên nền8e7429e, giữ thay đổi cũ trong guide/local-sync và cache/tmp/backend/bin. Preview MSW tại cổng5198 được giữ để người dùng xem.

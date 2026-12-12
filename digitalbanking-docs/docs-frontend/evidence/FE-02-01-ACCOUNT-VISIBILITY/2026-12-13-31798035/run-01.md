# Phiếu chạy FE-02-01-ACCOUNT-VISIBILITY / run-01

## 1. Định danh và đầu vào

13/12/2026 Asia/Bangkok, Codex. [Tracker](../../../management/03-work-tracker.md) FE-02-01, SELF-FULL-NUMBERS, FE-03 và FE-04, FET-03/14. HEAD 317980356c22004fb369ea2d8fad19ae276eeab7, working tree đã có thay đổi staff, tài khoản, chuyển tiền, điều hướng, tài liệu và tệp chưa theo dõi. Mức chứng minh FE, mock. Không sửa BE. OpenAPI v1.10.0 tại checkout này, GET /accounts và /accounts/{id}, GET /customers/me.

Nguồn đã đối chiếu gồm README, tracker/GAP, roadmap, lifecycle và template, FE-01/02/03/04, standards UI/API/security/testing, CUST-HOME/ACCOUNT/PROFILE/TRANSFER/HISTORY, DEC-SELF-FULL-NUMBERS-20261212, common 07 và design 04 security. Giữ quyền truy cập dữ liệu và giới hạn bảo mật của quyết định 12/12.

## 2. Kiểm tra sẵn sàng

Chat người dùng 13/12/2026 “đối với số tài khoản thì ban đầu cũng được che hết nhưng nếu muốn xem thì nhấn mắt, còn stk ở màn thông tin tài khoản thì cùng trạng thái xem hoặc che với các thành phần kia còn ở màn hồ sơ thì cứ hiện và bỏ nút " về khu vực làm việc "”. Thay đổi hiển thị STK chính chủ trong phiên khách hàng. Nút nêu trên nằm trong khung Bảo mật dùng chung. Không đổi quyền staff, người nhận, dữ liệu giao dịch hay hợp đồng.

## 3. Thay đổi và kịch bản

Dùng ownerNumber, AccountVisibilityButton và AccountNumberField. Trạng thái trong bộ nhớ từng màn. Che hết chữ số ban đầu, nếu cần phân biệt nhiều tài khoản thì dùng thứ tự TK 1, TK 2. Khi mở chỉ dùng số do máy chủ cung cấp, nếu thiếu số đầy đủ thì chỉ hiện bản che. Trang chủ có nút riêng cho số và số dư. Thông tin tài khoản đồng bộ số dư, danh sách, ô tra cứu bằng một nút. Hồ sơ giữ nguyên. Bộ chọn nguồn, nhận cùng chủ, lịch sử và hạn mức v1 có nút mắt, không gửi số tài khoản qua URL. Xem lại giao dịch che lại các bộ chọn. Nút điều hướng được gỡ riêng cho khách hàng trong SecurityWorkspaceShell.

Tái lập theo [hướng dẫn](../../../guides/01-local-development.md). Dùng MSW dev, chủ tài khoản tổng hợp 3001 theo UIUXPreview. Từ digitalbanking-frontend đặt `$env:VITE_ENABLE_MOCKS='true'` trong PowerShell rồi chạy `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5196 --strictPort`. Cổng 5199 đã có tiến trình nên dùng 5196. Từ gốc dự án chạy `node digitalbanking-docs/docs-frontend/evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/browser.cjs`. Kịch bản chặn mọi /api/ lọt ra khỏi MSW. Dừng máy chủ kiểm thử khi xong.

## 4. Đối chiếu hoàn thành

Ngày 13/12/2026 Asia/Bangkok. Các lệnh FE chạy trong digitalbanking-frontend. FET-03/14 và hồi quy luồng xem lại. Không đổi xử lý OTP, sổ cái, API hoặc quyền.

- [Kiểm chứng Chromium](browser.json) khoảng 02h04–02h06, [kịch bản](browser.cjs) đạt cả 3 kích thước 1440, 768, 360 px. Số biến mất khỏi DOM khi che. Đã kiểm tra hiện, ẩn lại, đi từ trang chủ tới chi tiết, hồ sơ hiện số, bộ lọc thu gọn, số đối tác vẫn che, điều hướng Bảo mật. Không có lỗi trang hoặc lời gọi API ra ngoài MSW. Đã sửa số dư nguồn bị rút gọn ở 360 px rồi xem lại ảnh. Không dùng dữ liệu thật.
- [Lượt đầu](tests.log) 01h56, `node node_modules/vitest/vitest.mjs run src/features/accounts/v1 src/features/history/v2/HistoryView.test.tsx src/features/transfers/v1/M5TransferPage.test.tsx --maxWorkers=2`. Vitest tìm được 4 tệp ở accounts/v1, 17/18 đạt, phần kiểm tra nhập và xem lại hết thời gian. Hai đường dẫn test riêng history/transfer không có tệp tương ứng.
- [Lượt tuần tự](tests-final.log) 02h00, `node node_modules/vitest/vitest.mjs run src/features/accounts/v1 src/features/transfers/v1/M5TransferPage.advisory.test.tsx --maxWorkers=1`. 19/21 đạt, gồm kiểm tra nhiều tài khoản, nguồn và nhận cùng chủ độc lập rồi che lại. Hai ca trong dashboard chạm 20 giây. Đã thay cách tìm nút trong bài kiểm thử bằng truy vấn nhãn và nút cụ thể, không tăng thời gian chờ.
- [Chạy lại dashboard](dashboard-retry.log) 02h04, `node node_modules/vitest/vitest.mjs run src/features/accounts/v1/V1CustomerDashboard.test.tsx --maxWorkers=1 -t "integrated M5 form|reads masked v1 accounts|scopes recent transactions"`. Đạt 5/5 gồm hai ca trước đó, 5 ca ngoài bộ lọc. Cả 21 ca liên quan đã có kết quả đạt qua các lượt. Chưa chạy lại toàn bộ bộ kiểm thử FE.

| Ảnh dữ liệu tổng hợp | 1440 | 360 |
|---|---|---|
| Trang chủ | [Xem](home-1440.png) | [Xem](home-360.png) |
| Thông tin tài khoản khi che | [Xem](account-1440.png) | [Xem](account-360.png) |
| Thông tin tài khoản khi mở | [Xem](account-visible-1440.png) | [Xem](account-visible-360.png) |
| Hồ sơ | [Xem](profile-1440.png) | [Xem](profile-360.png) |
| Tài khoản nguồn | [Xem](transfer-1440.png) | [Xem](transfer-360.png) |
| Bộ lọc lịch sử | [Xem](history-1440.png) | [Xem](history-360.png) |
| Bộ lọc hạn mức | [Xem](limits-1440.png) | [Xem](limits-360.png) |

Các bước kiểm tra từ 02h03 đến 02h07 đều có mã thoát 0. Tệp log trống khi lệnh thành công không in kết quả. Vite cảnh báo kích thước gói AuthApiApp trên 500 kB. [Định dạng lần đầu](pretty.log) và [lần bổ sung](pretty-final.log) dùng Prettier.

- [types](types.log) `node node_modules/typescript/bin/tsc -b`
- [lint](lint.log) `node node_modules/eslint/bin/eslint.js . --max-warnings=0`
- [api](api.log) `node scripts/check-api.mjs`
- [format](format.log) `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js`
- [build](build.log) `node node_modules/vite/bin/vite.js build`

## 5. Tài liệu và review

Đã cập nhật DEC-ACCOUNT-VISIBILITY-20261213, FE-01 đến FE-05, chuẩn UI và bảo mật, điều hướng chung, thiết kế CUST-HOME/ACCOUNT/PROFILE/HISTORY/TRANSFER/LIMITS, hướng dẫn chạy cục bộ và tracker. Chờ người dùng xem giao diện. Chưa có xác nhận nghiệm thu tích hợp, PR hoặc merge.

## 6. Kết quả lần chạy

Đã triển khai ở FE v1 trên working tree chưa commit. Kiểm thử thành phần và Chromium dùng dữ liệu tổng hợp. Chưa xác nhận API thật hoặc cơ chế bảo mật BE trong lượt này. Giữ mở các task cha và phần tích hợp. Không push hoặc merge.

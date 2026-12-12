# Phiếu chạy FE-STAFF-VI / run-01

## 1. Định danh và đầu vào

Ngày 13/12/2026 (Asia/Bangkok), Codex. FE-05-02, FE-06-02, FE-07-01, FE-08-01 theo [tracker](../../../management/03-work-tracker.md). Git HEAD 317980356c22004fb369ea2d8fad19ae276eeab7. Working tree có sẵn thay đổi staff, giao dịch, FE-STAFF-RESPONSIBILITIES, tài liệu, evidence và file chưa theo dõi. Không sửa BE. OpenAPI v1.10.0 theo SHA nền.

Đã đọc README, tracker và GAP-07/11/12, đặc tả FE-05/06/07/08, design STAFF-APPROVAL-LIST/DETAIL, OPS-FRAUD, STAFF-AUDIT, ADMIN-ROLES, shared layout, FE-UI-02/04/05, FE-AUTH-02, FE-TEST-03, roadmap, lifecycle và template. Đối chiếu 07 §8.3/8.6–8.8, design security, fraud detection, SRS và OpenAPI listApprovals, getApproval, listFraudFlags, advisory assessments, searchAudit, getAuditRecord, exportAudit. Danh mục AuditAction được đối chiếu với BE cùng checkout.

## 2. Kiểm tra sẵn sàng

Người dùng trong chat 13/12/2026 kèm 5 ảnh yêu cầu chuyển các thành phần tiếng Anh sang tiếng Việt dễ hiểu theo nghiệp vụ, bố cục chuyên nghiệp, ít màu sắc cho banking. Đã rõ phạm vi trình bày. Giữ mã API, quyền, masking và phân biệt cảnh báo trước chuyển tiền với thẩm định cờ. Không tự quyết GAP nghiệp vụ.

## 3. Thay đổi và kịch bản

Phạm vi v1 gồm FE-05-02, FE-06-02, FE-07-01 và FE-08-01. Đồng bộ tên trường ở tra cứu FE-04-01-STAFF-LOOKUP, FE-06-01 và đề xuất hạn mức. Đã đối chiếu thêm FE-04 §Staff, STAFF-TX, OPS-CUSTOMER và schema CustomerStatus, AccountStatus. Dùng nhãn tiếng Việt theo mã, giữ nguyên kiểu và giá trị truyền đi. Mã tự do chưa có tên được giữ để đối chiếu. Tên SystemOne và mã giao dịch được giữ. Không đổi nội dung nhật ký, dữ liệu che, điều kiện duyệt hay quyền.

- staff-labels.ts, StaffRecords.tsx và staff-appearance.css dùng chung tên nghiệp vụ, dòng yêu cầu, nhãn trạng thái và phân trang.
- V1StaffWorkspace, MakerCheckerWorkspace và các thành phần quyết định dùng tên vai trò, đặc quyền, loại yêu cầu, trạng thái và người xử lý bằng tiếng Việt. Hiển thị thời điểm hiệu lực đúng chuỗi đã nhập ở bước đối chiếu.
- FraudReviewDialog và danh sách cờ dùng tên loại quy tắc, mức độ, trạng thái và quyết định. AdvisoryAssessmentTracePanel tách thông tin từng lượt, tiền và tài khoản đã che, kết luận và điểm. Đưa mã giải thích và dữ liệu kỹ thuật vào mục có thể mở.
- AuditSearch, audit-labels và AuditExportAction dịch tên sự kiện, chủ thể và bộ lọc. Chi tiết có mã hành động gốc, mã băm và mã truy vết. Bảng chuyển sang bản ghi xếp dọc khi thiếu chỗ.

### Tái lập

Dùng [hướng dẫn cục bộ](../../../guides/01-local-development.md). Từ digitalbanking-frontend chạy `node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5196 --strictPort`. Từ gốc repo chạy `node digitalbanking-docs/docs-frontend/evidence/FE-STAFF-VI/2026-12-13-31798035/browser.cjs`. Chromium 151.0.7922.34, người dùng tổng hợp 11 có ADMIN và CHECKER, yêu cầu 101–103, cờ 1–2, đánh giá 1–3 và nhật ký 296–298. Playwright chặn toàn bộ /api/, từ chối ghi và trả 503 nếu thiếu dữ liệu giả lập, kể cả capabilities. Không kết nối BE. Lần đầu điều kiện fixture chi tiết còn dùng tên cũ checker nên mở 103 bị timeout. Đã sửa và chạy lại thành công. Sau khi xem ảnh 768 px đã nhóm phân trang nhật ký và thêm kiểm tra vị trí hai nút trên mọi màn.

| Màn hình | Máy tính | Máy tính bảng | Điện thoại |
|---|---|---|---|
| Theo dõi phê duyệt | [1440 px](approvals-1440.png) | [768 px](approvals-768.png) | [360 px](approvals-360.png) |
| Đối chiếu | [1440 px](maker-checker-1440.png) | [768 px](maker-checker-768.png) | [360 px](maker-checker-360.png) |
| Cờ rủi ro | [1440 px](risk-1440.png) | [768 px](risk-768.png) | [360 px](risk-360.png) |
| Lịch sử đánh giá | [1440 px](advisory-1440.png) | [768 px](advisory-768.png) | [360 px](advisory-360.png) |
| Nhật ký | [1440 px](audit-1440.png) | [768 px](audit-768.png) | [360 px](audit-360.png) |

## 4. Đối chiếu hoàn thành

Phạm vi UI của FET-09/10/11/12/14, ngày 13/12/2026 theo giờ Bangkok. Ảnh chỉ chụp phần danh sách. Các lệnh kiểm thử dưới đây chạy từ digitalbanking-frontend.

- [Chromium](browser.json) khoảng 00h51, đạt 15/15. Đã mở chi tiết 103 đến nút phê duyệt, không thực hiện quyết định. Kiểm tra nhãn, không còn các mã mẫu trong danh sách, không tràn ngang, hai nút chuyển trang cùng hàng và không có lỗi JavaScript. Xem [kịch bản](browser.cjs).
- [Lượt đầu](focused.log) chạy `node node_modules/vitest/vitest.mjs run src/features/staff/v1 src/features/approvals/v1 src/features/audit/v1 src/features/fraud/v1 --maxWorkers=2` lúc 00h41. Đạt 94/97. Hai ca chạm giới hạn 20 giây ở gửi đề xuất và xuất nhật ký, một ca chưa tìm được liên kết sau khôi phục bộ lọc. Bộ hẹn giờ thu hồi URL chạy sau khi test xuất tệp bị dừng, sinh lỗi revokeObjectURL trong jsdom.
- [Chạy tuần tự](focused-serial.log) từ 00h45 với cùng lệnh đổi thành `--maxWorkers=1`. Các ca khôi phục bộ lọc và xuất tệp đạt. Kiểm thử gửi đề xuất vẫn hết thời gian. Đã chuyển truy vấn ô nhập của test sang nhãn gắn với input, giữ nguyên kiểm tra khóa trường, xác thực, trạng thái và giới hạn 20 giây.
- [Kiểm tra lại ba tệp](changed-final.log) từ 00h51, `node node_modules/vitest/vitest.mjs run src/features/approvals/v1/MakerCheckerWorkspace.test.tsx src/features/audit/v1/AuditSearch.test.tsx src/features/staff/v1/StaffLookup.test.tsx --maxWorkers=1`. Đạt 38/41. Hai ca tra cứu nhật ký chưa tìm thấy liên kết kịp khi chờ bằng vai trò toàn trang. Ca gửi đề xuất tiếp tục chạm giới hạn thời gian. Đã thay cách tìm nút trong test bằng nhãn và kiểm tra nút thật có thể bấm. Hai ca nhật ký chờ tên hành động đã dịch trong dòng rồi kiểm tra liên kết theo vai trò và tên truy cập. Không thay đổi quyền hoặc nới giới hạn thời gian.
- [Nhật ký](audit-final.log) từ 00h55, `node node_modules/vitest/vitest.mjs run src/features/audit/v1/AuditSearch.test.tsx --maxWorkers=1 -t "removes cached result navigation|restores applied audit filters"`, cả 2 ca đạt, 17 ca ngoài bộ lọc.
- Kiểm tra từ 00h52 đến 00h55, mã thoát 0 cho từng lệnh dưới đây. Vite có cảnh báo chú thích thư viện và kích thước gói AuthApiApp trên 500 kB. Cảnh báo giả lập getComputedStyle của jsdom được giữ trong nhật ký kiểm thử.
  - [types](types.log) `node node_modules/typescript/bin/tsc -b`
  - [lint](lint.log) `node node_modules/eslint/bin/eslint.js . --max-warnings=0`
  - [api](api.log) `node scripts/check-api.mjs`
  - [format](format.log) `node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js`
  - [build](build.log) `node node_modules/vite/bin/vite.js build`
- Định dạng các tệp đã sửa bằng Prettier, xem [lần đầu](prettier.log), [bổ sung](prettier-extra.log) và [đề xuất](maker-format.log). Kiểm tra lại hai tệp test sau khi chỉnh truy vấn bằng ESLint với --max-warnings=0. Nhật ký trống khi lệnh thành công mà không có đầu ra.
- [Đề xuất](maker-final.log) từ 00h55, `node node_modules/vitest/vitest.mjs run src/features/approvals/v1/MakerCheckerWorkspace.test.tsx --maxWorkers=1`, đạt 5/5. Ca xác thực và nhận trạng thái chờ duyệt đạt trong 7,9 giây.
- Kiểm tra bổ sung đạt [kiểu dữ liệu](types-final.log), [lint nhật ký](lint-final.log), [lint đề xuất](maker-lint.log) và Prettier cho AuditSearch.test.tsx.

## 5. Tài liệu và review

Đã cập nhật DEC-STAFF-VI-20261213, FE-04 đến FE-08, thiết kế dùng chung và các màn STAFF-APPROVAL-LIST, STAFF-APPROVAL-DETAIL, STAFF-AUDIT, OPS-FRAUD, ADMIN-ROLES, STAFF-TX, STAFF-LIMIT, OPS-CUSTOMER, hướng dẫn cục bộ và [tracker](../../../management/03-work-tracker.md). Chờ người dùng duyệt UI. Không có phê duyệt tích hợp, PR hoặc xác nhận merge.

## 6. Kết quả lần chạy

Đã triển khai UI, 15/15 trường hợp Chromium tổng hợp đạt. Cả 97 ca liên quan đã có kết quả đạt qua nhiều lượt, chưa có một lượt tổng đạt cả 97. Chưa chạy toàn bộ bộ kiểm thử FE. Không xác nhận cookie, phân quyền BE, sổ cái hoặc luồng với dữ liệu thật. Giữ mở nghiệm thu tích hợp, các GAP và task cha. Working tree chưa commit, có thay đổi sẵn trước lần chạy.

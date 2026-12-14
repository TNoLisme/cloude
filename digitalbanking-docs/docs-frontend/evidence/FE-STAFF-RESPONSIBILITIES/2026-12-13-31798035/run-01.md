# Phiếu chạy FE-STAFF-RESPONSIBILITIES / run-01

## 1. Định danh và đầu vào

Ngày 13/12/2026, Asia/Bangkok, Codex. Task con FE-05-02, FE-07-01, FE-08-01 theo [tracker](../../../management/03-work-tracker.md). FE và BE nền 317980356c22004fb369ea2d8fad19ae276eeab7, working tree dirty trước khi chạy, có sửa đổi sẵn trong staff, approvals, tài liệu và file chưa theo dõi. Bản kiểm chứng chưa commit. OpenAPI v1.10.0 theo SHA nền. Mức FE, mock, chưa kết nối BE.

Đã đối chiếu README, tracker/GAP-07, FE-05/07/08, design STAFF-APPROVAL-LIST/DETAIL, STAFF-AUDIT, ADMIN-ROLES, FE-AUTH-02, FE-UI-04, FE-TEST-03, roadmap, lifecycle, template và phiếu FE-08-RBAC-REVIEW. Common 07 §3.4–3.5/8.8, SRS AC-028, security INV-MC-01, Modules contract identity/admin, OpenAPI listApprovals/getApproval.

## 2. Kiểm tra sẵn sàng

Người dùng trong chat 13/12/2026 đồng ý với bốn đề xuất sau FE-08-RBAC-REVIEW, “tôi đồng ý với đề xuất giúp tôi thực hiện để rõ việc trách nhiệm hơn”. Hiện vai trò và CHECKER theo phiên, tách tạo/theo dõi/duyệt, ưu tiên kiểm toán cho Auditor, giải thích lý do chỉ đọc. Không đổi policy, phiên hoặc quyền. GAP-07 giữ theo tracker.

## 3. Thay đổi và kịch bản

- V1StaffWorkspace hiện vai trò từ user.roles và nhãn CHECKER từ user.privileges. Nếu có Auditor, Nhật ký kiểm toán đứng đầu. AuditSearch chỉ giới thiệu xuất khi được phép. Không thay đổi session, định nghĩa vai trò hoặc cơ chế xác thực.
- /staff/maker-checker đổi tên thành Tạo đề xuất. Vùng theo dõi mặc định lọc theo makerId của phiên. Luồng đối chiếu, review, OTP và khóa thao tác được giữ. Ở màn này chỉ xử lý hạn mức và vai trò. /staff/approvals là danh sách chung cho bốn loại, mở đầu ở Tất cả yêu cầu.
- ApprovalScope dùng bộ lọc makerId hoặc status=PENDING của listApprovals. Mỗi trang chỉ đưa các dòng độc lập vào vùng có thể duyệt. Nếu một trang không có dòng phù hợp, vẫn có thể chuyển trang theo page.last. Không lấy tổng record làm tổng số việc duyệt được. Type/privilege, người tạo, đích thay đổi quyền và trạng thái được kiểm lại ở detail cùng nội dung theo từng schema. Từ chối trên server vẫn có hiệu lực. MSW maker-checker-handlers hỗ trợ makerId trên tập đã giới hạn theo phiên.
- Chạy từ digitalbanking-frontend với node node_modules/vite/bin/vite.js --mode development --host 127.0.0.1 --port 5196 --strictPort, sau đó từ repo root chạy `node digitalbanking-docs/docs-frontend/evidence/FE-STAFF-RESPONSIBILITIES/2026-12-13-31798035/browser.cjs`. Cần Playwright tại .tmp/ai-v4-tools/node_modules/playwright. Harness chặn toàn bộ /api/ bằng Playwright, không gửi request tới BE. Dùng browser context riêng theo từng phiên giả lập, tắt service worker trong harness. GET capabilities ngoài fixture trả 503. Trình duyệt dùng ADMIN + CHECKER, OPERATIONS không CHECKER, AUDITOR. Chỉ dùng ID tổng hợp 11/22/23 và yêu cầu 101/102/103. Dev server tạm đã dừng. Test component của MakerCheckerWorkspace dùng MSW và onUnhandledRequest error.

## 4. Đối chiếu hoàn thành

Ngày 13/12/2026, múi giờ Asia/Bangkok. Các lệnh node dưới đây chạy trong digitalbanking-frontend trừ script browser. Bản local chưa commit.

| Đầu ra | Kỳ vọng | Quan sát và kết quả | Bằng chứng |
|---|---|---|---|
| FET-09/12/13 một phần | Đúng phiên và phạm vi | Đạt 11 test V1StaffWorkspace và 5 test MakerCheckerWorkspace trong lượt tổng, gồm phân trang sau trang đã lọc hết, đặt lại trang khi chọn đề xuất của tôi, khóa sau 403 và review OTP | tests.log |
| FET-11/12/13 browser | Chặn truy cập sai và tự duyệt | Đạt trên Chromium 151.0.7922.34. Admin CHECKER chỉ thấy #103 trong mục có thể duyệt. #101 do chính mình tạo, #102 đổi quyền bản thân, cả hai có giải thích và nút khóa. Auditor mở thẳng /staff/approvals bị từ chối và không có GET approvals. Operations không CHECKER không thấy bộ lọc duyệt | [browser.json](browser.json), [script](browser.cjs) |
| FET-14 một phần | Không tràn ngang và không pageerror | 8 ảnh ở 1440/768/360, document không tràn, 0 pageerror. 20 GET được chặn trong context, 0 ghi | [Người duyệt](checker-1440.png), [Tự tạo](own-768.png), [Người tạo](maker-360.png), [Kiểm toán](auditor-360.png) |
| Kiểm tra tĩnh | Thoát 0 | Đạt | node node_modules/typescript/bin/tsc -b, node node_modules/eslint/bin/eslint.js . --max-warnings=0, node scripts/check-api.mjs, node node_modules/prettier/bin/prettier.cjs --check src scripts vite.config.ts tsconfig.json package.json index.html eslint.config.js. Xem types-final.log, lint-final.log, api.log, format.log |
| Build | Thoát 0 | Đạt trong 19,13 giây, cảnh báo chú thích PURE của Zod và chunk trên 500 kB | node node_modules/vite/bin/vite.js build, build.log |
| Regression | Test FE | Kết quả cập nhật dưới đây | node node_modules/vitest/vitest.mjs run --maxWorkers=2, tests.log |

## 5. Tài liệu và review

Đã cập nhật DECISIONS, tracker, FE-05/07/08, ADMIN-ROLES, STAFF-APPROVAL-LIST/DETAIL, STAFF-AUDIT, design điều hướng và guide local. Chờ review kết quả UI. Chưa có nghiệm thu tích hợp, PR hoặc xác nhận merge.

## 6. Kết quả lần chạy

Đã triển khai và kiểm tra trên dữ liệu tổng hợp. Chờ review UI. Chưa kiểm chứng API thật, cơ chế phiên, OTP thật hoặc nghiệm thu FE-TEST-03. Không commit, push hoặc merge.

- Lượt tổng lúc 00:13:29 kéo dài 482 giây, exit 1. 466 test đạt, 4 lỗi, 2 bỏ qua. Trong đó 5 ca phân quyền mới ở responsibility.test.ts và ca phân trang trong V1StaffWorkspace đạt. Ba ca CustomerPreview và V1CustomerDashboard vượt 20 giây. AuditSearch không tìm thấy liên kết #7001 trong thời gian chờ của test mở chi tiết bị từ chối. [Log tổng](tests.log).
- Lúc 00:18:44 chạy riêng bốn ca lỗi trong 42,38 giây, 4 đạt, 37 bỏ qua theo bộ lọc, exit 0. Không nới timeout. Chưa có một lượt tổng đạt toàn bộ. [Log chạy riêng](recheck.log). Lệnh `node node_modules/vitest/vitest.mjs run src/features/audit/v1/AuditSearch.test.tsx src/mocks/CustomerPreview.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx -t "removes cached result navigation|opens customer history and a masked transaction detail|integrated M5 form: validation/review|reads masked v1 accounts" --maxWorkers=1 --no-file-parallelism`.
- git diff --check đạt trên working tree. Ảnh và script trong thư mục này chỉ chứng minh giao diện và kiểm tra FE. Script được định dạng lại bằng Prettier sau khi chạy.

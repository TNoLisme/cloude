# Phiếu chạy FE-03-01-TRANSFER-UI / run-01

## 1. Định danh và đầu vào

30/11/2026 Asia/Bangkok, Codex. Nhánh `codex/fe-be-v1-integration@c1092cc` với các thay đổi UI/M6/M7 chưa commit trước lượt này. Nguồn đã đọc gồm README, tracker FE-03/GAP-02/08/09, roadmap, lifecycle, FE-03, CUST-TRANSFER, API/data/UI standards và Common API §8.3/DEC-INT-022. Contract v1 1.2.0, resolveTransferRecipient/createTransfer/verifyStepUp.

Nguồn chat 30/11/2026, người dùng: “tôi đang thực hiện dự án chỉ chuyển tiền nội bộ nên không cần chọn ngân hàng khác, hãy tiếp tục giúp tôi sửa fe ( không hiển thị hạn mức bao nhiêu hay trong ngày còn bao nhiêu hạn mức loại bỏ các thông báo như của be hay fe trên các màn hình để người dùng thực tế sử dụng )”. Yêu cầu trước đó là tự hiện tên sau nhập số nhận, không cần nhấn xác minh. Không ghi nhận người dùng đã duyệt thiết kế cuối hay owner BE/Security ký quyết định mới.

QA: FE production `http://127.0.0.1:5178`, BE `18090`, SMS `18091`, project `banking-qa-m7`, BE artifact nền c1092cc như phiếu M7. OpenAPI SHA256 `F747E45873C3C48DD4DEC933E92E2CC3F2981B50DA25E4D4E86E66BA8EE686D9`. Mức chứng minh: component/unit và browser Chrome kết nối API QA thật; không giả lập resolver trong bài browser.

## 2. Kiểm tra sẵn sàng

Được sửa UI và cách kích hoạt recipient lookup theo contract hiện có. Kích hoạt khi rời ô số tài khoản, không tra từng ký tự. Hạn mức BE vẫn kiểm tại submit. Màn Hạn mức riêng có dữ liệu nghiệp vụ của FE-05, không thuộc bố cục form chuyển tiền đang được yêu cầu. Các thông báo trạng thái, lỗi nhập và unknown phải giúp người dùng xử lý yêu cầu.

## 3. Thay đổi và kịch bản

- `M5TransferPage.tsx` và `TransferForm.module.css`: bố cục label/input hai cột trên desktop, một cột ở ≤900px. Nguồn/hình thức ở vùng trên, số nhận/tên chỉ đọc/số tiền/nội dung/Tiếp tục ở vùng dưới. Không thêm lựa chọn ngân hàng ngoài hoặc lưu thụ hưởng. Giữ hình thức chuyển giữa tài khoản của tôi đã có và accountId contract.
- `RecipientResolvePanel.tsx`: thêm chế độ autoVerify cho form v1, gọi resolve khi blur ô hợp lệ 6–20 số; tên hiện từ API. Khi sửa input xóa xác minh và abort/bỏ response cũ. Không tra theo từng ký tự hoặc tra lại số đã xác minh giữ nguyên. Quota vẫn có Retry-After; số sai định dạng có lỗi liên kết aria-describedby, không gọi mạng. Tên chỉ memory và chỉ đọc.
- Form không render số hạn mức mỗi lần/còn lại trong ngày; vẫn đọc limits theo hành vi chuẩn bị đã có, BE vẫn kiểm tra tại submit. Định dạng số dư/receipt dùng formatMoney chung, input vẫn Money string đúng hai số lẻ. Bỏ code/correlation thô ở kết quả và chú thích triển khai. Giữ mã giao dịch, OTP, lỗi nhập, cooldown, thông báo unknown và thao tác kiểm tra an toàn. Không sửa controller, API/BE, auth, quyền hoặc routing.
- Bỏ câu “Đăng ký và khôi phục tài khoản đang chờ hoàn thiện hợp đồng” ở login; hồ sơ và phụ đề màn Hạn mức dùng câu chữ cho người dùng. Không mở register/recovery hoặc xóa màn Hạn mức riêng.
- Bổ sung hai kiểm thử auto lookup (không gọi khi gõ; blur; tên chỉ đọc; đổi đích; response cũ; quota) và cập nhật test form v1 để dùng blur/Tiếp tục. Script `qa-transfer-ui.mjs` dùng tài khoản/dữ liệu tổng hợp qa-sender → qa-receiver; secret nhận từ environment, không ghi ra ảnh/log/tài liệu.

## 4. Đối chiếu hoàn thành

| Đầu ra / AC / FET | Expected / actual | Kết quả / bằng chứng |
|---|---|---|
| FET-04 — form/review | Resolve khi blur, đổi số xóa tên và khóa Tiếp tục, invalid không gọi mạng, tên chỉ đọc, xem lại đúng người nhận | Đạt component và Chrome/API QA; `qa-transfer-ui.mjs`, [desktop](transfer-desktop.jpg), [review](transfer-review.jpg) |
| FET-04 — quota/response cũ | Abort/version guard không phục hồi tên cũ; thay số không bỏ cooldown | Đạt `RecipientResolvePanel.test.tsx` 6/6 gồm 2 bài mới |
| FET-04/07 — mutation an toàn | Form submit double-click chỉ một POST có CSRF/Idempotency-Key; guard/retry giữ nguyên | Dashboard 6/6, controller 8/8, recovery 7/7; unit/component không thay bằng chứng browser submit/OTP còn mở của M5 |
| Responsive / UI copy | Không tràn ngang 1440/768/360; không số hạn mức hoặc chú thích BE/FE trong form, không nút xác minh thủ công | Đạt Chrome 158.0.8127.88; [768](transfer-768.jpg), [360](transfer-360.jpg); đã mở xem ảnh desktop/mobile |
| Auth regression | Bỏ chú thích contract không ảnh hưởng login/challenge/logout | Đạt `AuthFlow.test.tsx` 15/15 |
| Source gates | Typecheck/lint/format/build đạt | Lệnh bên dưới exit 0; build có cảnh báo Zod PURE annotation và chunk >500 kB, không fail |

Lệnh chạy tại `digitalbanking-frontend`, Node `C:/Program Files/nodejs/node.exe` 22.14.0:

```text
node node_modules/typescript/bin/tsc -b
node node_modules/eslint/bin/eslint.js src/features/transfers/v1/M5TransferPage.tsx src/features/transfers/v1/RecipientResolvePanel.tsx src/features/transfers/v1/RecipientResolvePanel.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/accounts/v1/V1CustomerDashboard.tsx src/features/auth/v2/AuthScreens.tsx src/features/limits/v2/LimitsView.tsx --max-warnings=0
node node_modules/vitest/vitest.mjs run src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/transfers/v1/RecipientResolvePanel.test.tsx src/features/transfers/v1/transfer-controller.test.ts src/features/transfers/v1/transfer-recovery.test.ts --no-file-parallelism
node node_modules/vite/bin/vite.js build
node node_modules/vitest/vitest.mjs run src/features/transfers/v1/RecipientResolvePanel.test.tsx src/features/auth/v2/AuthFlow.test.tsx --no-file-parallelism
node node_modules/prettier/bin/prettier.cjs --check src/features/transfers/v1/M5TransferPage.tsx src/features/transfers/v1/RecipientResolvePanel.tsx src/features/transfers/v1/RecipientResolvePanel.test.tsx src/features/transfers/v1/TransferForm.module.css src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/accounts/v1/V1CustomerDashboard.tsx src/features/auth/v2/AuthScreens.tsx src/features/limits/v2/LimitsView.tsx
node node_modules/eslint/bin/eslint.js src/features/transfers/v1/RecipientResolvePanel.tsx --max-warnings=0
```

27/27 ở lần kiểm tra đầu, 21/21 ở lần sau (6 recipient được chạy lại sau ổn định suffix/focus); tổng **42 bài phân biệt** qua 5 suite. Lint đầu bao gồm M5TransferPage, RecipientResolvePanel và test, V1CustomerDashboard và test, AuthScreens, LimitsView; format thêm TransferForm.module.css. Thông báo Ant dynamic suffix ở lượt đầu đã được xử lý bằng suffix wrapper cố định; lượt recipient sau không còn cảnh báo đó.

Browser command từ root: `node digitalbanking-docs/docs-frontend/evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/qa-transfer-ui.mjs`. Lượt đầu harness timeout khi click phần tử option trợ năng ẩn của Ant virtual Select; đã sửa script chọn qua phím Enter, không sửa nghiệp vụ để né lỗi. Hai lượt cuối exit 0. Lượt cuối đăng nhập/challenge/OTP thật, resolver200 hai lần, số giữ nguyên không gọi lại, invalid không gọi mạng, form/review đúng, 0 POST transfer và 0 pageerror. Ảnh cuối tắt CSS animation để chụp màu nút ổn định. Không tái chạy BE suite vì lượt này không sửa BE; không suy pass form thành ledger/concurrency/M5 E2E đạt.

## 5. Tài liệu và review

Đã đồng bộ CUST-TRANSFER, FE-03, local development, tracker và DEC-FE-TRANSFER-UI-20261130 trong DECISIONS.md; cập nhật câu chữ UI login/profile/limits theo phạm vi trên. Task con FE-03-01-TRANSFER-UI **Chờ review UI**. Chưa có phê duyệt UI cuối hoặc xác nhận merge mới. Các thay đổi trước lượt này trong working tree vẫn được giữ, không gán bằng chứng cho commit đã chứa toàn bộ code mới.

## 6. Kết quả lần chạy

Đã triển khai và kiểm chứng phần form/review với API QA thật; build đã cập nhật trên preview 5178. Người dùng có thể tải lại `/customer/transfers/new`, nhập số nhận rồi Tab sang số tiền để xem tên. Không chỉnh BE/OpenAPI hoặc tạo transaction trong browser lượt này; M5 còn các mục stress/submit-OTP/reload/review ở handoff hiện hành. Màn kiểm tra kết quả/tra soát đang chờ chốt vị trí theo task RECOVERY-UI, không tự bỏ guard GAP-09. Chưa commit/push/merge trong lượt này. `git diff --check` các file chạm đạt, chỉ có cảnh báo chuyển LF→CRLF của Git; branch/HEAD vẫn codex/fe-be-v1-integration@c1092cc, working tree dirty.

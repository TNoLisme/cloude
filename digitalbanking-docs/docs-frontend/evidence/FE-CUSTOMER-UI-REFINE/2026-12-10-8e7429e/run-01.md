# Phiếu chạy FE-CUSTOMER-UI-REFINE / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 10/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-02-01, FE-04-01, FE-05-01 / FE-CUSTOMER-UI-REFINE |
| FE SHA / working tree | Nền 8e7429ebcb6baff0809710440c1277e829dce054; dirty từ lượt sửa Account UI, DECISIONS/tracker/local guide và cache/tmp/backend/bin/local-sync evidence. Giữ nguyên thay đổi đầu vào; source mới chưa commit. |
| BE / môi trường | Không sửa BE; dữ liệu synthetic/MSW |
| Contract | OpenAPI v1 1.9.0; getMyProfile/listAccounts/getMyNationalId/replaceMyNationalId/listTransactions/getLimits |
| Mức chứng minh | Đọc source / component / Chrome + MSW synthetic |
| Nguồn | FE README/tracker/roadmap/lifecycle/template; FE-02/04/05; CUST-PROFILE/HISTORY/LIMITS; standards UI/API/auth/testing; common SRS FR008–012/031/039, API contracts, Modules contract, security CCCD/AAD/masking; OpenAPI v1 |
| Phạm vi | Chỉnh giao diện customer v1: hồ sơ, modal CCCD, lịch sử và hạn mức. Không sửa BE/API/security semantics. |

## 2. Kiểm tra sẵn sàng

| Nội dung | Quyết định / nguồn | Có được tiếp tục |
|---|---|---|
| CCCD | Chat người dùng10/12: chuyên nghiệp hơn, thêm màu sắc | Có; giữ optional, masked, CSRF/fresh MFA, clear-before-send, session isolation |
| Hồ sơ | Bỏ trạng thái/ngày tham gia; thêm số tài khoản cá nhân; card banking tiết chế; nút CCCD góc trên bên phải, sinh động hơn | Có; listAccounts có contract, chỉ masked |
| Lịch sử | Header/icon lọc nền xanh và màu input nhẹ, bỏ thời gian cập nhật; “bỏ trường trạng thái” cần phân biệt bộ lọc hay cả cột | Phần màu/asOf có; đang hỏi người dùng qua chat để chốt phạm vi trạng thái |
| Hạn mức | Hai box trái/phải; hạn mức hiệu lực bỏ Ngày sử dụng/Cập nhật | Có; không bỏ cấu hình hoặc thay effective value null thành0 |

## 3. Thay đổi và kịch bản

Đã triển khai phần độc lập và bỏ ô trạng thái bộ lọc v1. Route /customer/profile, /customer/history, /customer/limits; preview dev/mock uiuxPreview=v1. Chỉ thêm handler preview cho operation đã có contract nếu cần minh họa CCCD; không mô phỏng nghiệp vụ mở.

## 4. Đối chiếu hoàn thành

Checks thực tế10/12/2026, Node22.14.0/pnpm10.34.9, cwd digitalbanking-frontend, trên dirty tree nền8e7429e:

| Kiểm tra | Kết quả |
|---|---|
| pnpm lint; pnpm typecheck | PASS; sau bỏ ô trạng thái chạy typecheck và targeted eslint cho HistoryView/dashboard test đạt |
| pnpm api:check | PASS v1/v2 generated types khớp contract |
| pnpm format:check | PASS cuối. Một lượt check trong lúc đang sửa HistoryView báo chưa format; đã prettier write và chạy lại đạt |
| pnpm build | PASS cuối,15.29s; cảnh báo Zod PURE comment và chunk >500kB hiện có |
| pnpm test --maxWorkers=1 --testTimeout=60000 src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/auth/v1/NationalIdPanel.test.tsx src/mocks/CustomerPreview.test.tsx | PASS20/20,3files,79.61s; trước thay đổi cuối ô lọc trạng thái |
| pnpm test --maxWorkers=1 --testTimeout=60000 src/features/accounts/v1/V1CustomerDashboard.test.tsx | PASS8/8,61.36s; sau thay đổi cuối, có assertion profile không trạng thái/ngày tham gia+có số masked và history không ô trạng thái/asOf |
| node .tmp/customer-refine-browser.cjs | PASS Chrome headless MSW profile/CCCD/history/limits ở1440/768/360; no pageerror/no page overflow; vị trí2box hạn mức ngang desktop; profile số masked; field đã bỏ; modal đóng được |
| git diff --check | PASS, chỉ warning LF→CRLF docs |
| pnpm test --maxWorkers=2 --testTimeout=60000 | PASS65files/436tests,2files/2tests skipped,331.88s, bắt đầu05:31:08. [Log](full-tests.log). Lượt chạy bắt đầu trước sửa ô lọc trạng thái cuối; final targeted8/8 + Chrome kiểm lại sau sửa cuối đạt như các dòng trên. |

### CCCD

Ảnh [desktop](cccd-1440.png), [mobile](cccd-360.png). Kiểm thử có sẵn3case giữ clear-before-send/CSRF/no storage, unknown transport no retry+reload mask và owner change abort/discard. Screenshot ban đầu chụp giữa animation; đã chạy lại runner đợi modal hết enter/opacity1/transformnone và thay ảnh bằng screenshot trạng thái ổn định. Không có raw CCCD trong ảnh.

### Hồ sơ

Ảnh [desktop](profile-1440.png), [mobile](profile-360.png); account đọc bằng listAccounts, lỗi/loading/empty riêng.

### Lịch sử

Ảnh [desktop](history-1440.png), [mobile](history-360.png); bỏ ô trạng thái lọc v1, giữ cột/status detail đến khi user chốt phạm vi mở rộng.

### Hạn mức

Ảnh [desktop](limits-1440.png), [mobile](limits-360.png); hai box ngang desktop, stack mobile, không usageDate/asOf trong hiệu lực; giữ toàn bộ config.

[browser-result.json](browser-result.json). AC/FET: subset FET03/08/09/13/14, không chứng minh API thật/BE invariants. Preview: http://127.0.0.1:5198/customer/profile?uiuxPreview=v1, /customer/history?uiuxPreview=v1, /customer/limits?uiuxPreview=v1; MSW bật rõ qua pnpm dev:mock --port5198.

## 5. Tài liệu và review

Đã cập nhật design 3 màn (CCCD thuộc PROFILE), feature02/04/05, DECISIONS, tracker. Chưa có người dùng duyệt UI kết quả hoặc xác nhận merge.

## 6. Kết quả lần chạy

Chờ review UI/mock. Checks và Chrome MSW đạt trong phạm vi ghi trên; người dùng chưa duyệt UI kết quả. Không kiểm lại API/BE thật trong task UI này. Không push/merge/đóng task cha. Giữ dirty tree và các thay đổi có sẵn; preview5198 vẫn chạy.


Bổ sung cùng lượt10/12: đã bỏ ô Trạng thái trong bộ lọc customer v1, là phần chung của cả hai cách hiểu đã hỏi. Không sửa query/schema/status giao dịch; cột kết quả và detail đang giữ nguyên, chờ người dùng chốt nếu muốn bỏ thêm cột. Preview v2 riêng giữ bộ lọc cũ.


## Quyết định cuối về trạng thái lịch sử

Người dùng trả lời trong chat10/12/2026: “Chỉ bỏ ô Trạng thái trong bộ lọc; giữ trạng thái ở kết quả và chi tiết giao dịch”. Bản hiện tại đúng lựa chọn này, câu hỏi đã đóng, không còn phần phụ thuộc chưa rõ trong phạm vi UI. Tài liệu cập nhật cuối thay các ghi chú đang chờ trước đó.

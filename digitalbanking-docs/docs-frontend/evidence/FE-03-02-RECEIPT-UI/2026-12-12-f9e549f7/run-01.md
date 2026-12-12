# Phiếu chạy FE-03-02-RECEIPT-UI / run-01

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 12/12/2026 Asia/Bangkok / Codex |
| Task cha / con | FE-03-01/02 / FE-03-02-RECEIPT-UI |
| FE SHA / working tree | f9e549f7d5a82c0afb23f8a18129bc32873c7333; dirty trước chạy: login/history/docs/tests và untracked evidence/.tmp/backend bin; giữ thay đổi có sẵn |
| BE / môi trường | Không áp dụng — UI/MSW tổng hợp |
| Contract | OpenAPI v1 1.9.0; không sửa YAML/DTO |
| Mức chứng minh | Đọc source; checks/browser cập nhật sau chạy |
| Nguồn đã đọc | FE README; tracker FE-03-01/02, RECEIPT, TRANSFER-UI; roadmap; lifecycle; task-run template; FE-03; CUST-TRANSFER/RESULT; design README; standards UI/auth/security/testing; common SRS FR-023/AC-014/023, common07 transfer/receipt, security04; YAML TransferResponse |
| Phạm vi | UI review/terminal receipt và thao tác về form; không đổi API/module/OTP/retry/guard/BE |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc / GAP | Căn cứ | Quyết định người dùng, ngày và nguồn | Tiếp tục |
|---|---|---|---|
| Review/result UI | Các field/masking/time đã có contract | Chat12/12/2026: bỏ trạng thái ở màn thành công; đổi “Về form chuyển tiền” thành “Thực hiện giao dịch khác”, thiết kế box và thêm icon quay lại; đổi “Thời điểm hoàn tất” thành “Thời gian hoàn thành giao dịch”; thiết kế lại thành công/review để thông tin nổi bật, dễ đọc | Có — FE |
| API/runtime/review | Không sửa contract/BE | Không ghi BA/BE/Security đã duyệt | Giữ gate task cha |

## 3. Thay đổi và kịch bản

TransferReceipt bỏ dòng trạng thái thành công, giữ thất bại. Số tiền nổi bật một lần; nhãn trên/giá trị dưới và phân cách từng mục. M5 review dùng cùng kiểu trình bày, giữ người nhận/account masked/description/purpose. Nút Thực hiện giao dịch khác có ArrowLeftOutlined trong box riêng và giữ reset hiện hành. Thời gian hoàn thành giao dịch lấy completedAt; khi thiếu giữ Thời điểm tạo/createdAt.

## 4. Đối chiếu hoàn thành

Ngày12/12/2026, Node/pnpm hiện có tại repo; lệnh FE chạy trong digitalbanking-frontend.

| Lệnh / kiểm tra | Kết quả thực tế |
|---|---|
| pnpm lint | PASS |
| pnpm typecheck | PASS |
| pnpm build | PASS,3564 modules,28.44s; warning Zod PURE/chunk>500kB |
| pnpm exec prettier --check src/features/transfers/v1/TransferReceipt.tsx src/features/transfers/v1/M5TransferPage.tsx src/features/transfers/v1/TransferSummary.module.css src/features/transfers/v1/TransferReceipt.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx | PASS sau sửa formatter |
| pnpm test --maxWorkers=1 --testTimeout=60000 src/features/transfers/v1/TransferReceipt.test.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx | Lượt đầu17pass/2fail do selector timestamp phụ thuộc tr; sửa selector theo vùng result/time, chạy lại PASS19/19,2files,130.04s |
| pnpm dev:mock --port 5198 | Vite mock chạy tại http://127.0.0.1:5198/ |
| node .tmp/transfer-summary-browser.cjs (cwd repo root; bản script lưu browser-check.cjs) | PASS Chrome headless MSW1440/768/360; review→success→reset; đúng Money/recipient/time label, không status row success, có SVG quay lại, không tràn ngang/pageerror |
| git diff --check | PASS, chỉ warning LF→CRLF của docs |

Browser lượt đầu chưa chọn tài khoản nguồn nên Tiếp tục bị khóa đúng readiness; bổ sung thao tác chọn nguồn vào script rồi chạy đạt. Đã xem trực tiếp review-1440.png và success-360.png; bỏ colon và bỏ max-width140px của label tại summary để nhãn thời gian đầy đủ trên mobile, chạy lại browser đạt. Ảnh sáu viewport/màn cùng browser-result.json được lưu tại thư mục này. Shell vẫn có skip-link hiện trong ảnh; không kiểm toàn bộ accessibility shell trong lượt UI này.

Python không chạy được do WindowsApps alias/logon session; chưa tạo/sửa file bằng lệnh Python đó, chuyển sang PowerShell/apply_patch. Không chạy API thật, full regression hoặc invariant BE. Chỉnh cuối chỉ colon/label max-width được kiểm lại bằng browser/format; lint/typecheck/build ghi ở revision trước hai điều chỉnh trình bày này.

## 5. Tài liệu và review

Đồng bộ FE-03, CUST-TRANSFER, CUST-RESULT, DECISIONS và tracker. Chưa người dùng duyệt UI kết quả; chưa PR/merge. Không cần sửa guide/API/module contract vì đường chạy/giao tiếp giữ nguyên.

## 6. Kết quả lần chạy

Chờ review UI/mock: hai màn và reset đã đạt phạm vi checks/browser MSW nêu trên. Working tree vẫn dirty, thay đổi chưa commit; giữ các thay đổi có sẵn. Chưa push/merge, không đóng task cha hoặc xác nhận API/ledger/security từ mock. Có thể xem form tại http://127.0.0.1:5198/customer/transfers/new?uiuxPreview=v1; kết quả terminal đã kiểm bằng handler MSW tổng hợp chỉ nạp trong script browser, không thêm handler nghiệp vụ vào app.

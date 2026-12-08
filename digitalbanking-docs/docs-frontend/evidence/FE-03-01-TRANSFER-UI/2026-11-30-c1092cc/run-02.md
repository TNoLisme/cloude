# Phiếu chạy FE-03-01-TRANSFER-UI / run-02 — nhập số tiền nguyên

## 1. Định danh và đầu vào

30/11/2026 Asia/Bangkok, Codex. FE nền codex/fe-be-v1-integration@c1092cc, working tree dirty với thay đổi M6/M7 và UI có trước lượt này, không gán các thay đổi mới cho commit nền. Contract v1 1.2.0, Money tại OpenAPI dòng 2079: string tối đa 17 số nguyên, đúng hai chữ số thập phân. Đã đọc README, tracker FE-03-01/TRANSFER-UI, feature FE-03, CUST-TRANSFER, standards UI/API, roadmap, lifecycle/template và Common API/Security GAP-02 từ lượt form trước.

## 2. Kiểm tra sẵn sàng

Người dùng chốt trong chat 30/11/2026: “sửa riêng fe để nhập số tiền là số tự nhiên vẫn được giúp tôi”, sau giải thích FE có thể chuyển 20000 → "20000.00" trước API. Được thêm chuyển đổi ở biên nhập form; không sửa schema API/BE. Giữ định dạng hai số lẻ đang hợp lệ, vẫn yêu cầu giá trị dương theo contract transfer; 0 không được gửi. Không thêm hạn mức hoặc làm tròn. Không dùng Number/parseFloat cho số tiền.

## 3. Thay đổi và kịch bản

`M5TransferPage.tsx` giữ chuỗi người dùng nhập; khi toàn chữ số, bỏ số 0 đầu bằng chuỗi và thêm `.00` để tạo `apiAmount`. Cả validation và review/payload đều dùng giá trị chuẩn hóa. Giá trị hai số lẻ hiện có đi qua schema như cũ; không đổi transfer-api/controller/shared Money. Placeholder/ví dụ lỗi dùng số nguyên `20000`.

`V1CustomerDashboard.test.tsx` kiểm 0/âm/scientific notation/dấu phân tách/vượt 17 chữ số bị khóa; số nguyên 17 chữ số hiển thị chính xác `99.999.999.999.999.999,00 ₫` ở review; số `2000.50` vẫn hợp lệ; nhập `2000` giữ chuỗi trên ô và payload chính xác `"2000.00"`. Double-click confirm vẫn chỉ một POST có key/CSRF theo test hiện có.

## 4. Đối chiếu hoàn thành

| Kiểm tra | Expected / actual | Kết quả |
|---|---|---|
| FET-04 số tiền nguyên | Nhập `2000` không lỗi, payload `"2000.00"`; 0/âm/sai/vượt precision khóa; 17 chữ số không mất chính xác | Đạt component |
| FET-04/07 submit/retry | Double-click một POST; controller OTP/retry giữ đúng key/body | Dashboard 6/6 và controller 8/8 đạt |
| Browser API QA | Tải lại artifact 5178, nguồn ****0011, số nhận QA 000000000012 tự hiện qa-receiver; input `20000` không lỗi, Tiếp tục enabled, review `20.000,00 ₫` | Đạt in-app browser tab 3, tài khoản qa-sender đã đăng nhập, BE QA18090 thật; không bấm Xác nhận chuyển tiền |
| Gates source | tsc/lint/format/build | Đạt exit 0; build có cảnh báo Zod PURE/chunk >500kB như lượt trước |

Lệnh thực tế tại `digitalbanking-frontend`, executable `C:/Program Files/nodejs/node.exe` 22.14.0:

```text
node node_modules/prettier/bin/prettier.cjs --write src/features/transfers/v1/M5TransferPage.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx
node node_modules/typescript/bin/tsc -b
node node_modules/eslint/bin/eslint.js src/features/transfers/v1/M5TransferPage.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx --max-warnings=0
node node_modules/vitest/vitest.mjs run src/features/accounts/v1/V1CustomerDashboard.test.tsx src/features/transfers/v1/transfer-controller.test.ts --no-file-parallelism
node node_modules/vite/bin/vite.js build
node node_modules/prettier/bin/prettier.cjs --check src/features/transfers/v1/M5TransferPage.tsx src/features/accounts/v1/V1CustomerDashboard.test.tsx
```

Vitest 14/14, hai suite, 31.21s. Browser kiểm bằng CUA trên trang đang mở sau reload, chọn nguồn bằng Enter, nhập số nhận và số tiền nguyên rồi Tab, Tiếp tục → thấy review, Sửa thông tin → trở về form giữ `20000`. AX state quan sát nút Tiếp tục enabled và đúng số tiền review; không tạo screenshot mới hoặc dùng ảnh run-01 làm bằng chứng cho run-02. Không gửi giao dịch trong browser; payload kiểm qua component test. Không chạy BE suite vì không sửa BE/contract, không suy nghiệm thu ledger/concurrency/M5 từ kiểm tra UI này.

## 5. Tài liệu và review

Đã đồng bộ CUST-TRANSFER, FE-03, local development, tracker FE-03-01-TRANSFER-UI và DEC-FE-TRANSFER-AMOUNT-20261130 trong DECISIONS. Hướng dẫn bắt buộc tự nhập `.00` ngày 29/11 được thay bởi quyết định mới, lịch sử evidence cũ giữ nguyên. Chờ review UI, chưa ghi nhận duyệt thiết kế cuối hoặc xác nhận merge mới.

## 6. Kết quả lần chạy

Đã sửa và kiểm chứng nhập số tiền nguyên ở form chuyển tiền v1. Artifact production trên 5178 đã build lại; tab đang mở để người dùng thử tiếp, giữ input `20000` và nguồn/người nhận QA, không gửi tiền. Không đổi BE/API/OTP/quyền/retry; M5 giữ các mục chưa nghiệm thu theo tracker. Chưa commit/push/merge trong lượt này; nền c1092cc và working tree vẫn dirty với thay đổi trước đó.

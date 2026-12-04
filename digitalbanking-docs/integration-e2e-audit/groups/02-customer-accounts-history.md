# Khách hàng, tài khoản, lịch sử và hạn mức

Nguồn [BRD](<../../docs-common/02. BRD.md>) BP-004/005, [SRS](<../../docs-common/03. SRS.md>) UC-004/008/009, AC-005/014–017/023/024, [API contracts](<../../docs-common/07. API contracts.md>) §8.2/8.4/8.5, [FE-02](../../docs-frontend/features/FE-02-customer-and-accounts.md), [FE-04](../../docs-frontend/features/FE-04-transaction-history.md), [FE-05](../../docs-frontend/features/FE-05-limits-and-approvals.md), [design FE](../../docs-frontend/design/README.md) và [chuẩn dữ liệu FE](../../docs-frontend/standards/03-api-and-data.md).

## E2E-CUST-01

**Dashboard → hồ sơ → chi tiết tài khoản.** Dùng hai CUSTOMER QA với tài khoản và số dư khác nhau. Operation `getMyProfile`, `listAccounts`, `getAccount`.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Đăng nhập actor A, mở dashboard, hồ sơ và chi tiết từ danh sách. Đối chiếu owner, trạng thái, số dư/asOf nếu có, định dạng Money và masking theo response. | Ảnh dashboard, hồ sơ đã lọc, chi tiết và tóm tắt API/seed |
| B | Mở deep link hợp lệ rồi reload. Kiểm tồn tại/sai scope bằng URL hoặc ca API QA theo record được seed. Người dùng chỉ thấy dữ liệu thuộc mình, lỗi đúng code theo endpoint. | Ảnh chi tiết hoặc lỗi, dấu vết quyền ở API |
| C | Logout A và đăng nhập B trong cùng browser, mở dashboard và quay lại deep link A. Dữ liệu A không xuất hiện trong phiên B. | Ảnh workspace B và kết quả điều hướng, kết quả check cache/requests |

## E2E-CUST-02

**Lịch sử và tra cứu giao dịch.** Dùng nhiều giao dịch QA có trạng thái, thời điểm, trang và người sở hữu khác nhau. Operation `listTransactions`, `getTransaction`, `getTransfer` theo lối vào thực.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Vào lịch sử, lọc theo khả năng đã chốt, chuyển trang, mở một chi tiết rồi back/reload. Đối chiếu thứ tự, biên thời gian UTC/hiển thị địa phương, reference, số tiền, đối tác đã che và trạng thái với seed/BE. | Ảnh danh sách có filter, trang khác, chi tiết và query/response tóm tắt |
| B | Chọn khoảng rỗng, truy cập reference không có hoặc của actor khác. UI hiện empty/not found/forbidden đúng ngữ nghĩa. Ca tài khoản người nhận đối chiếu góc nhìn nếu fixture có cùng transfer A→B. | Ảnh empty/lỗi, status và phạm vi dữ liệu |
| C | Kiểm entry point lịch sử/chi tiết chỉ đọc. Đối chiếu contract và bộ kiểm tra chỉ đọc BE cho dữ liệu QA. Xác nhận giá trị giao dịch giữ nguyên sau các thao tác tra cứu. | Ảnh chi tiết và kết quả kiểm tra chỉ đọc |

## E2E-CUST-03

**Hạn mức khách hàng.** Dùng fixture có hạn mức giao dịch/ngày, usage khác 0 và dữ liệu quanh ranh giới ngày nếu có. Operation `getLimits`. Thay đổi hạn mức thuộc E2E-ADM-01.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Từ workspace mở hạn mức. Đối chiếu hiện tại, đã dùng/còn lại, scope và thời điểm dữ liệu theo các trường sẵn có. Reload và kiểm UI sử dụng dữ liệu BE đúng actor. | Ảnh hạn mức, tóm tắt response và đối chiếu fixture |
| B | Theo DEC-AUDIT-002, customer đủ điều kiện phải được provision CUSTOMER config bền vững mặc định 5.000.000,00 VND/lệnh, 20.000.000,00 VND/ngày trước khi mở money path. Kiểm GET sau provisioning có đúng row/version và 5M/20M; ACCOUNT override chỉ siết theo min, không nới CUSTOMER, usage giữ nguyên. Kiểm riêng fixture cố ý chưa có config: GET trung thực items rỗng/effective null và transfer fail closed, giữ Blocked readiness tới khi backfill có kiểm soát/audit. Không dùng GET rỗng để nghiệm thu default, không ghi lại kết quả lịch sử thành Pass. Kiểm ngày theo timezone đã chốt; thiếu fixture giờ ghi rõ giới hạn. | API/BE report config/usage, evidence provisioning hoặc thiếu dữ liệu, ảnh UI khi áp dụng |

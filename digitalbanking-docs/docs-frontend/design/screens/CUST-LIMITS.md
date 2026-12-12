# CUST-LIMITS — Hạn mức khách hàng

> Trong bản FE-REL-V1-AUDIT-14, nếu API báo tài khoản lọc không còn khả dụng, thông báo ngay tại bộ lọc và cho chọn hạn mức chung.

> 26/11/2026: người phụ trách FE duyệt bố cục mock hiện tại cho lát M3; bản customer v1 dùng lại `LimitsView`, GET `/api/v1/limits` với `accountId` tùy chọn, route `/customer/limits`. Không nối maker/checker. Thiết kế cuối vẫn có thể chỉnh. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M3/2026-11-26-edd5889/run-01.md]]

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Khung tài liệu đã chốt — chờ bổ sung khi có UI |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-LIMITS |
| Trạng thái UI | Demo mock chỉ đọc — chưa chốt thiết kế cuối |
| Route đích | /customer/limits (đề xuất) |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-05-limits-and-approvals.md]] |
| Task thực hiện | FE-05-01 |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

FE-05-01-MOCK dùng `GET /api/v2/limits` theo YAML Draft FE/mock; chỉ CUSTOMER đọc self. UI preview dùng `/customer/limits?customerPreview=v2` hoặc `authPreview=v2`. Không có form đổi hạn mức, maker/checker hay step-up.

## 2. Bố cục và thứ tự vùng

Giữ shell CUSTOMER; chọn tài khoản từ `listAccounts`, vùng hạn mức hiệu lực và danh sách cấu hình CUSTOMER/ACCOUNT. Giá trị hiệu lực `null` hiển thị “Không có dữ liệu”, không biến thành 0.

## 3. Component và cấu hình

## 4. Style và kích thước

## 5. Trạng thái và tương tác

Loading/empty/error và thử lại; toolbar dev/test chọn default/empty/slow/error. Dữ liệu fixture tổng hợp không đặt quy tắc policy hoặc timezone reset.

## 6. Responsive

## 7. Accessibility và nội dung

## 8. Cập nhật khi triển khai

## 9. Nhật ký

19/11/2026: demo mock tại [[digitalbanking-docs/docs-frontend/evidence/FE-05-01-MOCK/2026-11-19-b9ba604/run-01.md]]. Thiết kế cuối chờ vòng review UI sau các task demo.

30/11/2026 — phụ đề đổi thành “Hạn mức chuyển tiền của bạn.”, bỏ cách mô tả “theo dữ liệu trả về”. Việc ẩn số hạn mức của yêu cầu sửa form chuyển tiền được áp dụng tại form; màn Hạn mức riêng tiếp tục phục vụ chức năng đã có. [Phiếu chỉnh UI/copy](../../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-01.md).


## FE-CUSTOMER-UI-REFINE — 10/12/2026

Toolbar tài khoản nền xanh xám; hai box ngang bằng nhau trên desktop: Hạn mức hiệu lực bên trái và Cấu hình hạn mức bên phải. Xếp dọc dưới900px để nội dung đọc được. Card hiệu lực bỏ Ngày sử dụng/Cập nhật, hai giá trị mỗi giao dịch/còn lại được nhấn bằng chữ lớn nền xanh rất nhạt. Cấu hình giữ toàn bộ CUSTOMER/ACCOUNT items, dùng article/h3 trong cùng card phải; không bỏ thông tin cấu hình khi có nhiều items. Query/null/error/404 account/fallback và currency/Money giữ nguyên. Không hứa tất cả items luôn vừa viewport khi server trả nhiều cấu hình. Source LimitsView.tsx + module CSS, nền8e7429e chưa commit. [Run-01](../../evidence/FE-CUSTOMER-UI-REFINE/2026-12-10-8e7429e/run-01.md).


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Nút mắt cạnh bộ chọn Hạn mức cho phép xem hoặc che lại số tài khoản chính chủ. Giữ nguyên giá trị lọc khi bật tắt. [Phiếu kiểm tra](../../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

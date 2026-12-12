# UI và design system FE

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-UI |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

## 1. Căn cứ

UI tiếng Việt, VND và timezone cấu hình theo NFR-028/029 trong SRS. FE-FND-03 chuẩn hóa tokens, form và responsive layouts theo thư viện được quyết định tại ADR-001. Token/component dưới đây là giao ước đề xuất cho mọi feature. Design chi tiết theo source tại [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]] và [[digitalbanking-docs/docs-frontend/design/shared/02-layouts-and-navigation.md]].

## FE-UI-01 — Token và component

Một nơi khai báo semantic tokens cho primary, background, surface, border, text, success/warning/error, spacing, type scale, radius và focus ring. Token map sang UI library được chọn. Component dùng chung bao gồm AppShell, PageHeader, MoneyText, MaskedIdentity, StatusBadge, ErrorPanel, EmptyState, LoadingState, FormField, ConfirmDialog, DataTable và ChallengeDialog.

Feature dùng semantic token thay vì tự định nghĩa màu/spacing tương đương. StatusBadge có nhãn chữ và icon khi phù hợp. Giá trị theme/CSS đã có được ghi theo source trong shared design. FE-FND-03 chốt giá trị áp dụng khi triển khai và bổ sung wireframe có phiên bản khi cần. Danh mục từng màn tại [[digitalbanking-docs/docs-frontend/design/README.md]].

## FE-UI-02 — Form và thông báo

- Label hiển thị thường trực, required/optional rõ ràng, trợ giúp theo field.
- Dữ liệu nhập kiểm tra theo schema contract. Password giữ nguyên ký tự, mã OTP/passcode là string để giữ số 0 đầu.
- Field error gắn aria-describedby, focus lỗi đầu khi submit thất bại. Lỗi server field theo API-ERR-01.
- Submit có pending state và chặn gửi lặp. Lỗi mạng giữ phần form an toàn, secret theo FE-SEC-03.
- Success message mô tả kết quả server. Mã correlation có thể copy để hỗ trợ.
- Dialog có tiêu đề, mô tả hậu quả, focus trap, Escape và trả focus về nút mở khi đóng. Giao dịch không xác định kết quả được giữ trong trang trạng thái để tra soát.

## FE-UI-03 — Ma trận trạng thái

| Trạng thái | Cách hiển thị |
|---|---|
| Loading lần đầu | Skeleton/spinner trong khu vực dữ liệu, aria-busy |
| Refetch | Giữ dữ liệu đã có, đánh dấu đang cập nhật và asOf |
| Empty | Nêu dữ liệu chưa có, action hợp lệ khi được phép |
| Filter empty | Nêu không có kết quả và action xóa bộ lọc |
| Error | ErrorPanel với thông báo an toàn, correlation, retry theo API-RETRY-01 |
| Forbidden | Màn 403 và đường quay lại vùng được phép |
| Session expired | FE-AUTH-01, thông báo hết phiên và login |
| Partial error | Khu vực lỗi độc lập, các khu vực còn lại vẫn hiển thị hợp lệ |
| Unknown transfer | Nêu đang xác minh, giữ intent/reference và action tra cứu theo FE-03 |

## FE-UI-04 — Responsive và accessibility

Kiểm chứng tối thiểu viewport 360, 768 và 1440 px theo đề xuất FE, xác nhận browser matrix tại FE-REL-01. Trang co giãn theo nội dung. Bảng có vùng cuộn riêng và tên cột rõ, mobile có thể dùng cards giữ đủ trạng thái/số tiền/reference.

Kiểm tra keyboard-only, thứ tự focus, tên accessible cho icon button, heading hierarchy, label/error form, contrast, zoom 200%, focus visible và thông báo async qua live region phù hợp. Countdown đọc thời điểm hết hạn và thông báo các mốc cần thiết. Ghi lỗi và evidence tại FE-REL-02.

## FE-UI-05 — Tiền, thời gian và dữ liệu nhạy cảm

Dùng formatter trong shared/lib theo API-DATA-01. API UTC, UI timezone cấu hình mặc định theo môi trường dự án. Ngày lọc dùng ranh giới UTC rõ ràng. Hiển thị tiền cùng đơn vị, giữ giá trị decimal chính xác khi parse.

PII hiển thị theo field được server cấp: ngoại lệ DEC-SELF-FULL-NUMBERS-20261212 cho phone/STK chính chủ; các scope còn lại dùng field masked. Cảnh báo fraud mô tả dấu hiệu cần rà soát và trạng thái review. Label thuật ngữ chung tập trung trong shared, feature chỉ bổ sung copy riêng đã review.

## 2. Nguồn liên quan

- [[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-DATA-01 — Kiểu dữ liệu và định dạng]].
- [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-SEC-03 — Dữ liệu nhạy cảm và browser storage]].
- [[digitalbanking-docs/docs-frontend/standards/05-testing-and-acceptance.md]].

## FE-UI-06 — Đồng bộ design với code

Mỗi Screen ID có một file design riêng trong design/screens. Phần đã có UI mô tả component/field/label/layout/CSS/state/responsive theo commit cụ thể. Phần chưa có UI giữ các mục trống và trạng thái chờ cập nhật. Mọi thay đổi UI cập nhật file màn hình cùng PR theo [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]]. Component dùng chung cập nhật shared design và các override của màn liên quan.


### FE-UI-01 / iconography draft ngày 18/11/2026

Navigation dùng SVG outline một màu/currentColor; feature dùng cùng họ flat duotone theo primary/navy; illustration vector riêng. Dùng `Icon`, `FeatureIcon`, `Illustration` và catalog tập trung; không dùng emoji. Kích thước, trạng thái và phạm vi áp dụng tại [[digitalbanking-docs/docs-frontend/design/shared/03-iconography.md]]. Bản bổ sung này chờ review, không tự đổi baseline đã duyệt.

## FE-FND-03-UIUX — 04/12/2026

Triển khai một phần FE-UI-01..04: nguồn token dùng chung `src/shared/ui/theme.ts` cấp CSS variables và AntD, giữ palette hiện có; focus global dùng primary #2868b2. FieldFeedback gắn aria cho validation; CooldownNotice tách giây khỏi live status. Navigation v1 có skip link/active state; customer mobile có menu đầy đủ. Mobile input 16px và button min-height44px; không áp đơn vị native hoặc đổi toàn bộ font bảng staff. Không thay chuẩn quyền/secret/retry/Money. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Nguồn authenticated visual: BankingAppearance (ConfigProvider con + CSS .banking-refresh). Sidebar trắng240px, panel16/control10, control48, body16/table14, secondary#53667E và control border#8294A8. Login và global theme không đổi. Vùng table cuộn có tên/focus, recipient box read-only và status chữ/icon; runtime browser accessibility còn mở. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

## FE-04-01-TX-READABILITY — 12/12/2026

TransactionAmount (src/shared/ui) dùng formatter Money chính xác hiện có, CREDIT → +/token success xanh #237a52; DEBIT → −/token error đỏ #b53a3a. INTERNAL/enum không biết giữ trung tính không dấu, vì không được tự chọn góc nhìn khác API. Dấu hỗ trợ phân biệt ngoài màu. Áp các số tiền theo direction response ở history customer list/detail/recent, home v1 và staff list/detail. Số dư, hạn mức, review và receipt không có direction không suy diễn thành dòng tiền đã ghi nhận. Không đổi amount/payload/BE/precision/timezone. Back controls theo shared navigation, chờ review UI; [phiếu](../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Áp dụng DEC-ACCOUNT-VISIBILITY-20261213 cho hiển thị số tài khoản chính chủ v1. Tách nút mắt khỏi nút điều hướng và ô chọn. Dùng nhãn hành động Hiện hoặc Ẩn kèm tên mục và trạng thái aria-pressed. Hồ sơ là ngoại lệ. [Phiếu kiểm tra](../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

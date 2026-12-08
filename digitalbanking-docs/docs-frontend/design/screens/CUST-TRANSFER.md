# CUST-TRANSFER — Chuyển tiền theo từng bước

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản / ngày | 1.0 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Screen ID | CUST-TRANSFER |
| Trạng thái UI | Có source UI, có phần chờ cập nhật |
| Route trong code | /customer/transfers/new |
| Đặc tả | [[digitalbanking-docs/docs-frontend/features/FE-03-transfers.md]] |
| Source UI | 9e09a71fd2c79c0486c4ee958e02fa2ef884314e |
| Owner | Frontend |

## 1. Nguồn UI và phạm vi

[Source frontend/src/features/transfers/TransferPage.tsx dòng 43–178](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/transfers/TransferPage.tsx#L43-L178)

[Source frontend/src/features/transfers/TransferPage.tsx dòng 179–572](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/features/transfers/TransferPage.tsx#L179-L572)

[Source frontend/src/styles.css dòng 271–314](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L271-L314)

[Source frontend/src/styles.css dòng 563–585](https://github.com/TNoLisme/cloude/blob/9e09a71fd2c79c0486c4ee958e02fa2ef884314e/frontend/src/styles.css#L563-L585)

Mô tả UI đang có trong TransferPage, gồm recipient, amount, review/PIN, OTP, unknown và receipt. Task FE-03-01/02 chuyển hành vi sang contract step-up/PENDING/reference và cập nhật file này cùng code.

## 2. Bố cục và thứ tự vùng

BankingLayout customer → Heading Chuyển tiền → Steps nhỏ 4 bước Người nhận/Số tiền/Kiểm tra/Kết quả → Panel narrow theo state → ErrorPanel → nội dung state → footnote hướng dẫn reload/history.

## 3. Component và cấu hình

| ID | Component | Cấu hình / nội dung | Hành động |
|---|---|---|---|
| TRANSFER-STEPS | Steps | size small, responsive=false, current theo step/flow.intent | Hiển thị 4 bước |
| TRANSFER-PANEL | Panel narrow | Title Xác minh người nhận / Số tiền và lời nhắn / Kiểm tra giao dịch / Xác minh giao dịch / Kết quả giao dịch | Theo state |
| TRANSFER-RECIPIENT | Input numeric | accountNumber, label Số tài khoản người nhận, required 8–34 chữ số, autocomplete off | On change hủy recipient đã chọn |
| TRANSFER-RESOLVE | Note + ActionButton block | Tên và tài khoản che do hệ thống xác nhận, Xác minh người nhận | Resolver thành công đến bước số tiền |
| TRANSFER-RECIPIENT-CARD | .recipient | strong recipientDisplayName, account masked, Status Đã xác minh | Tĩnh trong bước số tiền |
| TRANSFER-SOURCE | Select | sourceAccountId, placeholder Chọn tài khoản nguồn, chỉ options ACTIVE, nhãn VND · masked | Chọn nguồn |
| TRANSFER-AMOUNT | Input suffix VND | Required số nguyên 2.000–10.000.000, maxLength8, numeric | Extra ghi khoảng hợp lệ |
| TRANSFER-MEMO | Input.TextArea | name memo, 3 rows, max140 | Lời nhắn |
| TRANSFER-FORM-ACTIONS | Button + ActionButton | Quay lại / Tiếp tục | Clear recipient khi quay bước0, tạo intent khi tiếp tục |
| TRANSFER-RECEIPT | Receipt | Money amount giữa, Descriptions một cột Người nhận/Tài khoản nhận/Nguồn/Lời nhắn | Dùng ở review/OTP/unknown/result |
| TRANSFER-PIN | CodeField secret | PIN giao dịch hoặc Nhập lại PIN giao dịch | Xác nhận chuyển hoặc đối soát cùng yêu cầu |
| TRANSFER-OTP | TransferOtp | Warning tiền chưa chuyển, ErrorPanel, CodeField OTP, Countdown, CTA Xác nhận OTP | Confirm-otp theo source |
| TRANSFER-CHECK | Button | Kiểm tra trạng thái | Query result |
| TRANSFER-UNKNOWN | Alert warning + Receipt | Chưa xác định kết quả, link Tra cứu lịch sử | Query nếu có result, nếu thiếu result nhập PIN gửi lại cùng intent |
| TRANSFER-RESULT | Result + Status + failure Alert | COMPLETED success, FAILED error, EXPIRED warning | Chi tiết giao dịch, Giao dịch mới khi terminal |

## 4. Style và kích thước

Steps max-width740, margin0 auto 28. Panel narrow max644/body28×32. Recipient flex column gap6/padding16, nền #F6F9FD/border #E5EDF7/radius9/margin-bottom24. Receipt và CodeField theo [[digitalbanking-docs/docs-frontend/design/shared/01-foundations-and-components.md]]. Form-actions border-top và justify-between. Result theo Ant theme.

## 5. Trạng thái và tương tác

Editing step0 resolver được version guard để bỏ response cũ. Step1 chọn source/amount/memo, submit tạo key rồi review. Review yêu cầu PIN. Unknown giữ intent, hướng dẫn tra soát. OTP render TransferOtp với deadline từ server. OTP confirm unknown/409 cố query trạng thái rồi giữ UI unknown nếu query lỗi. Result hiển thị status/failureCode và receipt. Giao dịch mới clear flow/form/recipient. BeforeUnload cảnh báo khi unknown hoặc đang busy. Request lock/cooldown theo useAction.

## 6. Responsive

Steps vẫn ngang vì responsive=false. Tối đa767 step title10px, icon24×24/line-height22, padding start6, icon margin-end5. Panel body24×20, receipt20×16/amount27px, form-actions wrap. Footnote11px và customer bottom nav theo layout.

## 7. Accessibility và nội dung

Form có label, scrollToFirstError ở bước nhập/OTP, CodeField secret/OTP. Các trạng thái có text thay vì chỉ màu. Wizard Steps hiện tại không có onChange, người dùng dùng CTA. Cần QA keyboard qua state và focus khi step/result đổi.

## 8. Cập nhật khi triển khai

FE-03-01 sửa flow và DTO, FE-03-02 cập nhật result/recovery/reload, GAP-02/08/09. Các giá trị 8–34, 2.000–10.000.000, memo140 và OTP sau create trong mục component mô tả source; giá trị triển khai đích được cập nhật theo FE-03 và OpenAPI.

Khi UI đổi, cập nhật component/selector và nội dung tại file này cùng PR, ghi source commit, trạng thái code và evidence. Quy trình chi tiết tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 9. Nhật ký

| Ngày | Thay đổi | Kiểm chứng |
|---|---|---|
| 09/11/2026 | Ghi mô tả UI theo source | Đọc code/CSS, chưa chạy lại browser |

## 10. Phần UI chưa có code

### GAP-09 — guard đối chiếu trước intent mới

28/11/2026 / DEC-INT-023: dashboard v1 dùng TransferRecoveryNotice ở mọi màn customer. Cờ chưa đối chiếu hiện warning và link /customer/transfers/recovery; không gắn label FAILED cho timeout/404/history rỗng. Cờ chỉ giá trị 1, không chứa dữ liệu, không reset khi logout. GAP-08 chưa mở gửi tiền nên chưa nối runSubmission vào callback POST; khi nối phải ghi guard trước mạng và giữ key/payload ở memory. Đây là điều kiện bắt buộc, không được bật gửi bằng cách bỏ guard.

### GAP-02 v1 — xác minh người nhận ngày 28/11/2026

Source mới src/features/transfers/v1/RecipientResolvePanel.tsx và recipient-api.ts, được mở từ dashboard v1 tại /customer/transfers/new. Dùng layout/tokens Ant hiện hành, không đổi preview legacy/v2. Panel gồm input số nhận, nút Xác minh, tên đầy đủ từ response + số che, nút Xem lại người nhận và Gửi lệnh disabled. Chưa có dữ liệu xác minh khóa xem lại; input đổi xóa kết quả ngay, abort/bỏ response cũ. Status quota có thời gian chờ; 422 chung không tiết lộ trạng thái nội bộ. Tên chỉ component memory, xóa khi rời màn/đổi phiên. Đây là lát GAP-02, không là hoàn tất form submit/OTP/result của M5. Người dùng chọn full name và quota qua chat 28/11; browser/manual review vẫn cần kết quả thực tế.

### Advisory trong review v1 · 05/12/2026

**Run-04 ngày07/12, thay mô tả RULE_ONLY run-03:** một request scenarios-v2/includeClassifier=true. Vẫn giữ các banner/câu hỏi C1–C5; reviewRecommended chỉ thêm câu “Bạn nên xác minh yêu cầu qua một kênh liên hệ độc lập trước khi chuyển tiền.” khi provider SUCCESS đạt ngưỡng cho case rule. Không có thêm câu hỏi hoặc score. Đang chờ/lỗi vẫn confirm được, rời review bỏ phản hồi. Server không streaming; FE chờ tối đa2.5s cho kết quả cuối. Xem [run-04](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-04.md), không đồng nhất component/API với browser hoặc UI review.

**Cập nhật hiện hành07/12 theo DEC-ADV-20261207-C:** panel giữ vị trí dưới review/trước các nút, một request RULE_ONLY; mô tả hai lượt bên dưới là lịch sử. C1/C3/C4 chỉ banner, C2/C5 có tối đa một câu hỏi. Chọn Không hiện “Bạn vẫn nên kiểm tra lại thông tin người nhận và mục đích chuyển tiền.”, banner không mất. Không cảnh báo/thiếu lịch sử/lỗi-quá hạn có câu riêng; feature off không render giả đã kiểm. Confirm không phụ thuộc advisory/đáp án. Cùng draft không hỏi lại sau back/review, đáp án/guidance bỏ khi rời review; đổi draft reset. [run-03](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-07-6b1ada9c/run-03.md) ghi subset browser sau sửa; UI review vẫn mở.

`PreTransferAdvisoryPanel` nằm dưới tóm tắt nháp, trước các nút “Sửa thông tin” và “Xác nhận chuyển tiền”. Cảnh báo giải thích tín hiệu từ lịch sử và đề nghị xác minh độc lập khi bị thúc giục. Trạng thái thiếu lịch sử dùng câu riêng với lỗi dịch vụ. Khi đổi nháp, panel huỷ request cũ và chỉ hiển thị kết quả khớp nháp hiện tại. Nút xác nhận vẫn do luồng chuyển tiền điều phối. Mức hiện tại là test thành phần và smoke mở trang đăng nhập QA, chờ review UI và browser có phiên CUSTOMER. [Phiếu kiểm chứng](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-02.md)

Phác thảo demo ca đã duyệt đề xuất lời nhắc nội tuyến, xác minh qua kênh chính thức, giữ nguyên vị trí nút khi trạng thái đổi và không hiện cảnh báo đến muộn sau khi đã xác nhận. [Copy đề xuất, trình tự và test](../../../docs-backend/modules/fraud/BE-AI-01-advisory-implementation-status.md#8-kế-hoạch-be-fe-cho-ca-giả-danh-ngân-hàng)

Demo v1 (`run-04`, lịch sử) từng hiển thị lời nhắc nội tuyến với lý do allowlist, dùng live region cho trạng thái và báo không thể đánh giá sau 700 ms; ở bản hiện hành (`run-08`), FE gọi hai lượt (rule trước, SystemOne sau) với deadline 2.500 ms và hỗ trợ `purposeCategory` tùy chọn. Trình duyệt đã kiểm cảnh báo, thiếu lịch sử, quá hạn và xác nhận giả lập. Cần duyệt UI riêng và kiểm hành trình browser với backend QA trước nghiệm thu tích hợp. [Phiếu run-04](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-04.md)

Môi trường QA API mode `5184` cung cấp kịch bản thật với tài khoản tổng hợp. Trong test DOM gọi API thật, nháp 350.000 VND đến đích chưa xuất hiện nhận `WARNING`, đổi nháp còn 150.000 VND bỏ cảnh báo cũ. Lời nhắc đến từ rule BE. QA đã bỏ phụ thuộc LLM cục bộ. [Phiếu run-06](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-06.md)

### Step-up 428 trước create theo contract mới

### Trạng thái PENDING và receipt theo reference của contract mới

## FE-03-01-MOCK — form/review ngày 21/11/2026

Preview độc lập ở `/customer/transfers/new?transferPreview=v2` có Steps Nhập thông tin → Kiểm tra → Kết quả chờ contract. Form lấy tài khoản nguồn ACTIVE/VND từ GET accounts fixture; có kịch bản dữ liệu/rỗng/chậm/lỗi. Input accountNumber 6–20 chữ số, Money string đúng hai số lẻ/dương và lời nhắn tối đa255. Review trình bày nguồn masked, số tài khoản nhận chưa xác minh, số tiền, VND và lời nhắn. Không có thẻ recipient “Đã xác minh”, PIN, OTP hoặc receipt; nút Gửi lệnh disabled với lý do GAP-02/08/09. Không áp các ngưỡng legacy 8–34 hay 2.000–10.000.000. Layout demo chưa duyệt UI cuối. [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-MOCK/2026-11-21-fb0db95/run-01.md]].

Browser 22/11/2026 đã xem form, review và kịch bản tài khoản rỗng; nút gửi vẫn disabled. Kết quả chi tiết tại [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-MOCK/2026-11-22-07ccdaf/result.md]]. Chưa duyệt UI hoặc tích hợp BE.

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].
# Trạng thái v1 mới nhất — M5 ngày 28/11/2026

Lát v1 `/customer/transfers/new` nay dùng M5TransferPage, thay panel recipient độc lập bằng form/review/OTP/submit/result. Đây là wiring M5 user cho phép, chưa duyệt thiết kế cuối; preview mock v2/legacy bên dưới giữ nguyên. Form nguồn ACTIVE/VND, loại own/intra-bank, destination own accountId hoặc resolver embedded, Money hai số lẻ dương, nội dung255 và hạn mức server. Review khóa sửa khi bắt đầu intent. OTP/resend/cooldown theo BE; không FIDO/PASSCODE. Unknown hiện cùng-key retry có giới hạn và kiểm tra reference; không có nút tạo key thay thế. Chi tiết DEC-INT-024, management/18 và run-04; browser critical flow còn mở.

29/11/2026 — ô Số tiền (VND) hiển thị ví dụ `20000.00`. Khi rời ô có số tiền chưa hợp lệ, ô báo lỗi và giải thích yêu cầu số dương, đúng hai chữ số sau dấu chấm. Nhập hợp lệ gỡ lỗi. Trợ năng liên kết thông báo với ô nhập qua `aria-describedby`. Nút xem lại vẫn yêu cầu các điều kiện form và xác minh hiện hành.

## Bổ sung DEC-AI-03 ngày 05/12/2026

Form chọn mục đích tùy chọn bên cạnh nội dung hiện hành, review hiển thị nhãn danh mục. Backend lưu mục đích, lịch sử và chi tiết đọc lại đúng danh mục. Panel có thêm lý do tổng tiền 24h, tần suất 24h và chuỗi 10 phút toàn customer. Rule hiện trước, SystemOne bổ sung sau. Cảnh báo của cùng nháp được giữ khi request sau lỗi. Đổi purpose/source/destination/amount/session hủy luồng đánh giá cũ. [Phiếu run-08](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md)

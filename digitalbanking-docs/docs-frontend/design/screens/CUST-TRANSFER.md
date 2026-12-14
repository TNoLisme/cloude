# CUST-TRANSFER — Chuyển tiền theo từng bước

> Trong bản FE-REL-V1-AUDIT-14, xác minh chuyển tiền dùng mã OTP, giữ intent và key trong bước review/submit.

> Concept05/12/2026: review bỏ box Kiểm tra trước khi gửi và câu Nếu được yêu cầu..., căn giữa card; OTP bỏ3 câu nhắc được yêu cầu, giữ expiry/countdown và điều kiện action. Box người nhận trên form giữ nguyên. Không thay code/flow/retry. [Thiết kế](../proposals/2026-12-04-banking-refresh/README.md), [evidence](../../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-05-c1092cc/run-01.md).

> Concept04/12/2026, run-02: người dùng yêu cầu **box riêng hiển thị tên người nhận, chỉ sửa thiết kế chưa sửa code**. [Frame desktop/mobile và quy cách box](../proposals/2026-12-04-banking-refresh/README.md#điều-chỉnh-box-người-nhận--04122026--run-02): read-only, nhãn Người nhận, tên đậm và hàng trạng thái xác minh kèm dấu kiểm. Đây là cập nhật concept để review, không mô tả UI runtime đã thay đổi hoặc sửa baseline nghiệp vụ bên dưới. [Evidence](../../evidence/FE-FND-03-VISUAL-CONCEPT/2026-12-04-c1092cc/run-02.md).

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

> **Thiết kế Advisory v4: Draft — chờ review.** Metadata Hoàn thành của baseline không nghiệm thu UI/browser/E2E của Extension. Chi tiết ở mục Advisory; [[digitalbanking-docs/docs-backend/modules/fraud/demo/BE-AI-07-cases-and-demo.md|demo API thật/preview và deadline]].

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

### Advisory trong review v1 — scenarios-v4, 09/12/2026

PreTransferAdvisoryPanel nằm dưới tóm tắt nháp, trước Sửa thông tin/Xác nhận chuyển tiền. Một combined request, timeout UI 5000ms; nút xác nhận không chờ assessment. Không có lượt rule sớm rồi gọi SystemOne bổ sung.

Banner vàng nhắc kiểm tra người nhận/yêu cầu; đỏ khuyên dừng lại và xác minh độc lập. Chỉ C2/C5 có một câu hỏi khi final warning giữ case; Có/Không chắc có hướng dẫn xác minh, Không vẫn có nhắc kiểm tra. Không có cảnh báo không diễn giải an toàn. Thiếu lịch sử/không khả dụng có copy trung tính riêng; feature off không hiện giả đã kiểm. Không lộ score/model/provider/error kỹ thuật.

Đổi nháp hoặc rời review hủy/bỏ response cũ. Cùng nháp không hỏi lại sau back/review; đáp án/guidance không lưu bền. Mục đích tùy chọn hiển thị cùng tóm tắt nháp và đọc lại ở history/receipt. Logic case/provider ở [[digitalbanking-docs/docs-common/design/06. transfer-advisory.md|design/06]], kết quả [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md|run-06]]. Component/API pass không thay browser/UI review.

Preview riêng có đủ case/màu/neutral/slow/error và confirm chỉ nội bộ; xem [[digitalbanking-docs/docs-backend/modules/fraud/demo/BE-AI-07-cases-and-demo.md|guide demo]]. Các mốc UI 700ms/2.5s/hai POST/RULE_ONLY được giữ trong [[digitalbanking-docs/docs-backend/modules/fraud/tasks/evidence/BE-AI-verification-index.md|evidence lịch sử]], không phải thiết kế hiện tại.

### Step-up 428 trước create theo contract mới

### Trạng thái PENDING và receipt theo reference của contract mới

## FE-03-01-MOCK — form/review ngày 21/11/2026

Preview độc lập ở `/customer/transfers/new?transferPreview=v2` có Steps Nhập thông tin → Kiểm tra → Kết quả chờ contract. Form lấy tài khoản nguồn ACTIVE/VND từ GET accounts fixture; có kịch bản dữ liệu/rỗng/chậm/lỗi. Input accountNumber 6–20 chữ số, Money string đúng hai số lẻ/dương và lời nhắn tối đa255. Review trình bày nguồn masked, số tài khoản nhận chưa xác minh, số tiền, VND và lời nhắn. Không có thẻ recipient “Đã xác minh”, PIN, OTP hoặc receipt; nút Gửi lệnh disabled với lý do GAP-02/08/09. Không áp các ngưỡng legacy 8–34 hay 2.000–10.000.000. Layout demo chưa duyệt UI cuối. [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-MOCK/2026-11-21-fb0db95/run-01.md]].

Browser 22/11/2026 đã xem form, review và kịch bản tài khoản rỗng; nút gửi vẫn disabled. Kết quả chi tiết tại [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-MOCK/2026-11-22-07ccdaf/result.md]]. Chưa duyệt UI hoặc tích hợp BE.

## Bổ sung preview ngày 13/11/2026 — được duyệt UI/mock ngày 14/11/2026

Source tham chiếu đã được khôi phục tại digitalbanking-frontend. Màn này có thể mở qua thanh Preview UI; APP-BOOTSTRAP dùng trạng thái Khôi phục phiên. Khung preview tại src/mocks/PreviewShell.tsx, adapter tại src/mocks/legacy-preview.ts. Đây là fixture chỉ xem được người phụ trách FE cho phép ngày 13/11/2026; thao tác thiếu contract bị khóa, không thay đặc tả nghiệp vụ đích. Các trạng thái sâu của form register/recovery/PIN chưa được mô phỏng. Task FE-FND-02-MOCK được người phụ trách FE duyệt UI/mock trong chat ngày 14/11/2026; nhiệm vụ đồng bộ contract và tích hợp vẫn mở; bằng chứng và giới hạn ở [[digitalbanking-docs/docs-frontend/evidence/FE-FND-02-MOCK/2026-11-13-c1760f1/run-01.md]].
## Mốc tích hợp v1 — M5 ngày 28/11/2026

Lát v1 `/customer/transfers/new` nay dùng M5TransferPage, thay panel recipient độc lập bằng form/review/OTP/submit/result. Đây là wiring M5 user cho phép, chưa duyệt thiết kế cuối; preview mock v2/legacy bên dưới giữ nguyên. Form nguồn ACTIVE/VND, loại own/intra-bank, destination own accountId hoặc resolver embedded, Money hai số lẻ dương, nội dung255 và hạn mức server. Review khóa sửa khi bắt đầu intent. OTP/resend/cooldown theo BE; không FIDO/PASSCODE. Unknown hiện cùng-key retry có giới hạn và kiểm tra reference; không có nút tạo key thay thế. Chi tiết DEC-INT-024, management/18 và run-04; browser critical flow còn mở.

29/11/2026 — ô Số tiền (VND) hiển thị ví dụ `20000.00`. Khi rời ô có số tiền chưa hợp lệ, ô báo lỗi và giải thích yêu cầu số dương, đúng hai chữ số sau dấu chấm. Nhập hợp lệ gỡ lỗi. Trợ năng liên kết thông báo với ô nhập qua `aria-describedby`. Nút xem lại vẫn yêu cầu các điều kiện form và xác minh hiện hành.

## Bổ sung DEC-AI-03 ngày 05/12/2026

Form chọn mục đích tùy chọn bên cạnh nội dung hiện hành, review hiển thị nhãn danh mục. Backend lưu mục đích, lịch sử và chi tiết đọc lại đúng danh mục. Panel có thêm lý do tổng tiền 24h, tần suất 24h và chuỗi 10 phút toàn customer. Rule hiện trước, SystemOne bổ sung sau. Cảnh báo của cùng nháp được giữ khi request sau lỗi. Đổi purpose/source/destination/amount/session hủy luồng đánh giá cũ. [Phiếu run-08](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md)

## Điều chỉnh form chuyển nội bộ — 30/11/2026

Theo yêu cầu người phụ trách FE trong chat, v1 có hai vùng: Thông tin chuyển tiền (tài khoản nguồn, hình thức qua số tài khoản/giữa tài khoản của tôi) và Thông tin người nhận (số tài khoản, tên chỉ đọc, số tiền, nội dung, Tiếp tục). Chỉ chuyển trong Digital Banking, không có lựa chọn ngân hàng ngoài hoặc tính năng lưu thụ hưởng từ ảnh tham khảo. Label và input thành hai cột trên desktop, một cột ở chiều rộng tối đa 900px; dùng Ant Design và palette hiện hành.

Khi rời ô số tài khoản hợp lệ 6–20 chữ số, tự gọi resolver v1. Tên hiển thị trực tiếp từ response; không còn nút Xác minh trong form này. Input đổi xóa xác minh ngay, hủy request và bỏ response cũ. Không gọi lại khi số đã được xác minh giữ nguyên; số sai định dạng báo lỗi, không gọi mạng. Loading/lỗi/retry/cooldown là trạng thái của trường tên; tên không cho người dùng sửa. Chưa xác minh thành công thì không được Tiếp tục. Luồng giữa tài khoản của tôi vẫn dùng accountId theo contract.

Không hiển thị số liệu hạn mức giao dịch/ngày trên form. Kiểm tra hạn mức khi chuẩn bị và gửi lệnh vẫn theo API; lỗi tải dữ liệu trình bày “Chưa thể chuẩn bị giao dịch. Vui lòng thử lại.”. Bỏ chú thích BE/FE/contract và mã lỗi/correlation thô tại kết quả; giữ lỗi nhập, OTP, giao dịch chưa rõ kết quả và mã giao dịch để người dùng xử lý. Hạn mức là màn nghiệp vụ riêng, không bị xóa trong lần sửa bố cục form này.

Bằng chứng API QA/browser, ảnh desktop/mobile và giới hạn tại [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-01.md]]. Thiết kế cuối còn chờ người dùng duyệt, không đóng các phần M5 còn mở.

### Nhập số tiền nguyên — 30/11/2026 / run-02

Theo người dùng chốt sửa riêng FE trong chat, ô Số tiền (VND) nhận số nguyên dương như `20000`; placeholder/ví dụ đổi thành `20000`. Form giữ nguyên chuỗi đang nhập, chuẩn hóa thành `20000.00` trước validation/review và gửi API, không dùng Number/parseFloat hoặc làm tròn. Số nguyên có số 0 đầu được chuẩn hóa bằng chuỗi. Giữ khả năng nhập Money hai số lẻ đang có; giá trị 0/âm/sai định dạng/vượt precision bị khóa tiếp tục. Quy tắc Money/BE, OTP, key/retry không đổi. Nội dung này thay yêu cầu người dùng phải gõ `.00` ở ghi chú ngày 29/11 và run-01. [Kết quả run-02](../../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-02.md).

### Xác thực bổ sung bằng passcode — 30/11/2026

Khi v1 trả challenge methods=PASSCODE, vùng xác thực chuyển tiền dùng input password passcode6–8 số, nút Xác nhận passcode và Dùng mã OTP. Không hiển thị Gửi lại OTP khi đang PASSCODE; chuyển sang OTP phải qua API đổi phương thức, giữ challenge/intent/key/body/budget. Phương thức do BE trả, không thêm PIN vào chuyển tiền không cần step-up. Vùng review/receipt/unknown-outcome giữ hành vi hiện có. Theo DEC-ID-PASSCODE-20261130 và [phiếu chạy](../../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md).

### P1 — Biên nhận chuyển tiền / 03/12/2026

Biên nhận terminal v1 tại `/customer/transfers/new` dùng `TransferReceipt`: mã giao dịch, trạng thái tiếng Việt, số tiền chính xác kèm VND, tài khoản nguồn/nhận từ `accountNumberMasked`, thời điểm tạo từ `createdAt` server (formatter chung Asia/Ho_Chi_Minh). Không lấy thời gian máy hoặc dữ liệu nhập form để dựng biên nhận. Không đưa correlation thô trở lại UI theo yêu cầu điều chỉnh form 30/11.

201/replay và terminal GET có receipt được hiển thị trực tiếp. 422 FAILED chỉ có reference thì đọc `getTransfer` một lần bằng query theo user/reference; không retry tự động, refetch focus/reconnect hoặc POST lại. Request có AbortSignal, cache receipt được thu hồi khi không còn consumer và dùng cơ chế xóa cache theo phiên hiện hữu. Chỉ hiển thị chi tiết nếu reference/status khớp kết quả terminal; đọc lỗi hoặc kết quả mâu thuẫn giữ trạng thái đã xác nhận và báo chưa tải được chi tiết, dẫn người dùng qua link Lịch sử/Đối chiếu hiện hữu. PENDING/unknown/rejected không mở receipt terminal.

FET-04/AC-014/AC-023: kiểm các field server, Money tối đa, masking, success/replay, FAILED đọc GET, 404/429/500, status không khớp và abort khi rời màn. Đây là kiểm thử FE/MSW, chưa thay evidence browser/API thật hoặc nghiệm thu task cha. [Phiếu chạy](../../evidence/FE-03-02-RECEIPT/2026-12-03-c1092cc/run-01.md).

## FE-FND-03-UIUX — 04/12/2026

Readiness hint cạnh Tiếp tục, accounts loading/empty/refetch; điều kiện ready giữ nguyên. Focus h2 review/challenge/unknown/result và quay về amount khi sửa. Countdown tách giây khỏi live region. Form/layout token chung; không đổi Money, key/body, OTP/passcode, TTL hoặc retry. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

M5TransferPage gom phần source/kind/destination/recipient/payment vào một card. RecipientResolvePanel embedded trả fields, box Người nhận read-only có tên/status chữ+icon và auto-wrap; đổi số xóa tên cũ, giữ epoch/abort. Stepper đổi theo UI phase; review ẩn editor, Money lớn/card căn giữa, Sửa trả focus amount. Không thêm box/câu nhắc đã bỏ, không đưa số liệu hạn mức trở lại form, không đổi controller/ready/key/retry. Challenge OTP/passcode giữ expire/cooldown và khóa hiện hành. Source, ranh giới và đối chiếu tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]]. UI cuối/browser/API acceptance và task cha chưa nghiệm thu.
## Ghép MVP FE–BE ngày 08/12/2026

Form Banking Essential giữ purposeCategory, advisoryDraftId và panel cảnh báo của audit. Xác minh người nhận tự động khi rời input, nút Tiếp tục mở review. Step-up, key/body và retry theo server. Biên nhận hiển thị thời điểm hoàn tất khi có, dùng thời điểm tạo cho dữ liệu cũ. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].

Form chọn mục đích tùy chọn cạnh nội dung, review hiển thị danh mục; history/receipt đọc lại đúng mục đích đã lưu. Flow hai lượt của [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md|run-08 ngày 05/12]] là lịch sử; semantics cảnh báo hiện tại theo phần scenarios-v4 phía trên.


## Tích hợp AI v4 ngày09/12/2026

PR23 ghép yuiyL7363fc9b vào integrationf51b267a, giữ Banking Essential/OTP/CSRF và thêm v4/V40. Đã kiểm API20/20, Chrome9/9, native OTP/replay2/2, security/trace/ledger9/9 và59biên rule; provider double được ghi rõ, hosted chưa chạy. Full CI cuối và receipt merge đang theo dõi trong [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration/report.md]]. Không thay human/owner sign-off hoặc mốc main.


## FE-03-01-TRANSFER-UI — bỏ liên kết cuối form, 10/12/2026

Theo yêu cầu chat10/12, bỏ hai link thường trực “Đối chiếu kết quả / tra soát” và “Lịch sử giao dịch” ở cuối M5TransferPage. Import Link không còn dùng đã bỏ. Menu/route lịch sử, recovery có điều kiện khi cần xác định kết quả, guard/cùng-key retry/check/receipt và API giữ nguyên. Không xóa nghiệp vụ tra cứu theo FR023/UC008. [Phiếu chạy](../../evidence/FE-03-01-TRANSFER-UI/2026-12-10-8e7429e/run-01.md). Chờ review UI, không đóng task cha.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

## FE-03-02-RECEIPT-UI — 12/12/2026

Theo chat người dùng12/12: màn thành công bỏ dòng Trạng thái, đổi nhãn completedAt thành “Thời gian hoàn thành giao dịch” (thiếu completedAt vẫn ghi Thời điểm tạo), đổi nút về form thành “Thực hiện giao dịch khác” với icon quay lại và box riêng. Review và receipt dùng TransferSummary.module.css: số tiền lớn trên nền nhẹ, nhãn trên/giá trị đậm bên dưới, phân cách từng trường, xuống dòng cho dữ liệu dài và mobile. Receipt chỉ dùng field server/reference/status khớp; số tài khoản vẫn masked, không dựng dữ liệu từ form. Review giữ recipient đã xác minh, nội dung và mục đích; nút xác nhận/sửa, OTP/retry/guard giữ nguyên. Chờ review UI, không thay nghiệm thu task cha/API thật. [Phiếu chạy](../../evidence/FE-03-02-RECEIPT-UI/2026-12-12-f9e549f7/run-01.md).

## FE-03-01-OTP-UI — 12/12/2026

Challenge M5 thay input đơn và các nút rời bằng kiểu OTP login: card trắng/radius20/shadow nhẹ, rộng tối đa560px, icon điện thoại+tin nhắn, heading Xác thực chuyển tiền, mô tả kênh nhận masked từ server (fallback kênh đã đăng ký). Countdown mm:ss trên phải lấy expiresAt; hết hạn có thông báo và controller khóa verify. Input thật one-time-code/numeric/max8 với6 ô hiển thị, mở8 khi nhập hơn6 chữ số; paste/caret/focus/disabled dùng chung OtpCodeInput với login. Nút chính Xác minh OTP đầy chiều rộng; Gửi lại OTP/Hủy xác minh bên dưới. Focus heading h2 giữ điều hướng bước, Enter submit theo canVerify, xóa mã sau verify/resend/cancel. Không hiện remainingAttempts mới khi server không trả cập nhật. Lỗi an toàn từ controller tiếp tục Alert hiện hành.

Source: M5TransferPage.tsx, shared/ui/OtpCodeInput.tsx và OtpChallenge.module.css. Giữ canVerify/canResend/isBusy, OTP validation, purpose/key/body/CSRF và ngưỡng server. Đây là step-up do428, không cho vượt hard limit. Chờ review UI; [phiếu/ảnh/checks](../../evidence/FE-03-01-OTP-UI/2026-12-12-4ddaf17c/run-01.md).

## FE-02-01-SELF-FULL-NUMBERS — 12/12/2026

Chốt người điều hành12/12/2026: self phone đầy đủ/null tại hồ sơ; STK chính chủ đầy đủ tại home/account/source selector/history account filter. Không mở phone/accountNumber cho staff hoặc counterparty/history/receipt. Email/CCCD/OTP/quyền/DB schema không đổi. Hiện trực tiếp, không OTP riêng khi đọc; no-store và không plaintext log/persistent storage. Source v1: HomeAccountSummary/V1HomeOverview, AccountInformation/AccountDetail, CustomerProfileView, M5TransferPage (source/own-account selectors) và HistoryView (account filter). Những mô tả masked ở các mốc trước giữ lịch sử; trong phạm vi self đã chốt, UI ưu tiên accountNumber/phone do BE trả. Không thay số tiền/description/destination trong request, không đổi các trường tài khoản masked ở review/receipt/counterparty. Khi phone=null hiển thị Chưa cập nhật; giữ số0 đầu. [Phiếu](../../evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c/run-01.md), chờ review UI/API hosted và task cha vẫn mở.

## Control quay lại — 12/12/2026

Control quay lại trong source/preview của màn kế thừa BackButton/BackLink có ArrowLeftOutlined, nền xanh nhạt, min44px, hover/focus/disabled và chữ wrap theo [shared navigation](../shared/02-layouts-and-navigation.md). Giữ destination/callback/flow/permissions hiện có; không đổi API. [phiếu và ảnh](../../evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Che số tài khoản nguồn và số tài khoản nhận cùng chủ trong cả danh sách lẫn mục đã chọn. Mỗi bộ chọn có nút mắt riêng. Nhãn TK theo thứ tự danh sách nguồn giúp phân biệt các tài khoản. Giữ cách hiển thị thông tin người nhận khác chủ và các bước xác nhận. [Phiếu kiểm tra](../../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

## Xác thực PIN giao dịch v1 — 14/12/2026

- Từ thẻ **Xem lại giao dịch**, nút **Xác nhận chuyển tiền** mới đọc trạng thái PIN. Khi cần thiết lập, panel thu mật khẩu đăng nhập, PIN mới và xác nhận PIN.
- Panel **Xác thực mã PIN giao dịch** hiển thị người nhận, số tiền, 6 ô PIN trên một hàng theo kiểu OTP, số lần thử hoặc thời điểm hết khóa. Mỗi chữ số hiện thành dấu chấm. Viền xanh đánh dấu vị trí nhập. Nút **Xác nhận PIN** chỉ bật khi đủ 6 số và được phép thử. **Quay lại** xóa PIN và trở về review. Sau xác thực PIN, luồng nhận kết quả hoặc tiếp tục OTP theo phản hồi 428.
- Khi proof hết hạn trong cửa sổ retry, màn đối chiếu cho phép xác thực lại PIN cho đúng yêu cầu đang giữ. Focus chuyển tới tiêu đề panel khi đổi bước.
- Sau khi hết khóa ngay trên màn hình, hiển thị số lượt còn lại theo phản hồi xác thực mới nhất. Khi nhận 429 có thời gian chờ, dùng thông báo đếm ngược chung, khóa ô PIN và nút **Xác nhận PIN**. Người dùng có thể **Quay lại**. Nút xác nhận ở bước xem lại vẫn chờ hết thời gian này. Hết thời gian chờ, mở lại thao tác và không tự gửi mã.

### Kiểm tra bản CD · 14/12/2026

Cảnh báo vàng C3 nhắc đối chiếu tổng tiền và các khoản đã chuyển tới cùng tài khoản ngay trước hai nút hành động. Thông báo sau PIN phân biệt số dư khả dụng không đủ và vượt hạn mức theo giao dịch hoặc ngày, kể cả trên kết quả FAILED có mã. Không hiển thị nội dung lỗi thô. [Ảnh C3](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-14-5c4e302d/c3-15m.png) · [Biên nhận](../../evidence/FE-REL-V1-AI-ADVISORY/2026-12-14-5c4e302d/receipt-15000000.png).

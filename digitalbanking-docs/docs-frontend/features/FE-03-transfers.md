# FE-03 — Chuyển tiền và phục hồi kết quả

> Trong bản FE-REL-V1-AUDIT-14, challenge chuyển tiền dùng OTP, giữ intent/key khi gửi tiếp. Xem [bàn giao](../management/26-audit-be-v14-compatibility.md).

| Thuộc tính | Giá trị |
|---|---|
| Dự án / mã | Digital Banking MVP / FE-03 |
| Phiên bản / ngày | 1.2 / 09/11/2026 |
| Trạng thái tài liệu | Hoàn thành |
| Phê duyệt v1.2 | Người phụ trách Frontend chốt trong chat ngày 09/11/2026 |
| Baseline đã chốt | Nội dung trước phần bổ sung design được người phụ trách FE xác nhận ngày 09/11/2026 |
| Owner / reviewer | Frontend / Backend, QA |

> **Advisory v4 (09/12/2026): Draft — chờ review.** Phê duyệt baseline trong bảng trên không nghiệm thu Extension/browser/E2E. Đặc tả hiện hành ở mục Advisory phía dưới; [[digitalbanking-docs/docs-backend/modules/fraud/demo/BE-AI-07-cases-and-demo.md|hướng dẫn demo]], [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md|checks ngoài E2E]].

## 1. Mục tiêu và phạm vi

Customer chuyển giữa tài khoản cùng chủ hoặc đến tài khoản khác trong hệ thống. FE thu thập thông tin, review, step-up khi server yêu cầu, gửi đúng intent/key và theo dõi kết quả. Biên nhận thể hiện reference/status/amount/time/correlation, thông báo kết quả theo FR-041/043.

## 2. Nguồn và phụ thuộc

Yêu cầu tại [[digitalbanking-docs/docs-common/03. SRS.md]], API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

FR-013–026/034/038/041/043–046, UC-005–008/014–015, AC-006–014/018/022/025–026/033–034. Contract 07 §5/6/8.3 và [[digitalbanking-docs/docs-backend/modules/_overview/04-transfer.md]], [[digitalbanking-docs/docs-backend/modules/_overview/05-ledger.md]].

[[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-IDEM-01 — Transfer intent]], [[digitalbanking-docs/docs-frontend/standards/04-auth-and-security.md#FE-AUTH-03 — Challenge và step-up dùng chung]], [[digitalbanking-docs/docs-frontend/standards/03-api-and-data.md#API-DATA-01 — Kiểu dữ liệu và định dạng]].

## 3. Màn hình và điều hướng

CUST-TRANSFER và CUST-RESULT, policy CUSTOMER/TRANSFER_CREATE. Form có các bước nhập → review → gửi/challenge → kết quả. History/detail liên kết FE-04. Recipient lookup/confirmation UX chờ GAP-02.

### Design UI của màn hình

- [[digitalbanking-docs/docs-frontend/design/screens/CUST-TRANSFER.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/CUST-RESULT.md]].
- [[digitalbanking-docs/docs-frontend/design/screens/CUST-TX.md]].

Trạng thái đã có code và các vùng chờ cập nhật được ghi trong từng file. Quy tắc cập nhật tại [[digitalbanking-docs/docs-frontend/design/README.md#UI-DOC-01 — Cập nhật theo màn hình]].

## 4. Luồng người dùng

1. Load account nguồn và limits hiện tại, chọn destination bằng accountId cùng chủ hoặc accountNumber.
2. Validate, chuẩn hóa Money/currency/description và hiển thị review.
3. Xác nhận tạo intent/key rồi createTransfer. Khóa form cho intent đang gửi.
4. Nếu 428 nhận TRANSFER_STEP_UP, verifyStepUp rồi retry cùng key/body theo 07 §6.2.
5. 201 COMPLETED mở receipt. 200 replay diễn giải status trong body. 202 PENDING là nhánh contract đề xuất, theo dõi bằng reference khi backend hỗ trợ.
6. Lỗi 422 hiển thị mã nghiệp vụ, lấy reference/failure data nếu Problem extension cung cấp. Lỗi 500 AUDIT_WRITE_FAILED hoặc timeout giữ trạng thái cần xác minh.
7. Có reference gọi getTransfer đến terminal hoặc đạt giới hạn poll theo API-RETRY-01.
8. Terminal refetch account/limits/history và cho xem receipt hoặc lỗi server xác nhận.

## 5. Trạng thái giao diện

| Trạng thái UI | Ý nghĩa và hành động |
|---|---|
| Editing/review | Có thể sửa, xác nhận tạo intent |
| Submitting | Chặn gửi lặp và đổi payload |
| Challenge | OTP/method theo server, intent giữ nguyên |
| PENDING | Server đã trả reference và đang xử lý |
| Unknown | Transport chưa xác định kết quả, giữ key/reference, action kiểm tra |
| COMPLETED | Receipt từ server |
| FAILED | Lỗi server xác nhận, xem detail và nguồn tiền đã refetch |
| Conflict/in-progress | Đối chiếu hoặc chờ Retry-After |

FE-03-01 thống nhất trạng thái giao dịch theo contract và flow step-up, FE-03-02 xử lý pending/unknown theo bảng công việc tiếp theo trong tracker.

## 6. Thành phần và dữ liệu

TransferForm, TransferReview, TransferIntentController, ChallengeDialog, TransferStatusPanel, Receipt. Query account/limits đọc, intent/key/payload/challenge memory theo API-IDEM-01. RequestHash do server canonicalize, FE giữ payload chuẩn hóa bất biến khi retry. Số dư UI cập nhật từ query server.

## 7. Tương tác API

| operationId | Method / path | Vai trò |
|---|---|---|
| listAccounts / getLimits | GET /accounts, GET /limits | Nguồn tiền/hạn mức |
| createTransfer | POST /transfers | Idempotency-Key và CSRF |
| verifyStepUp | POST /auth/step-up/verify | Verify challenge theo binding |
| getTransfer | GET /transfers/{reference} | Trạng thái và receipt |

Destination theo schema Destination và các nhánh oneOf trong YAML, amount Money, description tối đa 255. Retry transfer sau verify được server tìm challenge bằng key/hash theo 07, sensitive-action header thuộc FE-05/08.

## 8. Validation và thông báo

Amount dương, decimal đúng schema, source/destination hợp lệ, description theo maxLength. Validate cả own transfer source khác destination khi có ID. Số dư/limit được server kiểm tra lại.

Map INSUFFICIENT_BALANCE, LIMIT_EXCEEDED, ACCOUNT_INACTIVE, FRAUD_BLOCKED, STEP_UP_CHALLENGE_MISMATCH và idempotency codes trong error catalog. Ngưỡng step-up lấy quyết định server. 428 là trạng thái yêu cầu xác thực trước tạo transfer.

## 9. Trường hợp đặc biệt

Double click giữ một intent. Cùng key khác payload dừng và đối chiếu. Thay đổi destination/amount sau challenge tạo context mới sau khi giải quyết intent cũ. Timeout/abort có thể đã xử lý server. Reload khi chưa biết reference theo GAP-09, UI dẫn history và chặn lặp vô thức bằng thông báo xác minh trước gửi mới. Có reference dùng direct lookup. Transfer terminal giữ trạng thái server, failure/reconcile có evidence BE.

## 10. Tiêu chí nghiệm thu

- FET-04 cho own/intra-bank, validation/source/destination/limit và receipt.
- FET-05 chứng minh 428 trước create, verify và cùng key/body, sai/expired/locked challenge.
- FET-06 cho double click, replay, in-progress và conflict.
- FET-07 cho pending/timeout/reload, reconcile và audit failure.
- FE/QA gắn report BE cho một debit/credit, rollback, audit bền vững và AC-034.
- Notification failure được trình bày phù hợp kết quả transfer đã xác nhận theo AC-025.

## 11. Liên kết triển khai

FE-03-01 và FE-03-02 trong [[digitalbanking-docs/docs-frontend/management/03-work-tracker.md]]. Nội dung điều chỉnh intent/key, step-up và reference được ghi tại mục công việc tiếp theo. Evidence gắn FET-04–07 và D2/D3 phía BE.

## 12. Vấn đề cần chốt

**28/11/2026 — GAP-09 theo ủy quyền FE / DEC-INT-023:** giữ GET transfer reference và history hiện có, không thêm BE lookup-by-key. Guard localStorage chỉ cờ 1 không dữ liệu, không TTL, giữ qua reload/logout; key/payload/reference/user/PII không persist. UI /customer/transfers/recovery cho GET thủ công, history link và kết thúc đối chiếu bằng khai báo user đã xác định outcome; không xem empty history/404/timeout là FAILED, không tự resend. Reference tin cậy của live attempt + terminal GET mới tự gỡ cờ; reload làm mất binding nên không tự clear theo dòng lịch sử bất kỳ. GAP-08 bắt buộc dùng guard trước callback POST và cấp reference từ đúng response; chưa wire mutation thì không tuyên bố FET-07/M5 E2E đạt. Quyết định chi tiết management/17; kết quả thực tế M5/run-03.

**28/11/2026 — GAP-02 đã chốt phương án qua chat FE (DEC-INT-022):** bổ sung `resolveTransferRecipient` POST /api/v1/transfer-recipients/resolve, full name theo ngoại lệ Security, số che/last4, quota PostgreSQL 10/user/phút và 30/IP/phút. Lát FE v1 tại /customer/transfers/new chỉ xác minh/xem lại người nhận; sửa số nhận hoặc đóng flow xóa tên/kết quả, bỏ response cũ. Không persist hoặc đưa tên vào Query cache/URL/log. Lỗi 422 dùng thông báo chung; 429 tôn trọng Retry-After. Nút gửi giữ khóa GAP-08/09; không đổi behavior createTransfer hoặc mock v2. Handoff BE/Security và kết quả thực tế tại management/15,16 và evidence M5/run-02.

GAP-02 và GAP-09 đã có quyết định FE theo cập nhật 28/11 phía trên; kiểm chứng tích hợp còn theo tracker. GAP-08 binding/response/retry và toàn luồng submit còn mở. Ngưỡng/TTL giữ theo 07; GAP-01 cho PIN legacy vẫn độc lập. Không coi quyết định thiết kế là nghiệm thu runtime/browser.

## 13. Đối chiếu nguồn mới ngày 17/11/2026

Mô tả 200 replay ở mục 4 phản ánh baseline YAML trước audit. Main 07 yêu cầu replay nguyên status/body; DEC-TRF-004/005/012 và YAML dev2/rework đã chọn replay 201/422, nonterminal 409 + Retry-After, TTL tối thiểu 24h từ terminal, correlation body gốc/header hiện tại và customer source-or-destination ownership. Đây chưa phải quyết định đổi contract FE/mock v2 hoặc bằng chứng runtime. Trước migration phải xác nhận snapshot/version và đồng bộ máy đọc/test theo bước 0 tại [[digitalbanking-docs/docs-frontend/management/05-fe-be-contract-handoff.md]]; không tiếp tục dùng mô tả 200 làm căn cứ bất chấp nguồn mới. Các phần unknown/reload, staff scope và integration chờ input BE Q-01..05 và quyết định FE tương ứng ở handoff mục 4.2, sau phản hồi BE.

## 14. FE-03-01-MOCK ngày 21/11/2026

Theo yêu cầu tiếp tục task, preview độc lập `/customer/transfers/new?transferPreview=v2` chỉ làm form và bước kiểm tra. Tài khoản nguồn đọc từ `GET /api/v2/accounts` fixture tổng hợp, chỉ cho chọn account ACTIVE/VND. Destination là accountNumber theo schema 6–20 chữ số; Money phải đúng hai số lẻ và >0 theo FE-03, description tối đa255; không áp min/max cũ. Review hiển thị dữ liệu người dùng nhập và nhãn người nhận **chưa xác minh**. Nút gửi bị khóa; không có POST `/transfers`, key, OTP, 428, result hay recovery mock. GAP-02/08/09 và bản handoff BE v1/v2 còn mở; preview không chứng minh ownership, balance/limit hoặc ledger. [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-MOCK/2026-11-21-fb0db95/run-01.md]].
## Cập nhật tích hợp M5 — 28/11/2026

DEC-INT-024 / management/18 là trạng thái mới hơn những ghi chú trước đó về gửi lệnh còn khóa ở v1. Dashboard API v1 đã nối M5TransferPage: own/intra-bank, recipient resolve, GET accounts/limits, review, POST, 428 OTP, same-key continuation/retry, terminal receipt và GAP-09 guard/GET. Mock v2/legacy không đổi phạm vi.

Retry chỉ thủ công tối đa 3 lần/15 phút monotonic; OTP continuation không tính retry lỗi. Không thêm ngưỡng tiền FE; server quyết định eligibility/limit/fraud. Unknown/reload không tạo key mới, không persist PII/key/body/reference/OTP. `202` chỉ phòng vệ, runtime chưa phát. Tiêu chí đóng FE-03-01/02/M5 vẫn cần browser critical flow, invariant và review; không suy API hoặc component pass thành nghiệm thu. Kết quả/lệnh thực tế tại evidence FE-REL-V1-M5/2026-11-28-b368888/run-04.md.

## Advisory trước xác nhận chuyển tiền — scenarios-v4, 09/12/2026

Một request POST /transfer-risk-assessment, includeClassifier=true, X-Advisory-Capability=scenarios-v4, session/CSRF. Contract v4 trả status/warningLevel/reasons/correlationId/caseCode/questionCode; không trả score/model/provider diagnostics. FE chờ tối đa 5000ms; Confirm chuyển tiền độc lập, không streaming rule trước rồi gọi provider sau.

Backend chọn C1–C5/burst làm context, provider SUCCESS quyết định NONE/YELLOW/RED theo ngưỡng DB; điểm thấp bỏ case/câu hỏi/lý do rule. Khi không có điểm hợp lệ, rule fallback có thể warning vàng. FE không tiết lộ SystemOne/timeout/fallback. Không cảnh báo, thiếu lịch sử và không đánh giá được có copy trung tính riêng; feature off không giả đã kiểm. C2/C5 tối đa một câu hỏi nếu final warning giữ case; các case khác không hỏi.

Đổi nguồn/đích/amount/currency/purpose/session hoặc rời review phải loại kết quả cũ. Đáp án chỉ ở component memory; không gửi backend hoặc lưu bền. Quay lại nháp không đổi không hỏi lại. Purpose tùy chọn default UNKNOWN, hiển thị review/receipt/history; purpose khác UNKNOWN được bind vào hash/OTP/idempotency theo API. Không thêm thang điểm rule/ML.

Nguồn nghiệp vụ: [[digitalbanking-docs/docs-common/design/06. transfer-advisory.md|design/06]], [[digitalbanking-docs/docs-common/design/07. transfer-advisory-scenarios-acceptance.md|acceptance]], OpenAPI 1.9.0. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-6503c165/run-06-commit-readiness.md|Run-06]] ghi checks ngoài E2E; [[digitalbanking-docs/docs-backend/modules/fraud/demo/BE-AI-07-cases-and-demo.md|demo guide]] tách API thật và preview. Browser/money-flow E2E và review tích hợp vẫn mở. Các flow 700ms/2.5s/hai POST/RULE_ONLY/v2/v3 nằm trong [[digitalbanking-docs/docs-backend/modules/fraud/tasks/evidence/BE-AI-verification-index.md|chỉ mục lịch sử]], không phải yêu cầu hiện hành.

29/11/2026 — form v1 hướng dẫn định dạng Money tại ô số tiền và báo lỗi sau khi rời ô. FET-04 bao gồm thao tác nhập `20000`, thấy lỗi và nút xem lại khóa, sau đó sửa thành số tiền hợp lệ với hai chữ số thập phân. Evidence M5 `2026-11-29-b368888/run-06.md`.

### Form nội bộ / tên người nhận tự động — 30/11/2026

Người dùng yêu cầu chỉnh FE để sử dụng thực tế: không chọn ngân hàng ngoài, không hiện hạn mức từng giao dịch/còn lại trong ngày trên form và bỏ chú thích triển khai FE/BE. Form v1 tự gọi resolve khi rời ô accountNumber hợp lệ, không gửi theo từng ký tự; kết quả hiện ở ô tên chỉ đọc. Sửa số nhận xóa kết quả, abort/bỏ response cũ và khóa Tiếp tục. Retry-After vẫn được tôn trọng qua cả thay đổi số nhận. Review/submit vẫn dựa trên recipient được xác minh và Money schema hiện hành; kiểm tra BE, OTP, same-key retry và GAP-09 không đổi. Màn Hạn mức riêng ngoài phạm vi ẩn số liệu tại form.

FET-04 thêm kiểm tra không gọi mạng khi gõ/sai định dạng, tự tra khi blur, không tra lại số giữ nguyên, tên cũ không được phục hồi sau đổi đích; FET-07 giữ guard/retry. Evidence [[digitalbanking-docs/docs-frontend/evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-01.md]]. Đây là thay đổi FE, không là quyết định mới về hợp đồng hoặc phê duyệt BE/Security.

### Bổ sung nhập số nguyên tại form v1 — 30/11/2026

User chốt sửa FE để số tự nhiên vẫn nhập được. Số tiền chuyển phải dương; FE đổi chuỗi nguyên `20000` thành Money `20000.00` trước validation/review/payload. Không nới schema API/BE, không dùng float, không làm tròn và không đặt ngưỡng nghiệp vụ mới. Input hai số lẻ vốn hợp lệ tiếp tục được nhận. Kiểm thử FET-04 kiểm input nguyên → review → payload đúng hai chữ số thập phân, 0/âm/sai/vượt precision khóa tiếp tục, số 17 chữ số hiển thị chính xác. Đây là cập nhật mới hơn hướng dẫn phải tự nhập hai số lẻ ngày 29/11. [Run-02](../evidence/FE-03-01-TRANSFER-UI/2026-11-30-c1092cc/run-02.md).

### PASSCODE step-up v1 — 30/11/2026

Giữ nguyên điều kiện step-up của BE và intent/idempotency key/body của transfer. Khi challenge method PASSCODE, UI nhập passcode riêng dạng password6–8 số, xóa sau submit; không gọi resend OTP trực tiếp. Nút Dùng mã OTP đổi phương thức qua endpoint đã chốt, giữ challenge ID và số lượt còn lại; lỗi mơ hồ không tự gửi lại chuyển tiền. OTP tiếp tục luồng cũ; FIDO chưa mở UI. Đây là xác thực bổ sung có điều kiện, không thêm PIN bắt buộc mọi chuyển khoản. [Evidence](../evidence/FE-01-02-PASSCODE/2026-11-30-c1092cc/run-01.md).

### P1 — Biên nhận chuyển tiền / 03/12/2026

Biên nhận terminal v1 tại `/customer/transfers/new` dùng `TransferReceipt`: mã giao dịch, trạng thái tiếng Việt, số tiền chính xác kèm VND, tài khoản nguồn/nhận từ `accountNumberMasked`, thời điểm tạo từ `createdAt` server (formatter chung Asia/Ho_Chi_Minh). Không lấy thời gian máy hoặc dữ liệu nhập form để dựng biên nhận. Không đưa correlation thô trở lại UI theo yêu cầu điều chỉnh form 30/11.

201/replay và terminal GET có receipt được hiển thị trực tiếp. 422 FAILED chỉ có reference thì đọc `getTransfer` một lần bằng query theo user/reference; không retry tự động, refetch focus/reconnect hoặc POST lại. Request có AbortSignal, cache receipt được thu hồi khi không còn consumer và dùng cơ chế xóa cache theo phiên hiện hữu. Chỉ hiển thị chi tiết nếu reference/status khớp kết quả terminal; đọc lỗi hoặc kết quả mâu thuẫn giữ trạng thái đã xác nhận và báo chưa tải được chi tiết, dẫn người dùng qua link Lịch sử/Đối chiếu hiện hữu. PENDING/unknown/rejected không mở receipt terminal.

FET-04/AC-014/AC-023: kiểm các field server, Money tối đa, masking, success/replay, FAILED đọc GET, 404/429/500, status không khớp và abort khi rời màn. Đây là kiểm thử FE/MSW, chưa thay evidence browser/API thật hoặc nghiệm thu task cha. [Phiếu chạy](../evidence/FE-03-02-RECEIPT/2026-12-03-c1092cc/run-01.md).

## FE-FND-03-UIUX — 04/12/2026

Thông báo readiness cạnh Tiếp tục giải thích accounts/source/destination/recipient/amount/quota/schema; điều kiện ready và validation/payload không đổi. Accounts có pending/empty/refetch rõ ràng. Chuyển review/challenge/unknown/result focus heading của bước; Sửa thông tin trở về amount. Countdown chờ giữ Retry-After thật, chỉ status chờ/sẵn sàng được đọc tự động; giây hiển thị aria-live=off. Không đổi intent/key/body/retry/challenge hoặc outcome. Phạm vi triển khai và kiểm chứng tại [[digitalbanking-docs/docs-frontend/management/23-uiux-improvements.md]]; lệnh/kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UIUX/2026-12-04-c1092cc/run-01.md]]. Cho phép triển khai trong chat 04/12 không thay phê duyệt UI cuối hoặc FE-TEST-03; API thật/merge vẫn theo task nguồn.


## FE-FND-03-UI-REFRESH — 05/12/2026

Bố cục form một card, box Người nhận read-only tự wrap tên; xóa tên cũ khi edit/abort theo epoch như trước. Stepper, review editor hidden/card centered, challenge/result/unknown đồng bộ visual. Không thay Money, ready, idempotency/key/body/TTL/retry; không đưa số liệu hạn mức trở lại form theo quyết định30/11. Receipt chỉ hiện dữ liệu khớp server reference/status. Chi tiết source/phạm vi tại [[digitalbanking-docs/docs-frontend/management/25-banking-ui-refresh.md]]; kết quả thật tại [[digitalbanking-docs/docs-frontend/evidence/FE-FND-03-UI-REFRESH/2026-12-05-c1092cc/run-01.md]].
## Ghép MVP FE–BE ngày 08/12/2026

Ghép form/review/receipt mới với contract v1.5.0, purpose/advisory draft và panel advisory. Runner chuyển tiền theo blur xác minh người nhận, nút Tiếp tục và Thử lại giao dịch. Kiểm HTTP, key/body, ledger và reload giữ theo hành trình audit. [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].


## FE-03-01-TRANSFER-UI — bỏ liên kết cuối form, 10/12/2026

Theo yêu cầu chat10/12, bỏ hai link thường trực “Đối chiếu kết quả / tra soát” và “Lịch sử giao dịch” ở cuối M5TransferPage. Import Link không còn dùng đã bỏ. Menu/route lịch sử, recovery có điều kiện khi cần xác định kết quả, guard/cùng-key retry/check/receipt và API giữ nguyên. Không xóa nghiệp vụ tra cứu theo FR023/UC008. [Phiếu chạy](../evidence/FE-03-01-TRANSFER-UI/2026-12-10-8e7429e/run-01.md). Chờ review UI, không đóng task cha.


## FE-MONEY-INTEGER-UI — 10/12/2026

Theo yêu cầu người dùng trong chat10/12: FE hiển thị tiền nguyên VND khi phần lẻ bằng00 (25.000.000 ₫); nếu API có phần lẻ khác0, giữ chính xác phần lẻ, không làm tròn/cắt. Đây là lựa chọn người dùng trả lời trực tiếp trong cùng chat. Ô nhập tiền nhận chữ số nguyên không âm (transfer/limit vẫn phải >0 và đúng trần/policy), placeholder/inputMode numeric; không chấp nhận dấu thập phân/âm/ký pháp khoa học. Helper wholeVndToMoney chuẩn hóa leading zeros, kiểm Money precision và thêm .00 cho request; schema/API/BE không đổi. Các filter URL/API vẫn canonical Money; hydrate input từ giá trị .00 thành số nguyên. Payload review/retry/idempotency dùng body đã canonical, không Number conversion. Formatter formatMoney/formatMinorUnits dùng BigInt, aggregate có thể vượt giới hạn một field Money. [Phiếu chạy](../evidence/FE-MONEY-INTEGER-UI/2026-12-10-8e7429e/run-01.md). Chưa review UI cuối hoặc nghiệm thu API thật.

## FE-03-02-RECEIPT-UI — 12/12/2026

Theo chat người dùng12/12: màn thành công bỏ dòng Trạng thái, đổi nhãn completedAt thành “Thời gian hoàn thành giao dịch” (thiếu completedAt vẫn ghi Thời điểm tạo), đổi nút về form thành “Thực hiện giao dịch khác” với icon quay lại và box riêng. Review và receipt dùng TransferSummary.module.css: số tiền lớn trên nền nhẹ, nhãn trên/giá trị đậm bên dưới, phân cách từng trường, xuống dòng cho dữ liệu dài và mobile. Receipt chỉ dùng field server/reference/status khớp; số tài khoản vẫn masked, không dựng dữ liệu từ form. Review giữ recipient đã xác minh, nội dung và mục đích; nút xác nhận/sửa, OTP/retry/guard giữ nguyên. Chờ review UI, không thay nghiệm thu task cha/API thật. [Phiếu chạy](../evidence/FE-03-02-RECEIPT-UI/2026-12-12-f9e549f7/run-01.md).

### FE-03-01-OTP-UI — 12/12/2026

Theo chat người dùng, step-up chuyển tiền dùng kiểu OTP login: card/icon, timer và ô số, giữ verify/resend/cancel theo controller chuyển tiền. Dùng chung OtpCodeInput/CSS; login và transfer vẫn giữ endpoint/purpose riêng. Chỉ server428 yêu cầu step-up; không đổi ngưỡng/hard limit, cùng key/body khi verify thành công. Chờ review UI; [design](../design/screens/CUST-TRANSFER.md), [phiếu/checks](../evidence/FE-03-01-OTP-UI/2026-12-12-4ddaf17c/run-01.md).


## Số tài khoản và điều hướng khách hàng · 13/12/2026

Bộ chọn nguồn và tài khoản nhận cùng chủ có nút mắt độc lập. Che toàn bộ chữ số mặc định và khi sang bước xem lại. Giữ giá trị gửi theo accountId. Không đổi thông tin người nhận khác chủ, dữ liệu xem lại và biên lai. [Phiếu kiểm tra](../evidence/FE-02-01-ACCOUNT-VISIBILITY/2026-12-13-31798035/run-01.md).

## FE-03-01-TRANSACTION-PIN — 14/12/2026

Theo DEC-TX-PIN-20261214 và OpenAPI 1.10.0, sau khi người dùng bấm **Xác nhận chuyển tiền**, M5 đọc trạng thái PIN của phiên CUSTOMER. Nếu chưa thiết lập, yêu cầu mật khẩu đăng nhập và PIN mới 6 chữ số rồi mới xác thực PIN cho giao dịch. Khi đã thiết lập, hiển thị tóm tắt giao dịch, số lần thử và thời gian khóa do server trả. Khi xác thực lần đầu hoặc xác thực lại, hiển thị 6 ô như OTP, mỗi ô che một chữ số. Giữ số 0 đầu và chờ người dùng xác nhận trước khi gửi. Khi server tắt tính năng, form xác nhận chuyển tiền theo hành vi cũ.

Xác thực PIN thành công cấp proof 5 phút. Chỉ giữ proof và khóa idempotency trong bộ nhớ của yêu cầu. OTP 428 và retry tiếp tục dùng cùng payload, key và proof còn hạn. Nếu proof hết hạn và còn trong cửa sổ retry, yêu cầu xác thực lại trên cùng intent. BE kiểm proof trước T0. Ngưỡng Step-up vẫn từ 10 triệu đồng/lệnh hoặc tổng dự kiến ngày trên 20 triệu đồng, tùy điều kiện hạn mức hiện hành.

Kịch bản: chuyển nhỏ PIN → kết quả, giao dịch đủ hạn mức PIN → OTP → kết quả, nhập sai đến lúc khóa, thiết lập bằng mật khẩu và đổi PIN tại Bảo mật. Xem [phiếu chạy](../evidence/FE-03-01-TRANSACTION-PIN/2026-12-14-16884b60/run-01.md).

Ngày 14/12/2026, bổ sung hai ca cho FE-03-01-TRANSACTION-PIN. Sau khi hết khóa, phản hồi mới có `remainingAttempts` hợp lệ thay thế bộ đếm cũ. Nếu API trạng thái hoặc xác thực PIN trả 429 có `Retry-After` còn hiệu lực, FE đếm ngược và chặn gửi đến hết hạn, kể cả khi xác thực lại cho cùng giao dịch. Người dùng chủ động thử lại. Xem [phiếu sửa lỗi](../evidence/FE-03-01-TRANSACTION-PIN/2026-12-14-1c4d9530/run-02.md).

### Kiểm tra giao dịch và kết quả sau PIN · 14/12/2026

Bản CD bật đánh giá v4 trên màn xem lại. Cảnh báo C3 phụ thuộc kết luận cuối của API. Khoản 15 triệu trong hạn mức vẫn thực hiện bước xác thực do máy chủ yêu cầu. Với 422 từ chối trước khi tạo lệnh hoặc FAILED có mã giao dịch, FE giải thích riêng INSUFFICIENT_BALANCE và LIMIT_EXCEEDED theo mã API. Giữ nguyên xử lý kết quả chưa xác định. [E2E](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-14-5c4e302d/run-01.md).

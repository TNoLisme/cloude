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

## 1. Mục tiêu và phạm vi

Customer chuyển giữa tài khoản cùng chủ hoặc đến tài khoản khác trong hệ thống. FE thu thập thông tin, review, step-up khi server yêu cầu, gửi đúng intent/key và theo dõi kết quả. Biên nhận thể hiện reference/status/amount/time/correlation, thông báo kết quả theo FR-041/043.

## 2. Nguồn và phụ thuộc

Yêu cầu tại [[digitalbanking-docs/docs-common/03. SRS.md]], API tại [[digitalbanking-docs/docs-common/07. API contracts.md]] và [[digitalbanking-docs/openapi/digital-banking-v1.yaml]].

FR-013–026/034/038/041/043–046, UC-005–008/014–015, AC-006–014/018/022/025–026/033–034. Contract 07 §5/6/8.3 và [[04-transfer-and-ledger]].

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
# Cập nhật tích hợp M5 — 28/11/2026

DEC-INT-024 / management/18 là trạng thái mới hơn những ghi chú trước đó về gửi lệnh còn khóa ở v1. Dashboard API v1 đã nối M5TransferPage: own/intra-bank, recipient resolve, GET accounts/limits, review, POST, 428 OTP, same-key continuation/retry, terminal receipt và GAP-09 guard/GET. Mock v2/legacy không đổi phạm vi.

Retry chỉ thủ công tối đa 3 lần/15 phút monotonic; OTP continuation không tính retry lỗi. Không thêm ngưỡng tiền FE; server quyết định eligibility/limit/fraud. Unknown/reload không tạo key mới, không persist PII/key/body/reference/OTP. `202` chỉ phòng vệ, runtime chưa phát. Tiêu chí đóng FE-03-01/02/M5 vẫn cần browser critical flow, invariant và review; không suy API hoặc component pass thành nghiệm thu. Kết quả/lệnh thực tế tại evidence FE-REL-V1-M5/2026-11-28-b368888/run-04.md.

## Advisory trước xác nhận chuyển tiền · 05/12/2026

**Trạng thái hiện hành theo DEC-AI-03 và OpenAPI 1.4.0.** Form có purposeCategory tùy chọn, mặc định UNKNOWN, hiển thị ở review và lưu cùng giao dịch/receipt/history. Mục đích khác UNKNOWN được bind với key/hash/OTP. FE gọi advisory hai lượt cùng nháp, includeClassifier=false trả rule trước, sau đó true bổ sung SystemOne. Nút xác nhận hoạt động trong cả hai lượt. Quá 2.500 ms dừng chờ, giữ cảnh báo rule của cùng nháp. Đổi mục đích cũng loại phản hồi cũ. Năm reason được allowlist. Hành vi này thay các đoạn mô tả runtime cũ trong mục này. [Phiếu run-08](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md)

Trong review v1, panel gọi `assessTransferRisk` (`POST /api/v1/transfer-risk-assessment`) với nháp hiện tại, session/CSRF. Các tín hiệu hiện hành được backend tính theo rule từ lịch sử đã hoàn tất. Đổi nguồn, đích, số tiền hoặc currency thì yêu cầu đánh giá mới, kết quả cũ bị bỏ. UI phân biệt cảnh báo, thiếu lịch sử và không đánh giá được. Người dùng có thể sửa nháp hoặc xác nhận qua luồng transfer riêng. Endpoint mặc định tắt, chỉ kiểm chứng tại QA cô lập. Chưa có nghiệm thu UI/browser cho advisory và chưa có model trong runtime. [Phiếu kiểm chứng](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-02.md)

Người điều hành duyệt ca giả danh ngân hàng ngày 05/12/2026. Kế hoạch demo đề xuất mở review ngay, gọi advisory trong nền, bỏ phản hồi sau khi xác nhận và đo ảnh hưởng của advisory lên latency transfer. Copy, thời hạn chờ và căn cứ phát hành ML vẫn chờ theo các mốc review. [Kế hoạch BE/FE](../../docs-backend/modules/fraud/BE-AI-01-advisory-implementation-status.md#8-kế-hoạch-be-fe-cho-ca-giả-danh-ngân-hàng)

Lượt triển khai đã thêm cảnh báo xác minh qua kênh chính thức và deadline UI 700 ms cho advisory. Khi người dùng xác nhận, màn review rời phase `idle`, panel bị unmount và FE huỷ request đang chờ; `POST /transfers` dùng controller cũ. Có dev preview riêng cho warning, thiếu lịch sử và API chậm. Bản xem thử chỉ mô phỏng xác nhận tại FE. [Phiếu run-04](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-04.md)

QA Vite API mode `5184` kết nối backend `28180` và PostgreSQL fixture. Test chạy FE `AuthApiApp` với API thật qua login/OTP, xác minh người nhận và hiển thị cảnh báo trong review. Rule BE cung cấp kết quả cho UI. Theo quyết định 05/12/2026, đã gỡ LLM cục bộ, SystemOne được kiểm chứng riêng trước khi nối vào API advisory. [Phiếu run-06](../evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-06.md)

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

Người dùng yêu cầu merge vào nhánh tích hợp trong chat 08/12/2026. Bản ghép dùng FE frontend@01ec3d1b và BE audit-E2E@016a0a74, OpenAPI 1.5.0/Flyway V39. Giao diện customer Banking Essential có mục đích chuyển tiền và panel advisory, giữ mã nháp cùng intent. Staff dùng các thao tác account status, legal hold, role, limit, fraud, audit và maintenance từ bản audit, bổ sung route maker-checker của FE. Shell áp dụng theme mới. API v1 tiếp tục cookie/CSRF và quyền server, preview MSW theo cờ dev/test. Toolchain Node22/pnpm10.34.9; CI thêm nhánh codex/fe-be-v1-integration. Kết quả kiểm chứng và trạng thái merge tại [[digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-M7/2026-12-08-mvp-integration/run-01.md]].

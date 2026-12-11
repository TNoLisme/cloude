# Tín hiệu bổ sung và mức rủi ro cho cảnh báo chuyển tiền

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

> **Bản hiện hành 05/12/2026:** [Common design/06](../../../docs-common/design/06.%20transfer-advisory.md), [triển khai/review BE-AI-03](BE-AI-03-implementation-and-review.md) và [verification BE-AI-03](BE-AI-03-verification-report.md) là nguồn mô tả runtime Rule + SystemOne, purpose/velocity và trace V31. Các mục bên dưới giữ lịch sử nghiên cứu/lần chạy trước. Nhận định “SystemOne chưa nối”, “chỉ fixture”, “ML runtime” hoặc đề xuất ba mức/payload cũ không phải trạng thái hiện hành; không dùng bảng score cũ để tuyên bố hiệu quả. User đã cho dùng dữ liệu user trong chat, review Security/Privacy phát hành vẫn mở.

## Quyết định triển khai hiện hành ngày 05/12/2026

DEC-AI-03 chọn rule và SystemOne. Người điều hành cho dùng dữ liệu user và chọn lưu purposeCategory cùng transfer, hiển thị review/history. Nhánh rule nhận dữ liệu server và trả sớm. SystemOne nhận cùng dữ liệu kèm kết quả rule để đánh giá bổ sung. FE dùng hai lượt API trên cùng nháp, includeClassifier=false rồi true. Backend kết hợp OR. Hai nguồn dùng chung dữ liệu nên kết quả không được diễn giải như hai bằng chứng độc lập.

Đã triển khai rule tổng tiền/tần suất cùng đích 24h và chuỗi toàn customer 10 phút theo bộ khởi điểm được người điều hành duyệt. Chuỗi tính các source account và đích khác nhau, so projected count/amount với nền lịch sử. Median source giới hạn 500 dòng/90 ngày, nền nhịp toàn customer lấy 500 dòng trước 24 giờ gần nhất. Các cửa sổ hiện tại tính chính xác trước thời điểm nháp, sau đó cộng nháp một lần. Thiếu nền nhịp thì bỏ riêng rule so sánh nhịp. Policy version V30 đọc từ DB. API hiện trả bốn status cùng năm reason, ba mức HIGH/MEDIUM/LOW bên dưới vẫn là đề xuất.

Các bảng điểm phía dưới ghi thử nghiệm prompt/payload cũ. Chúng chưa chứng minh tỷ lệ phát hiện hoặc giảm cảnh báo nhầm. Prompt internal-advisory-v2 và payload hai phía cần kiểm chứng mới. Mục đích tự khai không hạ cảnh báo rule. Quyền dùng dữ liệu được ghi theo người điều hành. Các mốc nghiệm thu phát hành theo FE-TEST-03. [Phiếu run-08](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md)

Bổ sung truy vết V31 (`banking.advisory_assessment`, OpenAPI `1.5.0`): mỗi lượt đánh giá (`RULE_ONLY` và `COMBINED`, liên kết qua `draft_id`) được ghi fail-open qua hàng đợi giới hạn (`ArrayBlockingQueue(256)` + `AbortPolicy` + metric `banking.advisory.trace.dropped`/`failed`) cùng snapshot đặc trưng allowlist, `purpose_category` (`SELF_DECLARED`), phiên bản policy/ngưỡng thực tế, trạng thái SystemOne (`DISABLED`, `SKIPPED`, `SUCCESS`, `TIMEOUT`, `HTTP_ERROR`, `INVALID_RESPONSE`), `model`/`prompt_version`, điểm classifier (`NULL` khi không `SUCCESS`), thời gian xử lý từng lớp và liên kết xác định tới `transfer_id` khi xác nhận khớp nháp. API chỉ đọc cho Admin/Staff tại `GET /api/v1/admin/advisory-assessments` và `GET /api/v1/admin/advisory-assessments/{id}` (`FRAUD_READ`/`FRAUD_REVIEW`).

Tài liệu này trả lời ba câu hỏi: thêm thông tin gì, prompt SystemOne viết thế nào, và phần nào nên đưa vào rule base thay vì gửi cho model. Mọi con số đánh dấu "(đo)" là kết quả chạy thật trên endpoint hosted ngày 05/12/2026; phần còn lại là phân tích thiết kế.

## 1. Dữ liệu nào thực sự có trong hệ thống

Kiểm kê theo schema và code hiện tại, không theo mong muốn:

| Thông tin | Có sẵn? | Nguồn |
|---|---|---|
| Số tiền, tiền tệ | Có | `transfer.amount`, `currency` |
| Số lần đã chuyển tới đích, trung vị lịch sử 90 ngày | Có | `JdbcTransactionHistory.advisory()` |
| Số lần chuyển tới đích trong 24 giờ | Đã có aggregate | `banking.transfer` lọc COMPLETED và completed_at |
| Tuổi tài khoản đích | Có projection nội bộ | AccountQuery.findAccountOpenedAt |
| Đích cùng chủ hay khác chủ | Đã dùng trong advisory | AccountSnapshot.customerId so với owner nguồn đã kiểm quyền |
| Trạng thái tài khoản đích | Có | `AccountQuery.AccountSnapshot.status` |
| Tổng tiền đã chuyển tới đích trong 24 giờ | Suy ra được | `banking.transfer` |
| Giờ giao dịch | Có | `transfer.created_at` |
| Mục đích chuyển tiền (danh mục) | Đã có enum tùy chọn | transfer.purpose_category / OpenAPI 1.4.0 |
| Nội dung chuyển tiền tự do | Có nhưng **không được dùng** | `transfer.description` |
| Tên chủ tài khoản đích | Có nhưng mã hoá | `customer.full_name_enc` |
| Số tài khoản đích | Có nhưng mã hoá + blind index | `account.account_no_enc`, `account_no_hash` |

AccountSnapshot có customerId để so sánh cùng chủ. Ngày mở tài khoản được cung cấp qua projection riêng findAccountOpenedAt, không cần lấy số dư của người nhận. Thứ hai, `transfer.description` là văn bản tự do 255 ký tự, có thể chứa tên người, số tài khoản, số CCCD hoặc câu do kẻ gian soạn. Code hiện tại **đã loại nó khỏi payload** gửi SystemOne (payload v2 chỉ nhận aggregate và enum allowlist), và nên giữ nguyên như vậy.

## 2. Thêm dữ liệu vào SystemOne có ích thật không

Đo trực tiếp: cùng bộ fixture, so payload 7 khoá hiện tại với payload 12 khoá làm giàu.

| Ca | 7 khoá (hiện tại) | 12 khoá (làm giàu) | Thay đổi |
|---|---|---|---|
| 100k, người nhận quen, RENT | 0,0073 | 0,0265 | gần như không đổi |
| 8 triệu, đích mới, tài khoản 2 ngày, UNKNOWN | 0,8802 | 0,8214 | giữ nguyên mức cao |
| 5 triệu, đích mới, tài khoản 5 ngày, GIFT | 0,8196 | 0,7268 | giữ nguyên mức cao |
| **350k, đích mới, INVOICE, tài khoản 400 ngày** | **0,6868** | **0,2724** | **giảm mạnh — đây là điểm được** |
| 8 triệu, chuyển sang tài khoản thứ hai của chính mình | 0,0515 | 0,066 | đúng là rủi ro thấp |

Ca thứ tư là lý do đáng làm giàu payload: khi chỉ có 7 khoá, model thấy "đích mới + gấp 3,5 lần" và cho 0,687 — gần mức cao, dù đây là hóa đơn bình thường. Khi biết mục đích là INVOICE, tài khoản đích đã mở 400 ngày và không phải chuyển cho chính mình, model hạ còn 0,272. Điểm model giảm trên fixture này. Với OR hiện hành, rule vẫn giữ cảnh báo. Muốn đo giảm cảnh báo nhầm cần nhãn độc lập và chính sách kết hợp nhất quán.

Mục đích có ảnh hưởng đo được, cùng một giao dịch 350k tới đích mới:

| Mục đích | noul (đo) |
|---|---|
| SALARY | 0,1302 |
| Không nhập mục đích | 0,2368 |
| UNKNOWN (người dùng bỏ qua) | 0,3116 |
| UNKNOWN + tài khoản đích mới 3 ngày | 0,4485 |

Chênh lệch SALARY so với UNKNOWN là 2,4 lần trên cùng số tiền. Đây là tín hiệu thật, không phải nhiễu.

### Giới hạn phải nói rõ

Payload làm giàu **không** giúp bắt được ca mà rule bỏ sót. Đo 5 lần mỗi ca, kết quả dao động 0,000 (model hoàn toàn tất định với cùng đầu vào):

| Ca rule không cảnh báo | noul (đo, 5/5 lần giống nhau) |
|---|---|
| 8 triệu, người nhận quen, tài khoản 30 ngày, UNKNOWN, 23h | 0,294 |
| 6 triệu, người nhận quen, GIFT, 1h sáng | 0,153 |
| 90k × 6 lần trong ngày tới tài khoản mới 1 ngày | **0,164** |
| 100k, người nhận quen, RENT (đối chứng tốt) | 0,029 |
| 8 triệu sang tài khoản thứ hai của chính mình | 0,074 |

Ca "90k × 6 lần tới tài khoản mới" là ví dụ điển hình của gian lận chia nhỏ, và SystemOne chấm 0,164 — thấp hơn cả ngưỡng thấp. Nó không tự phát hiện chuỗi hành vi. Kết luận: **velocity và mục đích phải xử lý ở rule base**, không thể trông vào model.

## 3. Ba mức rủi ro: khả thi nhưng phải làm đúng cách

Tôi đã thử ba cách hỏi model, cùng một giao dịch 8 triệu tới đích mới:

| Cách hỏi | Kết quả |
|---|---|
| Một câu `noul` liên tục + prompt mô tả ba dải | 0,9714 — dùng được |
| Ba câu hỏi riêng `risk_low`/`risk_medium`/`risk_high` trong một request | 0,1937 / 0,2616 / 0,3833 — **không nhất quán**, tổng ≠ 1, không dải nào nổi bật |

Cách thứ hai trông hấp dẫn nhưng hỏng: ba câu trả lời mâu thuẫn nhau và cộng lại chỉ 0,84. Không nên dùng nhiều câu hỏi `noul` song song để suy ra mức.

Cách đúng: giữ **một** điểm `noul`, rồi ánh xạ sang ba mức bằng bảng quyết định của backend, có rule tham gia. Đề xuất ngưỡng dựa trên số đo:

| Mức | Điều kiện |
|---|---|
| `HIGH` | rule báo cả hai lý do (đích mới + ≥ 3× trung vị) **hoặc** `noul ≥ 0,70` |
| `MEDIUM` | `noul` trong `[0,35; 0,70)` **hoặc** rule có một lý do |
| `LOW` | còn lại, **chỉ khi** lịch sử đủ mẫu |
| `UNKNOWN` | thiếu lịch sử, classifier lỗi/quá hạn, hoặc không đủ căn cứ |

Kiểm lại bảng ngưỡng này trên số đo:

| Ca | noul | Mức ra | Đánh giá |
|---|---|---|---|
| 20 triệu, đích mới | 0,7116 | `HIGH` | đúng |
| 8 triệu, đích mới, tài khoản 2 ngày, UNKNOWN | 0,8214 | `HIGH` | đúng |
| 5 triệu, đích mới, GIFT | 0,7268 | `HIGH` | đúng |
| 350k, đích mới, tài khoản 3 ngày, UNKNOWN | 0,4485 | `MEDIUM` | hợp lý |
| 350k, đích mới, INVOICE, tài khoản 400 ngày | 0,2724 | `HIGH` | rule vẫn kích hoạt dù điểm model giảm |
| 150k, đích mới | 0,2324 | `LOW` | hợp lý |
| 8 triệu, tài khoản của chính mình | 0,074 | `LOW` | đúng |

Ngưỡng 0,20 sẽ biến mọi giao dịch tới người nhận mới thành `MEDIUM` (150k đo được 0,2324) — quá nhiều cảnh báo. Ngưỡng 0,35 tách tốt hơn nhiều trên chính bộ số này.

`LOW` chỉ có nghĩa "không thấy tín hiệu theo chính sách đã kiểm chứng", tuyệt đối không phải bảo đảm an toàn. `UNKNOWN` không bao giờ được hiển thị thành `LOW`.

## 4. Prompt đề xuất cho SystemOne

Prompt hiện tại chỉ nói về tỷ lệ và đích mới, nên model lặp lại rule. Prompt mới đưa vào đúng những tín hiệu rule chưa có:

```text
You are scoring one planned internal bank transfer for scam risk.
Weigh all of these together: how large the amount is compared with the
sender's history_median_amount; whether recipient_is_new; whether the
recipient account is newly opened (destination_account_age_days); whether
the recipient belongs to the same customer (destination_is_same_customer); the
stated purpose_category, where UNKNOWN or GIFT means the reason is
unverified; and whether several transfers already went to this recipient
today (transfers_to_recipient_24h).
A small amount under 100000 VND with a familiar recipient is low risk.
A large amount to a brand-new account with an unverified or UNKNOWN
purpose is high risk.
Return a noul value from 0 to 1, where 0 is routine and 1 is very
likely a scam.
```

Payload 12 khoá tương ứng, tất cả đều số hoặc enum, không có PII:

```json
{
  "data_origin": "MINIMIZED_TRANSFER_FEATURES",
  "currency": "VND",
  "amount": 350000,
  "history_count": 5,
  "history_median_amount": 100000,
  "recipient_is_new": true,
  "prior_recipient_transfers": 0,
  "destination_account_age_days": 3,
  "destination_is_same_customer": false,
  "purpose_category": "UNKNOWN",
  "transfers_to_recipient_24h": 0,
  "local_hour": 14
}
```

Năm khoá thêm vào đều suy ra từ dữ liệu ngân hàng, không phải người dùng tự khai. Riêng `purpose_category` là dữ liệu tự khai nên phải xử lý riêng ở mục 5.

Lưu ý khi triển khai: prompt cũ nằm trong `SystemOneAdvisoryClient.QUESTION`. Đổi prompt là thay đổi hành vi có thể đo được, phải chạy lại bộ fixture và ghi lại số, không được sửa âm thầm.

## 5. Mục đích chuyển tiền: nên là enum, không phải văn bản tự do

Ba lý do để dùng enum thay vì cho nhập tự do:

Thứ nhất, văn bản tự do là dữ liệu cá nhân. Nó sẽ chứa tên, số tài khoản, số điện thoại, đôi khi cả số CCCD. Gửi nó sang dịch vụ ngoài cần phê duyệt privacy/security riêng, và rủi ro rò rỉ lớn hơn nhiều so với một enum đóng.

Thứ hai, văn bản tự do có thể bị thao túng. Kẻ giả danh ngân hàng sẽ soạn nội dung như "chuyển tiền cho con đi học" để model thấy vô hại. Enum đóng giới hạn định dạng. Người gửi vẫn có thể chọn sai hoặc được kẻ gian hướng dẫn chọn một danh mục có vẻ hợp lệ.

Thứ ba, enum đo được. Chênh lệch SALARY 0,1302 so với UNKNOWN 0,3116 là tín hiệu dùng được; một câu văn tự do không cho ra tín hiệu so sánh được.

Đề xuất danh mục ban đầu: `FAMILY_SUPPORT`, `RENT`, `INVOICE`, `DEPOSIT`, `SALARY`, `GIFT`, `TRANSFER_OWN`, `OTHER`, `UNKNOWN`. Trường này **tuỳ chọn**; người dùng bỏ qua thì gửi `UNKNOWN`, không được chặn giao dịch và không được ép chọn.

Điểm cần chủ nghiệp vụ quyết: hiện `transfer.description` đã tồn tại và hiển thị trên UI. Nếu thêm enum thì có hai trường cùng tồn tại, và cần quyết định enum có thay thế `description` hay không. Đây là thay đổi contract OpenAPI, phải version hoá.

## 6. Cái gì nên làm bằng rule base

Đây là phần tôi cho là quan trọng nhất, vì số đo cho thấy model không bắt được chuỗi hành vi.

Rule hiện tại xét hai điều kiện đồng thời: đích mới **và** số tiền ≥ 3× trung vị. Nó bỏ sót toàn bộ nhóm sau:

| Rule ứng viên | Bắt được ca gì | Dữ liệu cần | Rủi ro cảnh báo nhầm |
|---|---|---|---|
| Tổng tiền tới một đích mới trong 24h vượt ngưỡng | Chia nhỏ gian lận (90k × 6) | `transfer` theo `destination_id` + `created_at` | Thanh toán theo đợt, chia hóa đơn |
| Số lần tới cùng một đích trong 24h ≥ N | Dồn dập bất thường | như trên | Trả góp, chuyển nhiều lần hợp lệ |
| Số tiền lớn tới đích có tài khoản mới mở | Đích vừa tạo để nhận tiền | `account.created_at` | Tài khoản mới hoàn toàn hợp lệ |
| Đích khác chủ + không có mục đích + số tiền lớn | Kịch bản giả danh ngân hàng | `customer_id` + `purpose_category` | Người dùng bỏ qua mục đích vì vội |
| Giao dịch ngoài khung giờ quen thuộc của chính người dùng | Bị thúc ép làm ngay | `transfer.created_at` theo giờ | Đổi múi giờ, làm đêm |
| Chuyển tới chính tài khoản khác của mình | **Miễn trừ**, không cảnh báo | `customer_id` trùng | — |

Hai rule đầu là rule nên làm trước, vì chúng bắt đúng nhóm mà model chấm thấp (0,164) và cũng là nhóm gian lận phổ biến. Quyết định hiện hành chỉ bỏ tín hiệu NEW_RECIPIENT khi backend xác minh cùng chủ. Các rule tổng tiền và nhịp chuyển vẫn áp dụng theo policy.

Rule về giờ giao dịch cần cẩn thận: nó cần lịch sử đủ dài để biết "giờ quen thuộc" của từng người, nếu không sẽ cảnh báo mọi người dùng mới.

## 7. Kiến trúc đề xuất

```mermaid
flowchart TD
  A["Nháp chuyển tiền"] --> B["Backend: kiểm quyền và đọc tài khoản đích"]
  B --> C["Sinh đặc trưng phía server: tuổi tài khoản, cùng chủ, velocity 24h"]
  C --> D["Rule base: quyết định và giải thích"]
  C --> E["SystemOne: noul 0-1"]
  D --> F["Ánh xạ mức HIGH / MEDIUM / LOW / UNKNOWN"]
  E --> F
  F --> G["Panel cảnh báo (advisory, không chặn)"]
  G --> H["POST /transfers (hoàn toàn độc lập)"]
  style H fill:#e8f4ea
  style G fill:#fff4e0
```

Vai trò từng lớp: rule base quyết định và giải thích được, chạy trong vài mili giây, không phụ thuộc mạng. SystemOne bổ sung góc nhìn trên dữ liệu định lượng, chỉ dùng để **nâng** mức, không bao giờ để hạ mức mà rule đã đặt. `POST /transfers` vẫn không đọc kết quả này.

## 8. Lộ trình

1. Mở rộng `AccountQuery.AccountSnapshot` thêm `createdAt` và cờ cùng chủ, hoặc thêm một projection riêng cho advisory. Đây là thay đổi contract nội bộ, cần review của chủ module Account.
2. Thêm query đếm giao dịch và tổng tiền tới một đích trong 24h vào `TransactionHistory`. Có sẵn index `ix_transfer_destination_time` nên chi phí thấp.
3. Thêm rule velocity và rule miễn trừ cùng chủ. Đây là phần mang lại nhiều giá trị nhất và không phụ thuộc dịch vụ ngoài.
4. Thêm enum `purpose_category` vào OpenAPI, DB và UI dưới dạng tuỳ chọn. Cần phê duyệt privacy trước khi gửi sang dịch vụ ngoài.
5. Đổi prompt SystemOne sang bản ở mục 4, mở payload lên 12 khoá, chạy lại bộ fixture và ghi số.
6. Thêm mức rủi ro vào response và panel. Cần version hoá OpenAPI vì enum `status` hiện tại chỉ có bốn giá trị.
7. Chỉ sau đó mới bàn tới hiệu chuẩn ngưỡng trên dữ liệu gắn nhãn.

## 9. Giới hạn của tài liệu này

Toàn bộ số đo là trên fixture tổng hợp cố định, mỗi ca một lượt (trừ bảng độ ổn định 5 lượt). Không có tỷ lệ phát hiện, không có tỷ lệ cảnh báo nhầm, không có khoảng tin cậy. Model tất định với cùng đầu vào nên lặp lại không tạo thêm thông tin về độ chính xác — chỉ chứng minh không có nhiễu.

Không được dùng các số này để tuyên bố hiệu quả phát hiện gian lận. Muốn có con số đó cần dữ liệu có nhãn xác nhận độc lập, chia theo thời gian, và một chủ nghiệp vụ định nghĩa thế nào là một ca dương.

Chưa có phê duyệt privacy/security cho dữ liệu khách hàng thật. Mọi thứ ở đây vẫn là advisory, mặc định tắt.

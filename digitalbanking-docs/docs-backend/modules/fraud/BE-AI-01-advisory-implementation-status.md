# BE-AI-01 — Trạng thái triển khai Advisory trước chuyển tiền (04/12/2026)

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

> **Cập nhật sau thử nghiệm:** Thư mục `digitalbanking-backend/ml/` gồm script và test ML offline đã được xóa theo yêu cầu người dùng. Các lệnh và đường dẫn ML bên dưới chỉ là lịch sử, không còn chạy được từ source hiện tại. SystemOne vẫn được giữ trong runtime.

> **Bản hiện hành 05/12/2026:** [Common design/06](../../../docs-common/design/06.%20transfer-advisory.md), [triển khai/review BE-AI-03](BE-AI-03-implementation-and-review.md) và [verification BE-AI-03](BE-AI-03-verification-report.md) là nguồn mô tả runtime Rule + SystemOne, purpose/velocity và trace V31. Các mục bên dưới giữ lịch sử nghiên cứu/lần chạy trước. Nhận định “SystemOne chưa nối”, “chỉ fixture”, “ML runtime” hoặc đề xuất ba mức/payload cũ không phải trạng thái hiện hành; không dùng bảng score cũ để tuyên bố hiệu quả. User đã cho dùng dữ liệu user trong chat, review Security/Privacy phát hành vẫn mở.

> **Mã tài liệu:** `BE-MOD-FRAUD-02-IMPL`
> **Trạng thái:** Một phần đã cài đặt, mặc định tắt (`app.transfer.advisory.enabled=false`)
> **Phạm vi:** Ngoài `T1`/`T2`. Không thay đổi luồng thanh toán.

## Đính chính kiểm chứng 04/12/2026

- Request advisory đã đăng nhập dùng bucket `advisory-customer` và không lấy token quota đọc chung; request chưa đăng nhập vẫn chịu quota IP chung. Các bucket vẫn chia sẻ dung lượng lưu trạng thái; giới hạn cấu hình có thể thay đổi tương quan giữa các quota.
- `NEW_RECIPIENT` chỉ có nghĩa không tìm thấy người nhận trong tối đa 500 giao dịch hoàn tất gần nhất của 90 ngày. `LIMIT` giới hạn cỡ mẫu, không đảm bảo số dòng được quét; xem kết quả PostgreSQL ngày 05/12 bên dưới.
- Đổi draft sử dụng cờ `current` và `AbortController`, không phải epoch. Mọi lỗi HTTP, kể cả 404, hiển thị trạng thái không thể đánh giá; 404 không chứng minh endpoint bị tắt.
- Không có bằng chứng tích hợp PostgreSQL đầy đủ chứng minh không có mọi side effect; kiểm tra ownership có thể tạo audit từ chối truy cập. Thiết kế không tạo money event.
- Client SystemOne chỉ nhận scenario synthetic; contract có hàm thuần tạo payload đặc trưng tùy ý nhưng client không nhận payload đó. Không được gửi dữ liệu thật khi chưa được duyệt. Đã kiểm thử client với body nhỏ giọt và body vượt giới hạn trên máy local.
- Các nhận định về license và mức phù hợp của IEEE-CIS/PaySim ở mục 4 bên dưới chưa đối soát trực tiếp nguồn gốc, cần xem là chưa xác minh.

## 1. Mục tiêu và ranh giới

Mục tiêu sản phẩm là cảnh báo người gửi **trước khi** họ xác nhận chuyển tiền, tập trung vào tình huống người gửi có thể đang bị lừa và tự chuyển tiền. Ba lớp được tách tuyệt đối:

| Lớp | Chủ thể quyết định | Trạng thái hiện tại |
|---|---|---|
| Cảnh báo advisory cho người dùng | Dịch vụ advisory + UI review | Đã cài đặt, mặc định tắt |
| Chặn giao dịch theo policy | Backend, policy đã duyệt | **Chưa có** policy chặn mới; không thay đổi |
| Quyết định thanh toán | `POST /transfers` (`T1`/`T2`) | Không đổi, không đọc kết quả advisory |

Giao dịch bất thường không phải bằng chứng gian lận. Phản hồi advisory chỉ trả `status` + mã lý do allowlist, **không** trả score, không trả xác suất, không kết luận "người nhận là kẻ lừa đảo".

## 2. Những gì đã cài đặt và đã kiểm chứng

- `POST /api/v1/transfer-risk-assessment` (`assessTransferRisk`) — controller viết tay, parser JSON strict: chỉ nhận `sourceAccountId`, `destination`, `amount`, `currency`; trường lạ (kể cả `customerId`, `score`, `features`) bị từ chối `VALIDATION_ERROR`; body vượt hạn mức → `REQUEST_TOO_LARGE`; JSON hỏng → `MALFORMED_REQUEST`.
- Kiểm quyền: `ROLE_CUSTOMER` **và** `TRANSFER_CREATE` trong `SecurityFilterChainConfig`; thiếu → 401/403 trước khi chạm Account/History.
- `TransferRiskAssessment`: `assertOwnership` trước, resolve đích qua `AccountQuery` (không đọc bảng module khác), từ chối đích không `ACTIVE` (`ACCOUNT_INACTIVE`) và tự chuyển cho chính mình.
- `TransactionHistory.advisory(...)`: aggregate trên `banking.transfer` (cùng module owner), lọc `customer_id` + `source_account_id` + `status='COMPLETED'` + cửa sổ 90 ngày, giới hạn mẫu 500 dòng gần nhất, tính `count`, `count FILTER (destination=...)`, `percentile_cont(0.5)`.
- `PreTransferRuleScorer`: `NEW_RECIPIENT` khi không tìm thấy đích trong mẫu tối đa 500 giao dịch hoàn tất gần nhất trong 90 ngày; `AMOUNT_ABOVE_BASELINE` khi `amount ≥ 3 × median`. Thiếu lịch sử (`historyCount < 5` hoặc không có median) → `INSUFFICIENT_HISTORY`, **không** phải an toàn.
- `PreTransferAdvisoryService`: quyết định là **OR đơn điệu** của hai tín hiệu độc lập — rule cảnh báo **hoặc** điểm SystemOne `noul` ≥ ngưỡng `0.6`. Không có điểm tổng hợp, không trọng số, không xác suất gian lận. `INSUFFICIENT_HISTORY` được kiểm tra trước nên không bị điểm ngoài ghi đè. Classifier vắng/lỗi/ngoài `[0,1]` là "không có tín hiệu" (`OptionalDouble.empty()`), **không** phải điểm 0; vì vậy rule-only trả `NO_WARNING`/`WARNING` thay vì `UNAVAILABLE`.
- Rate limit: request đã đăng nhập tới endpoint này dùng bucket `advisory-customer` thay vì lấy token từ quota đọc chung. Các bucket vẫn dùng chung dung lượng lưu trạng thái của bộ limiter; chưa chứng minh cô lập hoàn toàn với các request khác. Mức mặc định dùng chung hằng số `transferPerCustomerPerMinute`, nhưng cấu hình có thể thay đổi tương quan giữa các quota.
- Frontend `PreTransferAdvisoryPanel` nằm trong panel review, phía trên nút "Xác nhận chuyển tiền": phân biệt loading / cảnh báo / thiếu lịch sử / không đánh giá được; huỷ hoặc bỏ kết quả cũ khi draft đổi (`current` + `AbortController`); không gửi `description`; không chặn nút xác nhận.

Thiết kế không tạo intent, idempotency record, OTP challenge, transfer row, ledger entry hay audit money event. Chưa kiểm chứng toàn bộ side effect trên PostgreSQL; Account có thể audit từ chối truy cập.

## 3. Những gì **chưa** tích hợp (báo cáo trung thực)

| Hạng mục | Trạng thái thật |
|---|---|
| ML runtime | **Đã gỡ theo quyết định 05/12/2026.** `ml/anomaly_model.py` chỉ còn là script offline, không có đường vào runtime |
| Isolation Forest | Chỉ cho anomaly score. `score_transfer` trả `1/(1+exp(-raw))` — điểm đã bóp, **không** phải xác suất đã hiệu chuẩn |
| SystemOne | **Đã nối runtime** qua `SystemOneAdvisoryClient` (native `POST <base-url>/systemone`, gửi cả `Authorization: Bearer` và `x-api-key`). Mặc định `false`; bật mà thiếu cấu hình thì **dừng khởi động**. Chưa có key thật trên máy nên chưa có điểm từ dịch vụ thật |
| Trọng số 0.40/0.35/0.25 | **Đã xóa** cùng `AdvisoryScoreCombiner`; chưa từng được hiệu chuẩn nên không còn dùng ở đâu |
| Dataset có nhãn | **Không có** dataset đại diện được duyệt |
| Ngưỡng cảnh báo | Giá trị advisory khởi điểm, không phải policy nghiệp vụ đã duyệt |

## 4. Kết quả khảo sát dữ liệu và model

- Ngày 05/12/2026 đã đối chiếu SynSEPA, FCA/CoLC APP synthetic, IEEE-CIS, PaySim và IBM AMLworld. SynSEPA có nhãn mô phỏng giả danh ngân hàng và license CC BY 4.0. Tất cả ca dương của loại này nằm trong tháng 12/2024, khiến train/validation thiếu lớp theo phép chia nghiên cứu. [Chi tiết kiểm tra nguồn, weights và kết quả CLI](BE-AI-01-app-scam-offline-evaluation.md).
- Chưa xác minh được weights tương thích loại APP và schema của Digital Banking. Điểm Isolation Forest vẫn chỉ là chỉ số bất thường ngoại tuyến. Không có chỉ số đánh giá đủ để mở model runtime.

## 5. Blockers

1. Không có dataset gán nhãn đại diện và được phép dùng → chưa thể hiệu chuẩn ngưỡng hay trọng số.
2. Chưa có phê duyệt privacy/security để gửi bất kỳ dữ liệu thật nào ra dịch vụ ngoài → SystemOne giữ default-off.
3. Aggregate SQL đã được kiểm thử trên PostgreSQL cô lập; chưa kiểm chứng endpoint-to-database và side effect toàn luồng.
4. Cần quyết định nghiệp vụ về việc có bật cờ advisory ở môi trường demo hay không.
5. Cần đánh giá index và phương án triển khai trước khi bật trên dữ liệu lớn; chưa có migration index mới.

## 6. Lệnh kiểm chứng đã chạy (04/12/2026)

```powershell
cd digitalbanking-backend
.\gradlew.bat test --tests com.simulatedbank.banking.common.config.AdvisoryRateLimitTest `
  --tests com.simulatedbank.banking.common.config.HttpSecurityTest `
  --tests com.simulatedbank.banking.common.config.PublicOtpRateLimitTest `
  --tests com.simulatedbank.transfercandidate.web.TransferRiskAssessmentHttpTest `
  --tests com.simulatedbank.transfercandidate.web.TransferAdvisoryConfigurationTest `
  --tests com.simulatedbank.banking.bootstrap.TransferAdvisoryCompositionTest `
  --tests com.simulatedbank.banking.fraud.domain.SystemOneSyntheticClientTest `
  --tests com.simulatedbank.banking.fraud.domain.SystemOneSyntheticContractTest
python -m unittest discover -s ml -p test_anomaly_model.py

cd ..\digitalbanking-frontend
$env:NODE_OPTIONS='--no-experimental-require-module'
pnpm exec vitest run src/features/transfers/v1 src/features/accounts/v1/V1CustomerDashboard.test.tsx
pnpm typecheck
pnpm lint
pnpm api:check
pnpm exec prettier --check src
```

Kết quả ngày 04/12/2026: nhóm backend advisory và các test bảo mật/rate limit liên quan `BUILD SUCCESSFUL`; frontend 34 test pass trên Node 24 với cờ tương thích; `typecheck`, `lint`, `api:check`, `prettier` đều pass; 3 test Python pass. Chưa chạy lại toàn bộ suite frontend trên Node 22.

## 7. Kiểm chứng PostgreSQL 05/12/2026

Chạy `./gradlew.bat test --tests com.simulatedbank.banking.transfer.adapter.out.persistence.JdbcTransactionHistoryPostgreSqlIntegrationTest --no-daemon` trong `digitalbanking-backend`: **4/4 test pass**, PostgreSQL 16 Testcontainers riêng, dữ liệu tổng hợp, không sử dụng database đang chạy. Test thực thi adapter SQL và xác minh lọc customer, source, trạng thái và cửa sổ `[from, to)`, lịch sử rỗng, median và giới hạn 500 mẫu.

Một phép đo thăm dò `EXPLAIN (ANALYZE, BUFFERS)` trên truy vấn tương đương với 20.000 dòng tổng hợp cho thấy `Seq Scan`, top-N sort, 407 shared buffer hits và thời gian thực thi 13,565 ms trong một lần chạy. Đây không phải benchmark production hoặc p95; `LIMIT 500` không giới hạn số dòng phải đọc. Chưa thử index ứng viên hoặc thêm migration: cần so sánh trên dữ liệu đại diện và đánh giá khóa/chi phí ghi trước triển khai. Test này không chứng minh toàn bộ endpoint, bảo mật, hay không có side effect trên PostgreSQL.

## 8. Kế hoạch BE FE cho ca giả danh ngân hàng

Ngày 05/12/2026, người điều hành duyệt chọn ca CUSTOMER bị giả danh ngân hàng dụ tự chuyển tiền và yêu cầu có cảnh báo trên màn review, chạy nền và hạn chế độ trễ. Tài liệu này đề xuất các bước thực hiện và tiêu chí kiểm chứng. [Quyết định](../../../../DECISIONS.md#phê-duyệt-ca-thực-hiện-demo-ngày-05122026) · [Nhãn, feature và đánh giá dữ liệu](BE-AI-01-app-scam-offline-evaluation.md)

### Trải nghiệm người dùng và thứ tự request

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant FE as Màn xem lại
    participant Risk as API advisory
    participant Pay as API chuyển tiền
    User->>FE: Xem lại giao dịch
    FE-->>User: Hiện tóm tắt và nút xác nhận ngay
    FE->>Risk: Đánh giá nháp hiện tại trong nền
    alt Có cảnh báo trước khi bấm xác nhận
        Risk-->>FE: WARNING + mã lý do
        FE-->>User: Nhắc kiểm tra và xác minh qua kênh chính thức
    else Quá hạn hoặc thiếu lịch sử
        FE-->>User: Thông báo ngắn theo trạng thái nếu còn đang xem lại
    end
    User->>FE: Xác nhận khi đã sẵn sàng
    FE->>Pay: Gửi ngay theo luồng hiện hành
    Note over FE,Risk: Bỏ kết quả đến sau khi xác nhận hoặc đổi nháp
```

- Hiện cảnh báo nội tuyến trên phần tóm tắt, trước nút **Xác nhận chuyển tiền**. Copy đề xuất “Hãy kiểm tra trước khi chuyển. Số tiền này cao hơn lịch sử gần đây và người nhận chưa xuất hiện trong mẫu giao dịch gần đây. Nếu có người tự xưng là ngân hàng yêu cầu bạn chuyển tiền, hãy xác minh qua kênh chính thức.” Chỉ hiển thị các lý do được response hỗ trợ. Cảnh báo không suy ra danh tính hay động cơ của người nhận.
- Tái sử dụng `M5TransferPage`, `PreTransferAdvisoryPanel`, `ApiClient` và `assessTransferRisk`. Render review ngay, gọi một request nền cho snapshot đã hợp lệ. Huỷ request và bỏ kết quả theo nháp/phiên khi nguồn, đích, amount hoặc currency đổi, khi quay lại, hoặc ngay lúc xác nhận. Sau xác nhận, advisory không được chen vào luồng OTP hoặc biên nhận. Giữ focus và layout của nút, thông báo trạng thái bằng live region phù hợp.
- Nút xác nhận dùng logic eligibility hiện có và luôn độc lập với kết quả đang chờ. Phải chấp nhận một phần người dùng xác nhận trước khi phân tích xong. Đo tỷ lệ cảnh báo kịp hiện và tỷ lệ xác nhận khi advisory còn chờ. Chỉ cân nhắc chạy sớm sau khi nháp hợp lệ và đích đã được xác minh nếu số đo cho thấy cần thiết, với debounce, giới hạn request và hủy khi nháp đổi. Không thêm bước chờ xác nhận hoặc job/polling ở lát đầu.
- `WARNING` hiển thị lời nhắc. `INSUFFICIENT_HISTORY` nói chưa đủ dữ liệu. Quá hạn hoặc lỗi hiển thị trạng thái chưa đánh giá được, không làm lỗi form. `NO_WARNING` nghĩa là rule không cảnh báo và classifier không vượt ngưỡng (hoặc không có tín hiệu) — **không** phải cam kết giao dịch an toàn. Rule-only không còn trả `UNAVAILABLE` chỉ vì classifier vắng mặt; `UNAVAILABLE` nay chỉ dành cho hết ngân sách hoặc lỗi hạ tầng thực sự.

### Ngân sách độ trễ đề xuất

| Điểm đo | Mục tiêu ban đầu cần BE/FE/QA cân chỉnh |
|---|---|
| Endpoint advisory | p95 ≤ 300 ms từ nhận request đến response; deadline BE 500 ms, bao gồm chờ tài nguyên và đọc feature |
| Trình duyệt | Ngừng đợi sau 700 ms kể từ lúc gửi advisory. Đo thêm từ mở review đến cảnh báo hiện, tỷ lệ hết hạn và tỷ lệ có cảnh báo trước khi bấm xác nhận. Confirm không await advisory |
| Tác động đến chuyển tiền | Giữ NFR-001/004 của SRS (p95 ≤ 2 s, p99 ≤ 5 s, 20 RPS trong 10 phút, lỗi <1%). Đề xuất kiểm độ tăng p95 `POST /transfers` ≤ 50 ms giữa các lượt tắt và bật advisory cùng tải/nền dữ liệu. Chạy nhiều lượt và ghi cả lỗi, p99, thời gian chờ pool, tỷ lệ timeout |

> [!NOTE]
> Ngân sách 500 ms và mốc chờ 700 ms ở bảng trên là **kế hoạch ban đầu**, nay đã bị thay bởi §12: ngân sách cấu hình `app.transfer.advisory.budget-millis` (mặc định 2.000 ms) và FE chờ 2.500 ms, vì lần gọi SystemOne thật cần 440–2.173 ms. Mốc p95 ≤ 300 ms cũng chưa đạt khi bật classifier ngoài.

Các số 300/500/700 ms và chênh 50 ms là mục tiêu thử để review, chưa phải số đo. Deadline FE chặn việc chờ ở browser; BE vẫn phải đặt giới hạn truy vấn và xử lý quá tải để bảo vệ tài nguyên dùng chung. [SRS §4.1](../../../docs-common/03.%20SRS.md) · [PostgreSQL 16 về giới hạn statement](https://www.postgresql.org/docs/16/runtime-config-client.html#GUC-STATEMENT-TIMEOUT)

### Thứ tự triển khai và đầu ra

| Bước | Chủ trì | Việc thực hiện và mốc đạt |
|---|---|---|
| 1. Review UI bằng mock | FE + người phụ trách FE | Dùng MSW dev/test theo response `status/reasons` OpenAPI v1.3.0. Review copy, vị trí, nháp đổi, phản hồi đến muộn và confirm khi đang chờ. Viết test trước cho debounce nếu có, deadline riêng, race đổi nháp/phiên và callback xác nhận độc lập. Mock không suy ra xác thực hay việc thực thi giao dịch. |
| 2. Chạy rule demo qua BE thật | BE + FE + QA | Tái sử dụng `TransferRiskAssessmentController`, `TransferRiskAssessment`, `AccountQuery` và `TransactionHistory.advisory`. Kiểm ownership rồi mới đọc history. Giữ `CUSTOMER` + `TRANSFER_CREATE`, session/CSRF/quota và schema strict. Tạo QA seed tổng hợp riêng; dựng cảnh báo thật từ dữ liệu seed qua BE/JDBC. Bật cờ advisory tại QA theo mốc demo, ngoài QA giữ mặc định tắt. |
| 3. Bảo vệ độ trễ | BE + QA | Viết test timeout và quá tải cạnh tranh với `POST /transfers`. Giới hạn concurrency advisory, từ chối sớm khi hết chỗ, dùng deadline theo thời gian còn lại cho đọc DB và scorer. Với PostgreSQL đo `EXPLAIN (ANALYZE, BUFFERS)` trên dữ liệu mô phỏng có phân bố/khối lượng mục tiêu. Chỉ khi plan đo cho thấy cần, đánh giá index partial cho `COMPLETED` theo `customer_id`, `source_account_id`, `completed_at DESC`, `transfer_id DESC`, chi phí ghi và kế hoạch migration/rollback. Đo cùng lúc transfer và advisory khi bình thường, chậm và tắt. [PostgreSQL 16 về partial index](https://www.postgresql.org/docs/16/indexes-partial.html) |
| 4. Chuẩn bị dữ liệu ML song song từ đầu | BA/Risk + Data Owner + Security/Privacy | Chốt ca dương/âm/chưa rõ, thời điểm nhãn xác nhận, FPR và quyền truy cập. SynSEPA hiện không đủ lớp dương theo split đã chạy. Khảo sát tiếp FCA/CoLC APP Synthetic nếu quyền dùng và schema cho phép, hoặc nguồn synthetic đã duyệt có ca dương phân bố đủ sớm và muộn. Tách thời gian/tài khoản, chống leakage và giữ holdout cố định. |
| 5. Kiểm chứng rồi nối ML | BE/ML + QA | Chạy rule/model/hybrid trên cùng holdout, kiểm PR/AP, confusion matrix, FPR, recall, CI, phân nhóm lịch sử thưa và người nhận lần đầu. Ưu tiên logistic regression chạy trong JVM nếu đạt, dùng preprocessing đã version và hệ số số học đã kiểm hash, không triển khai service Python nếu không cần. Kiểm cùng vector Python–Java, model/version/lỗi input/timeout và rollback qua flag. Điều chỉnh wiring để model nội bộ hoạt động độc lập với SystemOne rỗng; giữ response status/reasons. Chỉ nối runtime sau khi dữ liệu và bằng chứng đạt, demo ML dùng scope synthetic đã duyệt. |
| 6. Nghiệm thu tích hợp | QA + FE + BE | API thật có cookie/CSRF và DB synthetic; browser đăng nhập CUSTOMER → nhập nháp → thấy cảnh báo → sửa đích hoặc amount → thấy kết quả mới → confirm theo luồng hiện tại. Thử lại với timeout, không đủ history, click sớm, đổi phiên, request lặp, mất quyền và OTP. Cần evidence về nút không chờ advisory, warning đến đúng nháp, không phát sinh intent/OTP/ledger khi chỉ assessment, và invariant transfer khi bấm xác nhận. Hoàn thành theo FE-TEST-03 sau các mốc review. |

### Dữ liệu demo và cách đóng task

- Seed một khách hàng QA với năm khoản `COMPLETED` trong 90 ngày, số tiền 80.000/90.000/100.000/110.000/120.000 VND, đưa một đích khác chủ hợp lệ vào mẫu và giữ một đích khác chủ chưa xuất hiện. Nháp 350.000 VND đến đích chưa thấy sẽ đạt hai điều kiện rule (≥ 3× median và đích vắng). Sửa thành 150.000 VND hoặc chọn đích đã có lịch sử để quan sát cảnh báo cũ biến mất. Trong QA, giữ riêng ca lịch sử dưới năm khoản, ca chậm có chủ đích và ca người dùng bấm xác nhận trước khi request advisory trả về. Các số là fixture đề xuất, cơ sở tính toán phải được test trên dữ liệu seed thực tế.
- Bản demo rule dùng cùng UI/API để kiểm trải nghiệm và độ trễ. Mốc demo ML yêu cầu một scorer đã thực sự huấn luyện, có model version, dự đoán trên feature backend và đáp ứng điều kiện bằng chứng. Cờ demo ML chỉ được bật với môi trường/dữ liệu đã duyệt. Trước phát hành cần quyết định mở rộng phạm vi MVP (`CON-010`) và approval riêng. Không dùng demo rule hay fixture để đóng mốc tích hợp ML.

## 9. Triển khai demo ngày 05/12/2026

- FE dừng đợi và huỷ request advisory sau 700 ms. Nếu người dùng xác nhận hoặc đổi nháp trước đó, panel bỏ kết quả cũ. Cảnh báo nhắc xác minh qua kênh chính thức. Có preview dùng MSW và cùng panel với v1, giới hạn ở dev mock.
- BE nhận tối đa hai assessment đang làm mỗi JVM, không xếp hàng trong use case. Phần đánh giá sau khi nhận slot dùng ngân sách 500 ms; kiểm ngân sách sau khi đọc Account, sau truy vấn và sau tính rule. JDBC dùng phần còn lại làm `statement_timeout` trong transaction đọc riêng. Điều này giới hạn statement SQL history và bỏ kết quả quá hạn. Budget use case không cưỡng chế ngắt mọi thao tác đồng bộ, chẳng hạn việc mượn connection hoặc đọc Account đang chờ. FE có deadline độc lập. Các HTTP status cũ, quyền, cấu hình mặc định, luồng tiền và quota theo người dùng giữ theo contract hiện tại.
- Kiểm chứng thật qua HTTP trên app Spring với PostgreSQL Testcontainer, phiên CUSTOMER từ password/OTP, cookie và CSRF. Seed năm khoản tổng hợp median 100.000 VND. Nháp 350.000 VND tới đích mới trả `WARNING`; sửa còn 150.000 VND trả `UNAVAILABLE` — **hành vi của scorer cũ, đã thay đổi**, xem §12. Kiểm snapshot Account/Transfer/Ledger, limit/notification, số intent hoặc OTP/audit không tăng chỉ vì assessment. Test SQL riêng giữ bảng bằng lock để xác nhận PostgreSQL hủy query với SQLSTATE `57014`. Chưa có benchmark 20 RPS/10 phút.
- FCA mô tả nhiều loại APP, có giả danh ngân hàng, trên timeline hai năm. Trang dataset 627 chuyển đến Digital Sandbox, chưa có bản dữ liệu/schema/quyền xuất được xác minh trong lần này. SynSEPA vẫn thiếu lớp dương trước holdout. ML và SystemOne chưa nối vào endpoint. [FCA data card](https://www.fca.org.uk/firms/digital-sandbox/authorised-push-payment-synthetic-data) · [Phiếu run-04](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-04.md)

## 10. Tích hợp QA thật và lần thử LLM cục bộ trước khi đổi hướng

- Môi trường riêng dùng Vite API mode `5184` → Spring `28180` → PostgreSQL `25542`. SMS MFA tổng hợp ở `28181`. Spring tạo phiên, kiểm CSRF và thực thi năm giao dịch tổng hợp qua `POST /transfers` để tạo lịch sử thật trong QA. FE real entry và HTTP smoke qua Vite cho thấy nháp 350.000 VND tới người nhận mới cảnh báo, sửa còn 150.000 VND thì cảnh báo biến mất. [Phiếu run-05](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-05.md)
- Khi `local`, `app.qa.seed=true`, `app.qa.advisory-demo=true` và `app.transfer.advisory.local-llm.enabled=true`, use case advisory gửi một bản quan sát LLM sau khi rule đã tính xong. Runner loopback `127.0.0.1:11434`, no-cloud, không nhận ID, tài khoản, tiền tuyệt đối, nội dung giao dịch hay thông tin phiên. Ứng dụng chấp nhận enum `W/N` trong phản hồi đúng model. Chỉ thu kết quả tổng hợp qua Micrometer. Công việc LLM có một worker, không xếp hàng và timeout 350 ms. Khi worker bận thì bỏ lượt. Cờ LLM mặc định tắt, response và T1/T2 giữ hợp đồng cũ.
- Qwen2.5 1.5B Instruct Q4_K_M đã chạy thật, nhưng trả `N` ở cả 10 probe theo prompt enum triển khai, bao gồm ca đích mới với ratio 3,5× và 5×. Prompt `YES/NO` đối chiếu trả `YES` cho cả nhóm. Đây là kiểm tra khả năng chạy và phản ứng với vài fixture, không phải kết quả đánh giá fraud. Giữ rule làm nguồn cảnh báo cho khách hàng. [Model card](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) · [Bản Ollama](https://ollama.com/library/qwen2.5:1.5b-instruct-q4_K_M)

## 11. Hướng rule và SystemOne theo quyết định 05/12/2026

- Đã gỡ bean, cấu hình và lời gọi Qwen/Ollama khỏi assessment. Rule vẫn là nguồn cảnh báo hiện hành trên QA. Contract advisory và luồng thanh toán giữ phiên bản đang dùng. [Phiếu run-06](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-06.md)
- Kho nghiên cứu có mã logistic regression từ scikit-learn để so sánh với rule. Mô hình tuyến tính dùng đặc trưng dạng bảng, ít chi phí suy luận và có thể kiểm tra hệ số nếu có artifact. SynSEPA là dữ liệu tổng hợp công khai đã dùng để kiểm tra pipeline. Chia theo thời gian có 0 ca dương ở train và validation, nên chương trình dừng trước khi fit. Chưa có hệ số, intercept hay artifact ML được xác minh cho APP giả danh ngân hàng. Các số 0,40/0,35/0,25 trong fixture là trọng số kết hợp thủ công của thiết kế ba nguồn cũ. Chúng không phải trọng số ML và chưa được hiệu chuẩn cho hướng rule và SystemOne. [Đánh giá offline](BE-AI-01-app-scam-offline-evaluation.md)
- Client SystemOne dùng Bearer và kiểm tra `noul` hữu hạn trong [0,1]. Có test opt-in `RUN_SYSTEM_ONE_QA=1` chỉ gửi hai fixture cố định đến `https://system-one.dev/v1/systemone`. Test yêu cầu `SYSTEM_ONE_API_KEY` và `SYSTEM_ONE_MODEL` của môi trường QA, có thể phát sinh hai lượt tính phí. Catalog có các model hỗ trợ `noul`; hiện chưa có key/model được cấu hình, chưa có kết quả chấm điểm từ dịch vụ thật. [API System One](https://docs.system-one.dev/en/docs/api)
- Hướng tích hợp đề xuất dùng rule trong BE và SystemOne qua API, giới hạn trong cùng deadline advisory, giữ cảnh báo rule khi SystemOne lỗi hoặc quá hạn. Phần runtime chờ xác nhận allowlist, model, cách dùng điểm và phê duyệt phạm vi dữ liệu ra ngoài. `CON-010` hiện vẫn giới hạn nghiệp vụ fraud MVP theo rule.

Khi biến môi trường QA `SYSTEM_ONE_API_KEY` và `SYSTEM_ONE_MODEL` đã được cấp, chạy kiểm chứng riêng từ `digitalbanking-backend`.

```powershell
$env:RUN_SYSTEM_ONE_QA = '1'
try {
  .\gradlew.bat test --tests '*SystemOneSyntheticClientTest.hostedSystemOneScoresFixedSyntheticScenarios' --rerun-tasks
} finally {
  Remove-Item Env:RUN_SYSTEM_ONE_QA
}
```


## 12. Nối runtime rule + SystemOne (05/12/2026)

### Quyết định và thay đổi code

- Phạm vi chốt: **rule + SystemOne**, không ML, không LLM cục bộ. Đã xóa `AdvisoryScoreCombiner` cùng test; không còn trọng số `0.40/0.35/0.25` ở bất kỳ đâu.
- Quyết định là **OR đơn điệu**: `WARNING` khi rule cảnh báo **hoặc** `score ≥ ngưỡng đang hiệu lực`. Không có điểm tổng hợp và không có xác suất gian lận để công bố. Ngưỡng không còn hardcode trong `application.yml`; xem mục "Ngưỡng chuyển vào bảng có version" bên dưới.
- `AdvisoryClassifier` là cổng mới: `OptionalDouble score(Features, Duration remaining)`. Hợp đồng là **không ném ngoại lệ** và trả `empty()` khi không lấy được điểm.
- `SystemOneAdvisoryClient` gọi native `POST <base-url>/systemone`, gửi **cả** `Authorization: Bearer` và `x-api-key`, body `{model, state, questions.suspicious_transfer={type:"noul"}}`, đọc `answers.suspicious_transfer.noul` (chấp nhận cả `result.answers`).
- Timeout hiệu dụng = `min(cấu hình, thời gian còn lại của ngân sách)`. Dưới 60 ms còn lại thì không gọi mạng. Model chính nhận phần lớn ngân sách; mỗi fallback chưa thử chỉ giữ lại tối đa 200 ms, và nếu phần chia còn dưới 60 ms thì dừng để khỏi gọi một lần chắc chắn hỏng.
- `TransferRiskAssessment` giữ ngân sách cấu hình được `app.transfer.advisory.budget-millis` (mặc định **2.000 ms**) và chừa lại **100 ms** trước khi trao thời gian cho classifier, để SystemOne chậm không biến cảnh báo rule đã có thành `UNAVAILABLE`. Ngân sách 500 ms cũ trên thực tế luôn cắt lần gọi SystemOne (xem bảng bên dưới).
- `TransferAdvisoryConfiguration` **fail-closed**: `enabled=true` mà thiếu `base-url`/`api-key`/`model` thì ứng dụng dừng khởi động, thay vì âm thầm chạy rule-only khiến người vận hành hiểu sai mức bảo vệ.

### Kiểm chứng đã chạy

| Lớp | Bằng chứng |
|---|---|
| Unit | `PreTransferAdvisoryServiceTest` 9 test: OR với ngưỡng, dưới ngưỡng, `INSUFFICIENT_HISTORY` không bị ghi đè, classifier lỗi/NaN/ngoài khoảng là "không tín hiệu", classifier nhận đúng thời gian còn lại và bị bỏ qua khi hết giờ |
| Unit client | `SystemOneAdvisoryClientTest` 11 test: cả hai header, body chỉ có 7 khoá tối giản và không chứa số tài khoản/tên/key, non-200/JSON hỏng/`noul` ngoài `[0,1]`/body 9 KB/quá hạn đều `empty()`, fallback sang model kế tiếp và dừng ở model đầu tiên trả lời, `toString()` che key |
| Đơn vị assessment | `TransferRiskAssessmentTest` 7 test, có test classifier chỉ nhận ≤ tổng ngân sách để chừa đuôi cho rule |
| Wiring | `TransferAdvisoryConfigurationTest` 5 test, có test **dừng khởi động** khi bật SystemOne mà thiếu cấu hình và test bind `fallback-models` từ property dạng dấu phẩy |
| Tổng backend | 40 test trong 5 lớp advisory (`PreTransferAdvisoryServiceTest` 12, `SystemOneAdvisoryClientTest` 11, `TransferRiskAssessmentTest` 7, `TransferAdvisoryConfigurationTest` 5, `AdvisoryThresholdPostgreSqlIntegrationTest` 5), 0 fail, 0 skip. Riêng test gọi SystemOne hosted vẫn opt-in qua `RUN_SYSTEM_ONE_QA=1` |
| Frontend | 30 test `src/features/transfers/v1` (5 file) pass sau khi đổi timeout panel; `PreTransferAdvisoryPanel` không đổi contract API |
| HTTP thật | JAR mới + PostgreSQL/SMS container riêng, phiên CUSTOMER qua password/OTP/cookie/CSRF; 4 kịch bản qua thẳng BE và qua Vite proxy đều đúng, 33–111 ms. Sau khi sửa ngân sách và nối SystemOne thật: 4 kịch bản, 441–1.238 ms, `WARNING`/`NO_WARNING` khớp rule |

### Kết quả HTTP với SystemOne bật (stub cục bộ)

| Nháp | Rule | SystemOne | Kết quả |
|---|---|---|---|
| 350.000 → người nhận mới 0014 | `WARNING` | 0.9 | `WARNING`, `NEW_RECIPIENT` + `AMOUNT_ABOVE_BASELINE` |
| 150.000 → người nhận mới 0014 | `NO_WARNING` | 0.05 | `NO_WARNING`, `NEW_RECIPIENT` |
| 350.000 → người nhận cũ 0012 | `NO_WARNING` (chỉ `AMOUNT_ABOVE_BASELINE`) | 0.9 | **`WARNING`** — đây là đóng góp của SystemOne |
| 350.000 → người nhận mới 0013 | `WARNING` | 0.9 | `WARNING` |

Stub ghi lại đúng 4 request: `Authorization: Bearer` + `x-api-key` đều đúng, `state` chỉ có `amount`, `currency`, `data_origin`, `history_count`, `history_median_amount`, `prior_recipient_transfers`, `recipient_is_new`.

> [!WARNING]
> Stub **không phải** SystemOne thật và số của nó không mang ý nghĩa nghiệp vụ. Phần dưới ghi lại lần chạy với dịch vụ hosted thật.

### Chạy với SystemOne hosted thật (05/12/2026)

Base URL `https://mux.aiteamxg.io.vn/v1`, key truyền qua biến môi trường, không ghi vào repo. Ba model được so riêng trên cùng bộ fixture tổng hợp cố định (8 triệu / 350.000 / 150.000 / 20.000 VND, người nhận mới và người nhận cũ):

| Model | Ca người nhận mới, số tiền lớn | Ca thông thường | Dao động lặp | Kết luận |
|---|---|---|---|---|
| `cf/@cf/cloudflare/clef-omni` | 0,958 | 0,022 | 0,000 | Model chính; tách được ca xấu với ca thường |
| `cf/@cf/cloudflare/clef-flash` | 0,950 | 0,772 | 0,249 | Fallback 1; bất ổn định trên ca thông thường |
| `cf/@cf/cloudflare/clef` | 0,981 | 0,965 | 0,000 | Fallback 2; cảnh báo cả ca thông thường nên không dùng làm nguồn quyết định |

Prompt ban đầu khiến `clef-omni` chấm 20.000 VND tới người nhận mới (0,886) cao hơn ca 8 triệu (0,600). Nêu rõ tỷ lệ, cờ người nhận mới và ngưỡng số tiền tuyệt đối trong câu hỏi đã đảo lại thứ tự (0,958 so với 0,006). Đây là bằng chứng prompt quyết định hơn model, không phải kết quả đánh giá fraud.

Cấu hình hiện hành: chính `clef-omni`, fallback `clef-flash` rồi `clef`, đặt qua `app.transfer.advisory.system-one.fallback-models`.

### Ngân sách thời gian là yếu tố quyết định (phát hiện khi chạy end-to-end)

Lần chạy thật qua JAR với ngân sách 500 ms cho kết quả **rule đúng nhưng SystemOne luôn hết giờ**: cả bốn nháp trả về trong 426–441 ms, tức classifier bị cắt trước khi kịp trả lời. Đo trực tiếp nhà cung cấp cho thấy độ trễ 489–2173 ms mỗi lần gọi.

| Cấu hình | Ngân sách mỗi lần gọi | Kết quả |
|---|---|---|
| Chia đều 400 ms cho 3 model | ~133 ms | Cả 3 model timeout, không có điểm |
| Nhà cung cấp khi có đủ thời gian | 3.000 ms | 0,687 (350.000 tới người nhận mới), 0,880 (8 triệu), 0,023 (150.000), 0,015 (người nhận cũ) |

Vì vậy đã sửa: model chính nhận phần lớn ngân sách, mỗi fallback chỉ giữ lại 200 ms; tổng ngân sách advisory thành cấu hình `app.transfer.advisory.budget-millis` (mặc định 2.000 ms) và FE chờ 2.500 ms. Nút xác nhận không phụ thuộc lần gọi này nên thời gian chờ chỉ là độ trễ hiển thị, không chặn giao dịch.

Lần chạy cuối với cấu hình chốt trả về bốn ca trong 439–1.208 ms, khớp rule:

| Nháp | Kết quả | Thời gian |
|---|---|---|
| 8 triệu → người nhận mới 0014 | `WARNING`, `NEW_RECIPIENT` + `AMOUNT_ABOVE_BASELINE` | 1.208 ms |
| 350.000 → người nhận mới 0014 | `WARNING`, hai lý do | 439 ms |
| 150.000 → người nhận mới 0014 | `NO_WARNING`, `NEW_RECIPIENT` | 465 ms |
| 350.000 → người nhận cũ 0012 | `NO_WARNING`, `AMOUNT_ABOVE_BASELINE` | 442 ms |

### SystemOne có thực sự góp tín hiệu không

Sau khi sửa ngân sách, chạy lại trên cùng môi trường: cả bốn nháp trả về trong 441–1.238 ms và **SystemOne trả điểm** (trước đó luôn hết giờ). Tuy nhiên kết quả quyết định vẫn trùng rule ở mọi ca.

Để kiểm chứng điểm có thực sự chảy vào quyết định hay không, hạ ngưỡng xuống `0,01` và chạy lại: ca 350.000 VND tới người nhận **đã quen** chuyển từ `NO_WARNING` sang `WARNING`, và 8 triệu tới người nhận cũ cũng `WARNING`. Vậy đường nối là thật, không phải chỉ là code chết.

Nhưng khi để ngưỡng `0,6`, điểm đo được cho thấy SystemOne **gần như không còn tín hiệu độc lập**:

| Nháp | Rule | Điểm `clef-omni` | Ngưỡng 0,6 |
|---|---|---|---|
| 8 triệu → người nhận cũ | chỉ `AMOUNT_ABOVE_BASELINE` | 0,045 | không cảnh báo |
| 5 triệu → người nhận cũ | chỉ `AMOUNT_ABOVE_BASELINE` | 0,019 | không cảnh báo |
| 350.000 → người nhận mới | `WARNING` | 0,503–0,687 | đã cảnh báo bằng rule |
| 150.000 → người nhận mới | `NO_WARNING` | 0,023 | không cảnh báo |

Nguyên nhân là câu hỏi hiện tại mô tả đúng định nghĩa của rule (người nhận mới × tỷ lệ ≥ 3), nên model học lại rule thay vì bổ sung góc nhìn khác. Đây là phát hiện thiết kế, không phải lỗi code: muốn SystemOne đóng góp thật thì prompt phải dùng tín hiệu rule **không** có (mục đích chuyển tiền, thuộc tính tài khoản đích, chuỗi giao dịch trong ngày), hoặc chủ nghiệp vụ phải chấp nhận rằng SystemOne hiện chỉ là lớp lặp lại. Chi tiết hướng xử lý ở [đề xuất tín hiệu và mức cảnh báo](BE-AI-02-risk-signals-and-levels.md).

### Thử payload làm giàu và ba mức (05/12/2026)

Đã thử nghiệm riêng trên cùng endpoint, không sửa code production. Ba kết quả đáng ghi lại:

**a. Thêm dữ liệu giảm cảnh báo nhầm nhưng không tăng phát hiện.** Cùng ca "350.000 VND tới đích mới, mục đích INVOICE, tài khoản đích 400 ngày", payload 7 khoá cho 0,6868 còn payload 12 khoá cho 0,2724. Tức là biết thêm mục đích và tuổi tài khoản thì model bỏ được một cảnh báo nhầm. Nhưng ca rule bỏ sót (90k × 6 lần tới tài khoản mới trong ngày — gian lận chia nhỏ) vẫn chỉ 0,164, thấp hơn đối chứng tốt. SystemOne **không** tự phát hiện chuỗi hành vi; velocity phải làm ở rule.

**b. Mục đích có ảnh hưởng đo được.** Cùng 350k tới đích mới: SALARY 0,1302 · không nhập mục đích 0,2368 · UNKNOWN 0,3116 · UNKNOWN + tài khoản 3 ngày 0,4485. Chênh 2,4 lần trên cùng số tiền.

**c. Ba mức phải ánh xạ ở backend, không hỏi model ba câu.** Hỏi ba câu `risk_low`/`risk_medium`/`risk_high` trong một request cho ra 0,1937/0,2616/0,3833 — mâu thuẫn nhau, tổng chỉ 0,84, không dải nào nổi bật. Cách đúng là giữ **một** điểm `noul` rồi ánh xạ bằng bảng quyết định ở backend.

**d. Model tất định với cùng đầu vào.** Lặp 5 lần mỗi ca, spread = 0,000 ở toàn bộ 6 ca. Điều này có nghĩa lặp lại không tạo thêm thông tin về độ chính xác; nó chỉ chứng minh không có nhiễu. Độ trễ đo được 360–1.004 ms, p50 khoảng 380–420 ms.

Chi tiết bảng số, prompt đề xuất, payload 12 khoá và bảng ánh xạ mức ở [đề xuất tín hiệu và mức cảnh báo](BE-AI-02-risk-signals-and-levels.md).

> [!IMPORTANT]
> Chưa có bằng chứng chất lượng phát hiện gian lận. Toàn bộ số trên là fixture tổng hợp cố định, mỗi tổ hợp một lượt (riêng bảng độ ổn định 5 lượt), không có tỷ lệ phát hiện hay cảnh báo nhầm, không có khoảng tin cậy. Prompt hiện mã hóa cùng ngưỡng với rule nên điểm SystemOne không phải nguồn độc lập. [Đề xuất tín hiệu và mức cảnh báo](BE-AI-02-risk-signals-and-levels.md)

### Ngưỡng chuyển vào bảng có version (05/12/2026)

Ngưỡng phân loại từng nằm trong `application.yml`. `design/03` §5 yêu cầu mọi ngưỡng liên quan fraud phải có version và truy vết được, để người vận hành giải thích được vì sao một cảnh báo đã bật tại một thời điểm trong quá khứ. Một property YAML không trả lời được câu đó, nên đã chuyển sang bảng riêng.

| Hạng mục | Nội dung |
|---|---|
| Bảng | `banking.advisory_config`, khoá chính `(config_code, version)` |
| Cột chính | `score_threshold NUMERIC(4,3)` ràng buộc `[0,1]`, `enabled`, `effective_from`, `effective_to`, `created_by`, `approved_by` |
| Dòng seed | `SYSTEM_ONE_NOUL` v1 = `0.400`, `effective_from` = epoch, `enabled` = true |
| Bất biến DB | Partial unique index `uq_advisory_config_active` trên `(config_code)` với `WHERE enabled AND effective_to IS NULL` — không thể có hai bản mở cùng lúc |
| Quyền | `banking_app` chỉ có `SELECT`; sửa ngưỡng phải qua migration/review, không qua app |
| Contract đọc | `AdvisoryThresholdQuery.activeThreshold(configCode, Instant) → OptionalDouble` |
| Ngữ nghĩa rỗng | `Optional.empty()` = **không có cấu hình** ⇒ tầng phân loại bị vô hiệu, chỉ chạy rule. Không bao giờ coi là ngưỡng `0` |

Vì sao tách khỏi `banking.fraud_rule_config`: `threshold_amount` ở đó là tiền `NUMERIC(19,2)`, còn đây là điểm trong `[0,1]`. Dùng chung cột tiền sẽ mời gọi lỗi đơn vị. Kỷ luật version thì sao chép, ngữ nghĩa cột thì không.

Hai cờ tách biệt có chủ đích: `effective_to` để **thay thế** một version mà vẫn đọc lại được giá trị cũ, `enabled=false` là **công tắc dừng** cho cả mã. Vì vậy khi retire phải đóng interval chứ không lật `enabled`, nếu không giá trị quá khứ biến mất. Điều này được chốt bằng test `aRetiredVersionIsIgnoredAndTheNewVersionWins`.

`PreTransferAdvisoryService` nhận `DoubleSupplier` ngưỡng và đọc lại mỗi lần đánh giá, nên đổi row có hiệu lực mà không cần restart. Sau khi bỏ property fallback ở `TransferAdvisoryConfiguration`, khi DB không có row hiệu lực (hoặc truy vấn lỗi), ngưỡng trả về `NaN`: không gọi classifier, không đóng góp cảnh báo, và cảnh báo từ rule vẫn hoạt động.

### Chạy lại end-to-end với ngưỡng đọc từ DB (05/12/2026)

JAR mới + PostgreSQL `advisory-live-postgres` + SMS stub, phiên CUSTOMER đầy đủ (password/OTP/CSRF), SystemOne hosted thật:

| Ngưỡng trong DB | 8 triệu → đích mới | 350k → đích mới | 150k → đích mới | 350k → đích quen |
|---|---|---|---|---|
| `0.400` (seed) | `WARNING`, 2 lý do, 1.996 ms | `WARNING`, 2 lý do, 489 ms | `NO_WARNING`, `NEW_RECIPIENT`, 476 ms | `NO_WARNING`, `AMOUNT_ABOVE_BASELINE`, 482 ms |
| `enabled=false` | `WARNING`, 490 ms | `WARNING`, 542 ms | `NO_WARNING`, 540 ms | `NO_WARNING`, 486 ms |
| `0.010` | `WARNING`, 469 ms | `WARNING`, 450 ms | **`WARNING`**, 419 ms | **`WARNING`**, 451 ms |

Dòng thứ hai chứng minh nhánh "không có cấu hình" chạy rule-only và **không** biến mọi giao dịch thành cảnh báo. Dòng thứ ba chứng minh ngưỡng trong DB thực sự chảy vào quyết định: hạ ngưỡng làm hai ca vốn `NO_WARNING` bật cảnh báo. Sau khi đo đã khôi phục `0.400` và `enabled=true`.

### Việc còn mở

- Chưa có phê duyệt privacy/security để gửi dữ liệu thật ra dịch vụ ngoài; chỉ được dùng synthetic/minimized.
- Ngưỡng đang chạy là `0.400` trong `banking.advisory_config`, chọn từ đo tách lớp trên fixture tổng hợp (xem chú thích trong V27), **không** phải ngưỡng đã hiệu chuẩn. Với prompt hiện tại, ca 350.000 tới người nhận mới đo được 0,503–0,687 nên vượt ngưỡng; ca thường 0,023–0,272 nên dưới ngưỡng. Đây là vài lượt đo, chưa đủ để coi là policy. Bảng ánh xạ ba mức đề xuất dùng ngưỡng 0,35/0,70, khác ngưỡng đang chạy.
- `POST /transfer-risk-assessment` đã được mô tả tại `07. API contracts` §8.3.3 (`API-TRF-04`) để OpenAPI không đi trước nguồn ngữ nghĩa. Phân loại `Extension` trong BRD/Introduction vẫn **chờ Product Owner ký**, và việc gọi dịch vụ phân loại bên ngoài vẫn chờ Security review.
- `purpose_category` **chưa tồn tại** trong schema, OpenAPI hay UI. Cần quyết định có thêm enum hay không, và có thay thế `transfer.description` hay cùng tồn tại.
- `AccountQuery.AccountSnapshot` chưa mang `createdAt` và không cho so sánh chủ của đích. Muốn có tuổi tài khoản và cờ cùng chủ phải mở rộng contract nội bộ của module Account.
- Chưa có query velocity 24h trong `TransactionHistory`; index `ix_transfer_destination_time` đã có nên chi phí thấp.
- Độ trễ do nhà cung cấp quyết định. Ngân sách 2.000 ms đủ cho phần lớn lần gọi nhưng chưa được đo phân bố dưới tải; cần đo p50/p95 trước khi đặt SLA.
- Chưa có bằng chứng UI bằng browser thật (Chrome DevTools không kết nối được trong môi trường này); bằng chứng FE hiện là component test + HTTP qua Vite proxy.
- `POST /transfers` vẫn hoàn toàn độc lập với advisory; không có policy chặn nào được đặt.

## 13. Triển khai rule và SystemOne theo DEC-AI-03

Nguồn hiện hành có dữ liệu aggregate hai phía, purpose_category lưu cùng transfer, rule chuỗi đổi đích toàn customer 10 phút và policy version trong advisory_rule_config (V30). V28 thêm index phục vụ aggregate, V29 thêm mục đích và ràng buộc bất biến. Rule trả sớm qua includeClassifier=false, lượt true bổ sung SystemOne với rule context. Quyết định cuối là OR. Mục đích tự khai không hạ cảnh báo. Tham số rule 3×/5 mẫu/6 lần/2 lần đọc từ DB. SystemOne threshold vẫn thuộc advisory_config. Trạng thái đủ dữ liệu rule nhưng classifier vắng là NO_WARNING nếu rule không kích hoạt. Các đoạn trạng thái triển khai trước đó là lịch sử. [Quyết định và kiểm chứng run-08](../../../docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-05-b514ffe/run-08.md)

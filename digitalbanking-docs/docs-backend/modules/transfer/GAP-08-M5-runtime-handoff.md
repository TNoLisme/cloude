# GAP-08 / M5 — bàn giao thay đổi BE ngày 28/11/2026

> **Hồ sơ lịch sử — không dùng làm trạng thái main hiện hành.** Giữ quyết định, kế hoạch, blocker và kết quả theo ngày/commit của lần gốc; các phần đã được code mới thay thế không còn là yêu cầu/chờ triển khai hiện tại. Từ12/12/2026 đọc [bản hiện hành](README.md) và [danh mục đối chiếu](../../../reconciliation/document-register.md).

Nền `b368888`, working tree đang chứa M4/GAP-02/09, chưa commit hoặc merge main. Chỉ đạo triển khai từ người phụ trách FE trong chat; tài liệu không đại diện chữ ký trực tiếp của BE.

## Code thay đổi trong lần M5 này

- `banking/fraud/adapter/out/JdbcFraudEvaluation.java`: thêm `ConditionalOnProperty(app.fraud.enabled=true, matchIfMissing=true)` để adapter evaluation tuân cấu hình module như các adapter fraud khác. Khi fraud bật hoặc không khai báo, hành vi giữ nguyên. Khi explicit false và context không có datasource, không còn khởi tạo adapter JDBC khiến bootstrap HTTP contract/health lỗi.
- Hai test `TransferT0T1PostgreSqlIntegrationTest`, `TransferT2PostgreSqlIntegrationTest`: expectation Flyway current từ 25 → 26, tương ứng migration recipient quota của GAP-02; không bỏ assertion tiền/ledger/replay để làm test xanh.
- Thêm script loopback QA `scripts/qa-m5-contract.mjs`. Dùng credential disposable từ `.env` ignored, không in password/cookie/OTP/payload. Không phải production provisioning hoặc thay policy fraud.

Không đổi endpoint, DTO, key/hash/binding, T0/T1/T2, ledger settlement, quyền server, cookie, TTL hoặc kích hoạt POST 202 trong lần này. Các thay đổi BE GAP-02/M4 tồn tại trước lần M5 có handoff riêng.

## Contract handoff cho FE

201 COMPLETED và terminal 422 replay exact HTTP/body; header `Idempotent-Replayed:true`; correlation request hiện tại ở header, body của outcome gốc. 428 TRANSFER_STEP_UP, OTP verify rồi gửi cùng key/body. 409 in-progress có Retry-After; conflict không gửi intent mới. Runtime controller không phát 202; YAML đề xuất không đủ làm runtime promise.

QA HTTP đã đạt 201/replay/conflict/428/wrong-correct OTP/same-key continuation/GET. Terminal 422, T1 không ghi tiền, T2 hai ledger entry/concurrency/commit-ack phải theo PostgreSQL test evidence trong FE run-04; HTTP 201 không tự chứng minh invariant. Regression bootstrap TransferApiContract/HealthEndpoint/TransferControllerHttp đã exit0 sau conditional fix.

Kết quả broad97/101; rerun đúng4ca fail + architecture24/26. Hai assertionV26 và settlement/ledger/replay đã pass; stress20executor funded10/20 lặp lại lỗi advisory lock/statement timeout. Runtime T2 lock timeout2000ms giữ nguyên. Chưa thay test acceptance để bỏ transient503 hoặc tăng timeout production. Đã hỏi user chốt hướng giữ runtime, bổ sung kiểm thử contention→error→khôi phục cùng intent→ledger; phần này chờ quyết định.

Gate còn mở: stress BE, browser critical flow trên FE tích hợp, review và xác nhận mốc merge cụ thể. Không đóng toàn bộ bàn giao BE từ mock.

### 29/11/2026 — khoanh vùng contention

`customerGuardTimeoutBeforeClaimRecoversOriginalIntent` đạt. Khi timeout xảy ra trước claim, intent PENDING/IDLE chưa có hiệu ứng tiền. Cùng key nhận 409 + `Retry-After`, worker hiện hành xử lý intent gốc và POST sau đó replay receipt. Ca timeout trên lock account và ca claim hết hạn bị đưa sang MANUAL cũng đạt.

Hai ca INT06-03 với 20 executor tiếp tục lỗi `55P03` tại guard customer trong T2 sau claim. Giữ nguyên timeout và assertion gốc. BE cần phân tích thời gian giữ khóa và đường thực thi T2. Recovery cho IDLE không thay được tiêu chí 20 lệnh terminal hoặc cung cấp proof để chạy lại claim hết hạn. Kết quả Gradle 25/27 và đối chiếu FE/QA ở M5 `2026-11-29-b368888/run-06.md`.

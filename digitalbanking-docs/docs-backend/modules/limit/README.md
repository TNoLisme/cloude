# Module Limit

Limit quản lý cấu hình hạn mức CUSTOMER và ACCOUNT, bộ đếm ngày nghiệp vụ và reservation cho các lệnh Transfer đang chờ. Múi giờ mặc định là `Asia/Ho_Chi_Minh`. Nếu cả hai scope áp dụng, T2 kiểm hạn mức từng lệnh và hạn mức ngày của cả hai. [Modules contract §10](../../../docs-common/design/05.%20Modules%20contract.md) · [BE-INT-04](../../workofteam/integration%20modules/BE-INT-04.md)

**Chính sách MVP chốt 03/12/2026 — [DEC-AUDIT-002](../../../../DECISIONS.md).** CUSTOMER mặc định **5.000.000,00 VND/lệnh, 20.000.000,00 VND/ngày**. Trần giá trị đề xuất/duyệt là **50.000.000,00 VND/lệnh, 100.000.000,00 VND/ngày**, inclusive, `0 < perTransactionLimit <= dailyLimit`; không tự nâng khách hàng lên trần. ACCOUNT không nới hạn mức CUSTOMER; thực thi cả hai và lấy giá trị chặt hơn. Ngưỡng step-up `>=10M` đơn lệnh hoặc tổng dự kiến ngày `>20M` là độc lập.

Default phải được provision thành CUSTOMER config bền vững trước khi mở chuyển tiền. Backfill customer còn thiếu theo quy trình owner Limit kiểm soát và audit, không ghi đè cấu hình hợp lệ hoặc tạo ID/version giả trong GET. Đã có CustomerActivationPolicy JOIN, CustomerLifecycleService và DefaultLimitBackfill preview/apply; contract tại [Modules contract §10](../../../docs-common/design/05.%20Modules%20contract.md). Khi row còn thiếu, GET rỗng/null phản ánh dữ liệu hiện tại, Transfer vẫn fail closed; không coi customer có hạn mức vô hạn.

Cấu hình chuẩn `app.limit.policy.max-per-transaction=50000000.00` và `app.limit.policy.max-daily=100000000.00` phải được kiểm khi proposal và kiểm lại lúc APPROVE. Vượt trần trả 422 `LIMIT_OUT_OF_POLICY`; thiếu hoặc sai trần phải chặn hai thao tác này bằng 503 `SERVICE_UNAVAILABLE`, không chặn REJECT chỉ vì thiếu policy. `LimitConfigMutationService` và `LimitChangeService` dùng chung `LimitPolicy`. BE nạp hai trần lúc khởi động; thay đổi trần cần khởi động BE với cấu hình mới. Provisioning/backfill CUSTOMER thuộc VP-11. 5M/20M hiện là default CUSTOMER policy V28; evidence cũ cùng giá trị không tự chứng minh lifecycle provisioning, và giá trị đó không phải trần đề xuất50M/100M.

| Bảng | Quyền sở hữu và dữ liệu |
|---|---|
| `limit_config` (V9, V19) | Limit ghi version, khoảng hiệu lực, trạng thái và liên kết đến phê duyệt Admin. |
| `limit_usage` (V12) | Limit ghi amount/count theo CUSTOMER hoặc ACCOUNT và ngày nghiệp vụ. |
| `limit_transfer_reservation` (V20) | Mỗi Transfer có một reservation với liên kết customer, source account, amount, currency, ngày T1 và policy version. Đi từ PENDING sang SETTLED hoặc RELEASED. |
| `limit_transfer_usage_effect` (V20) | Effect append-only từng scope, ghi cùng counter và settlement. Lưu config ID/version/giá trị, usage ID, amount/count delta. |

`limit.api.TransferLimits` cung cấp LI-01 snapshot, LI-04 guard và step-up, LI-05 reserve, LI-02 check, LI-07 settle/release và LI-06 đọc evidence cho SYSTEM. Tất cả thao tác giữ guard JOIN caller transaction. Guard dùng PostgreSQL advisory xact lock theo customer và được chia sẻ giữa Transfer, Admin và API Limit cũ. Candidate dùng `TransferLimitAdapter`; BE-INT-05 đã đấu nối T1. BE-INT-06 nối T2 qua `findPendingReservation` dưới guard mới và LI-02/07. Đọc evidence và xử lý recovery tiếp tục ở BE-INT-10. Snapshot hiển thị đọc trên primary và có thể thay đổi khi giao dịch khác commit.

`GET /api/v1/limits` yêu cầu session CUSTOMER có `LIMIT_READ_SELF`. Khi truyền `accountId`, Account provider kiểm ownership. Truy vấn chỉ đọc và trả config có hiệu lực tại `asOf`, từng scope có used/remaining, remaining tối thiểu bằng 0. Khi thiếu config, items rỗng và effective fields null.

`LimitConfigMutationPort` tham gia transaction maker/checker của Admin. Bản cũ tiếp tục có hiệu lực đến cutover nếu chưa hết hạn sớm hơn. Bản mới có hiệu lực từ thời điểm muộn hơn giữa yêu cầu và thời điểm duyệt trên primary. ACCOUNT lần đầu chỉ tính các lệnh hoàn tất từ cutover. Thay version giữ nguyên counter. [API contracts §8.5](../../../docs-common/07.%20API%20contracts.md) · [Database design §4.5](../../../docs-common/04.%20Database%20design%20%26%20analysis.md)


## Cập nhật FINAL — 05/12/2026

FINAL bổ sung V28 default-policy SYSTEM v1 5M/20M, CustomerActivationPolicy JOIN SPI, atomic create/activate+C2 và preview/apply backfill bounded100. Bỏ qua mọi existing history, không sửa usage. Mọi discretionary changes vẫn maker–checker/trần50M/100M. See FINAL contract/evidence.

Chi tiết quyết định, API, storage và vận hành: [[digitalbanking-docs/docs-common/design/FINAL-2026-12-05.md]]. Kết quả thực chạy: [[digitalbanking-docs/integration-e2e-audit/evidence/FINAL-FIX/2026-12-05-140548/run.md]].

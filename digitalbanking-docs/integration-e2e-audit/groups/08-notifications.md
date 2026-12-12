# OTP và thông báo kết quả

Nguồn [BRD](<../../docs-common/02. BRD.md>) BR-033/034, BRL-004/028, [SRS](<../../docs-common/03. SRS.md>) UC-003/008/015, FR-041–043, AC-003/023/025/033, [nhất quán và outbox](<../../docs-common/design/02. consistency-concurrency.md>), [thiết kế thông báo BE](../../docs-backend/modules/notification/tasks/BE-NOT-01-transactional-outbox.md), [báo cáo tích hợp BE](<../../docs-backend/workofteam/integration modules/BE-INT-08-verification.md>) và GAP-10.

## E2E-NOT-01

**Yêu cầu OTP và giao thông báo từ giao dịch đến kênh mô phỏng.** Dùng mailbox QA, actor và transfer fixture có thể đối soát. Dùng bộ kiểm thử outbox hiện có cho ca gián đoạn giao kênh. Ghi kênh nào được bàn giao, kết quả theo FR Must/Should và phạm vi inbox.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Từ browser, yêu cầu OTP đăng nhập hoặc step-up, nhận đúng kênh/actor QA, hoàn tất challenge. So TTL, số lần thử, sử dụng một lần và nội dung tối thiểu theo nguồn, đối chiếu với E2E-AUTH-01/E2E-TRF-03. | Ảnh challenge trống và kết quả UI, timestamp và metadata mailbox đã bỏ OTP |
| B | Từ transfer terminal được cho phép hoặc fixture theo runner, lần reference từ kết quả UI đến outbox và kênh mô phỏng theo cấu hình. Kiểm trạng thái, correlation và masking. | Ảnh kết quả UI nếu có, báo cáo outbox/kênh đã lọc |
| C | Chạy ca lỗi giao kênh và retry theo runner. Transfer terminal và ledger giữ nguyên, trạng thái giao tin và lỗi phù hợp contract. Nếu cần inbox UI, ghi GAP-10 và nguồn phạm vi. | Báo cáo fault/retry, hậu điều kiện tiền và trạng thái giao tin |

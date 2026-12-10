# Phát hiện và xử lý cờ gian lận

Nguồn [BRD](<../../docs-common/02. BRD.md>) BP-006, BR-035–038, [SRS](<../../docs-common/03. SRS.md>) UC-010, FR-044–049, AC-026/027, [thiết kế fraud](<../../docs-common/design/03. fraud-detection-rules.md>), [API contracts](<../../docs-common/07. API contracts.md>) §8.7, [FE-06](../../docs-frontend/features/FE-06-operations-and-fraud.md), [màn cờ](../../docs-frontend/design/screens/OPS-FRAUD.md) và GAP-07/11. Ghi riêng phạm vi Must cho large-value, high-frequency và review, cùng phạm vi Should cho dấu hiệu bất thường theo FR-047.

**Kỳ vọng lượt chạy lại từ 03/12/2026 · DEC-AUDIT-001.** Mặc định sản phẩm LARGE_VALUE là `>= 50.000.000,00 VND`, severity HIGH, flag-only; OTP giữ `>= 10.000.000 VND`/lệnh hoặc tổng dự kiến ngày `> 20.000.000 VND`. Migration V27 áp dụng cho seed canonical không chỉnh sửa; VP-16 kiểm lại runtime và ca 50M. Báo cáo 30/11 quan sát rule 10 triệu giữ nguyên, không sửa thành 50 triệu. Ghi rule/version thực tế khi retest; nếu vẫn 10 triệu thì chỉ kết luận theo cấu hình QA, chưa đạt mặc định sản phẩm. Với trần policy 50 triệu/lệnh, kiểm evaluator ba điểm `49.999.999,99`/`50.000.000,00`/`50.000.000,01`, kiểm E2E hai điểm đầu bằng hạn mức đã duyệt đủ 50 triệu và đủ số dư; E2E `+0,01` phải bị Limit từ chối, không yêu cầu cờ. Nếu dùng policy QA biệt lập cao hơn trần để kiểm T2 `+0,01`, ghi rõ đó không là bằng chứng tuân thủ trần sản phẩm.

## E2E-FRD-01

**Tạo giao dịch → đánh giá rule → thấy cờ.** Dùng bộ ca biên và cấu hình QA cho phép đạt ngưỡng hợp lệ dưới giới hạn giao dịch. Operation `createTransfer`, `listFraudFlags`.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Chạy giá trị và tần suất quanh ngưỡng theo Test plan §7.5 và thiết kế fraud. Đối chiếu loại rule, threshold/window, reference, trạng thái flag và audit. | Test report theo biên, correlation và dữ liệu BE đã lọc |
| B | Login staff có quyền, mở danh sách và tìm cờ vừa phát sinh. Đối chiếu trạng thái, nhận diện an toàn, mask và filter với nguồn. Kiểm thêm danh sách từ role chỉ đọc. | Ảnh danh sách có cờ, role và response liên kết cùng giao dịch |
| C | Dùng ca BE có sẵn cho rule engine lỗi và hành vi mặc định/được cấu hình. Chứng minh fail-open theo thiết kế, log/audit và tiền vẫn nhất quán. Ghi Should FR-047 theo phạm vi đã chốt. | Report failure mode và bằng chứng trước/sau, GAP nếu có |

## E2E-FRD-02

**Vận hành xử lý cờ.** Dùng Operations đủ quyền, Admin/Auditor chỉ đọc và cờ QA ở trạng thái có thể review cho mỗi quyết định. Operation `listFraudFlags`, `reviewFraudFlag`.

| Ca | Các bước và kết quả kỳ vọng | Bằng chứng |
|---|---|---|
| A | Chọn cờ và gửi quyết định theo hợp đồng (`ALLOW`, `BLOCK`, `ESCALATE`, `CLOSE`) ở dữ liệu phù hợp. Reload và xác nhận status, reviewer/time được phép đọc và audit tương ứng. | Ảnh trước/sau theo ca browser, API và C2 cùng quyết định |
| B | Kiểm role chỉ đọc, Customer, status stale/terminal và thao tác lặp theo contract. UI thể hiện giới hạn và BE thực thi quyền. Với `BLOCK`, đối chiếu flag đổi theo quyết định và ledger của giao dịch đã terminal giữ nguyên. | Ảnh hành động bị khóa hoặc lỗi, report quyền/audit và bất biến tiền |
| C | Nếu UI chỉ có list/read, đối chiếu với FR-048 và scope được giao. Xác minh BE riêng qua phép kiểm QA đã có và ghi chính xác nút/luồng còn thiếu. | Ảnh UI thực tế, operation BE và dòng kết luận theo FR-048 |

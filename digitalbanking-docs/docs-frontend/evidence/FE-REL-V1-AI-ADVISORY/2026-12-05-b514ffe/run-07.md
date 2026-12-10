# Phiếu chạy task FE-REL-V1-AI-ADVISORY / run-07

## 1. Định danh và đầu vào

| Trường | Giá trị |
|---|---|
| Ngày / người thực hiện | 05/12/2026, Asia/Bangkok · Codex |
| Task cha / con | FE-REL-V1-AI-ADVISORY, BE-AI-01, đề xuất BE-AI-02 |
| FE / BE SHA và working tree | `b514ffe`, dirty, gồm các thay đổi có trước lượt rà soát |
| Contract | OpenAPI v1.3.0, SHA-256 `53b8e8e55e8e27fc646a33ede2205cc6b57ec698053ff8e4961a02706950a7b8` |
| Mức chứng minh | Đọc source/docs, test hiện hành, PostgreSQL Testcontainers |
| Nguồn đã đọc | FE README/tracker/roadmap/lifecycle, FE-03, CUST-TRANSFER, FE-AUTH, FE-TEST-03, BRD, Introduction, API contracts, security, Modules contract, fraud design, BE-AI-01/02, OpenAPI |
| Phạm vi được phép | Người dùng yêu cầu kiểm tra thay đổi hiện tại và đánh giá dùng dữ liệu người nhận nội bộ, lựa chọn mục đích chuyển tiền cho rule/SystemOne |

## 2. Kiểm tra sẵn sàng

| Phụ thuộc | Căn cứ và ảnh hưởng | Quyết định / trạng thái | Tiếp tục |
|---|---|---|---|
| Phạm vi Extension | BRD §1.5, API-TRF-04 còn ghi chờ xác nhận | Yêu cầu hiện tại là rà soát đề xuất | Rà soát và lập bằng chứng |
| Dữ liệu người nhận | AccountSnapshot có customerId; Account.created_at có trong DB; history hiện chỉ phía gửi | Hợp đồng aggregate cho người nhận và quyền dùng còn cần bổ sung | Đề xuất projection nội bộ tối thiểu |
| Mục đích | Schema/OpenAPI/UI hiện thiếu purpose_category | Cần enum, default, lưu trữ và binding với nháp được xác định khi triển khai | Đề xuất tùy chọn, giữ description |
| SystemOne thật | Tài liệu BE-AI-01 có bảng hosted E2E đã ghi trước lượt này | Lượt này kiểm source và local test, chưa chạy lại dịch vụ hosted | Phân biệt kiểm chứng code và số đo đã ghi |

## 3. Hiện trạng và kết quả rà soát

Đã có endpoint advisory riêng, panel FE, rule người nhận mới kết hợp amount >= 3 lần median, lịch sử COMPLETED tối đa 500 dòng/90 ngày, client SystemOne runtime 7 trường, cấu hình version V27 `advisory_config`, và quyết định WARNING nếu rule cảnh báo hoặc SystemOne đạt ngưỡng. Ngưỡng seed SystemOne 0,400. Cấu hình mặc định BE 2.000 ms, FE 2.500 ms. Thiếu classifier hoặc threshold thì dùng rule. Chưa có ML với trọng số dùng ngay, purpose, velocity 24h, dữ liệu tổng hợp toàn bộ bên nhận hay phân loại HIGH/MEDIUM/LOW trong API.

Các điểm cần chỉnh trước khi dùng BE-AI-02 làm đặc tả triển khai.

1. `AccountQuery.AccountSnapshot` đã có `customerId`. Có thể so với customer của actor đã kiểm ownership nguồn để suy ra cùng chủ. BE-AI-02 §1 và BE-AI-01 phần việc còn mở đang ghi sai điểm này. Tuổi tài khoản vẫn cần projection của Account, tránh lấy AccountView vốn kèm số dư cho mục đích mới.
2. Prompt BE-AI-02 §4 viết “same bank” cho `destination_is_same_customer`. Hệ thống chỉ chuyển nội bộ, còn cờ này phải có nghĩa cùng chủ. Cần đổi định nghĩa và ví dụ cho khớp.
3. BE-AI-02 §3 đặt HIGH khi rule khớp hai điều kiện, nhưng bảng ví dụ lại đặt ca 350k/new/INVOICE thành LOW. Code hiện dùng OR và SystemOne chỉ nâng cảnh báo, nên ca đó vẫn WARNING dù điểm SystemOne giảm. Phải chọn bảng quyết định nhất quán trước khi triển khai mức mới.
4. Mục đích do người gửi khai có thể bị khai sai hoặc được kẻ gian hướng dẫn chọn. Enum giúp kiểm soát đầu vào, vẫn cần xác thực `TRANSFER_OWN` bằng owner phía server và không dùng SALARY/INVOICE làm bằng chứng an toàn. Fixture điểm giảm chưa chứng minh giảm FPR trên dữ liệu thực tế có nhãn.
5. `07` §8.3.3 mô tả scorer tắt/lỗi thành UNAVAILABLE, còn service trả NO_WARNING khi rule đủ lịch sử và không cảnh báo dù classifier vắng. Cần chốt ngữ nghĩa suy giảm rồi đồng bộ contract, UI và test. Modules contract §12 và tracker cũng còn mô tả SystemOne ở giai đoạn trước runtime.
6. Chuyển ngưỡng SystemOne vào DB giải quyết lưu cấu hình theo version. Hai tham số rule 3× và 5 mẫu vẫn được khởi tạo trong code. DDL index chỉ chặn hai version enabled có effective_to NULL, chưa chặn mọi khoảng hiệu lực hữu hạn chồng nhau. Nếu yêu cầu giải trình từng assessment thì cần xác định chính sách lưu dấu version rule/config/model/prompt phù hợp với API chỉ đọc và giới hạn dữ liệu.

## 4. Đề xuất sử dụng tín hiệu

- Bên gửi: tần suất và tổng tiền 24h tới đích, tính thêm nháp hiện tại, phân biệt intent với giao dịch hoàn tất, ngăn cùng intent bị đếm lặp. Giữ rule HIGH_FREQUENCY T2 hiện hành theo cửa sổ 600s và ngữ nghĩa intent đã chốt.
- Bên nhận: tuổi tài khoản, cùng chủ do server xác nhận, số giao dịch nhận, số người gửi khác nhau, tổng nhận trong cửa sổ và mức thay đổi so với lịch sử của chính đích. Đây là feature ứng viên, cần đánh giá chi phí SQL và cảnh báo nhầm ở tài khoản thu tiền hợp lệ. Account/Transfer cung cấp projection qua public contract nội bộ, chỉ trả status/reasons cho người gửi.
- Mục đích: enum tùy chọn cùng tồn tại với description, thiếu trường coi là UNKNOWN, ghi rõ dữ liệu tự khai. Nếu lưu cùng transfer, cập nhật DB, API, FE, hash idempotency và OTP binding với quy tắc tương thích payload cũ. Nếu chỉ là dữ liệu nháp advisory thì xác định riêng tính nhất quán khi người dùng sửa và yêu cầu đánh giá lại.
- Rule xử lý điều kiện định lượng. SystemOne dùng dữ liệu tổng hợp đã được cho phép và prompt có version. Giữ chính sách chỉ nâng cảnh báo nếu đó là quyết định sản phẩm được chọn. Nghiệm thu chất lượng cần nhãn và số đo độc lập.

## 5. Kiểm chứng

Lệnh chạy từ digitalbanking-backend.

```powershell
.\gradlew.bat test --tests '*PreTransferAdvisoryServiceTest' --tests '*PreTransferRuleScorerTest' --tests '*SystemOneAdvisoryClientTest' --tests '*AdvisoryThresholdPostgreSqlIntegrationTest' --tests '*TransferAdvisoryConfigurationTest' --tests '*CanonicalMigrationChain*' --tests '*FraudV21Migration*' --console=plain
```

Lượt đầu có 55 test đạt và ba lỗi khởi tạo nhóm PostgreSQL do Docker daemon tắt. Đã mở Docker Desktop để chạy lại kiểm thử. Kết quả cuối `BUILD SUCCESSFUL in 1m 1s`, 64 test đạt, 0 lỗi, 0 skip. Gồm 33 test logic/client/config, 5 test PostgreSQL ngưỡng, 3 CanonicalMigrationChain, 1 FraudV21Migration và 22 test ranh giới module/audit do bộ test chọn thêm. `git diff --check` đạt. Lượt này chưa kiểm browser, hosted SystemOne, load hay bảng ngưỡng của DB QA cũ.

## 6. Tài liệu và review

Phiếu ghi nhận các vấn đề đang mở để người điều hành đánh giá trước khi quyết định triển khai BE-AI-02. Source nghiệp vụ, ngưỡng, API và UI cần cập nhật đồng bộ khi có quyết định triển khai. Review hiện tại chưa đủ điều kiện FE-TEST-03 để nghiệm thu toàn task.

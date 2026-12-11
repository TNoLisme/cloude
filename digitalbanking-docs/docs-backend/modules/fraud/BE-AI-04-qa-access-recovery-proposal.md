# BE-AI-04 — Phương án khôi phục quyền truy cập QA

> **Hồ sơ theo ngày/commit.** Kết quả, blocker, rollout và chữ ký bên dưới chỉ theo mốc được ghi. Xem [hiện trạng main](../../../reconciliation/current-state.md) và [phiếu cuối](../../../reconciliation/evidence/run-02.md); không suy status cũ cho release mới.

Ngày 07/12/2026. Người điều hành đã duyệt lựa chọn B và fixture customer thứ ba trong chat, sau đó cho phép agent chạy thiết lập. Đã tạo DB mới và chuyển backend/SMS; giữ DB/volume cũ. Bằng chứng chi tiết tại [verification runtime](BE-AI-04-runtime-verification-2026-12-07.md). Các mục phương án dưới đây giữ lý do và tác động của quyết định.

## 1. Bằng chứng và nguyên nhân

- Stack hiện có là `advisory-shadow-qa`, backend `18083`, PostgreSQL `15434`, SMS `18084`. Giữ nguyên project và volume `advisory-shadow-qa_postgres-data`.
- `LocalQaSeed.loadQaFixtures` chỉ tạo password khi DB chưa có fixture. Khi đủ sáu user ID/username hợp lệ, nó return; đổi `APP_QA_PASSWORD` rồi restart không đổi credential đã lưu.
- `AuthController`, OpenAPI v1 và catalog `/v3/api-docs` của runtime không có API forgot/reset/change password. `PasswordHistoryService.replacePassword` không có public authenticated caller và ghi rõ thiếu contract caller/audit. Không gọi component này trực tiếp như đường khôi phục.
- Agent trước báo làm mất mật khẩu QA ngẫu nhiên. Lượt này không thử đoán mật khẩu, không đọc secret từ container hoặc file credential cũ, không thay hash, không tạo session ngoài luồng login/OTP.

## 2. Lựa chọn A — dùng credential hợp lệ đã có

Nếu người điều hành còn một tài khoản fixture có mật khẩu hợp lệ và quyền phù hợp, nhập trực tiếp qua UI hoặc cơ chế bí mật được phép. Không gửi password/token qua chat. Không cần thay DB. Đăng nhập phải qua password và OTP thật.

Chưa có bằng chứng credential như vậy tồn tại. Một phiên CUSTOMER không đủ để giả lập ADMIN hoặc khách khác; kiểm tra từng actor đúng quyền.

## 3. Lựa chọn B — database QA mới trong PostgreSQL hiện có

Phương án đề xuất nếu không còn credential: giữ nguyên DB cũ và toàn bộ volume, tạo **database tên mới** trong chính PostgreSQL của project hiện có, ví dụ `advisory_scenarios_qa_20261207`. Không tạo stack/volume mới, không DROP/TRUNCATE/reset DB cũ. Không chạy database creation trước khi người điều hành chọn.

Các bước sau khi được chọn:

1. Xác nhận tên DB mới chưa tồn tại qua đường quản trị PostgreSQL hợp lệ; dùng credential quản trị do người vận hành cung cấp an toàn, không lấy từ environment/process/container hoặc suy đoán credential.
2. Tạo DB mới với owner và quyền theo cấu hình/migration hiện có. Giữ nguyên role/password DB hiện hữu; không chạy lại init script trên cluster đang dùng. Không sửa dữ liệu tiền hoặc bảng Identity của DB cũ.
3. Người điều hành tự đặt `APP_QA_PASSWORD` và `QA_SMS_TOKEN` mới qua secret store/local config đã gitignore. Không in giá trị, không ghi vào evidence. Xác nhận đường lưu/khôi phục secret trước khi start; không tạo secret chỉ tồn tại trong process rồi làm mất như lượt trước.
4. Chỉ đổi `DB_NAME` cho backend của project `advisory-shadow-qa`, giữ các port và volume. Khi recreate backend/SMS, dùng cấu hình có nguồn gốc xác định; không đọc hoặc tái dùng secret trong container. Nếu credential DB/PII/mailbox cần cho recreate chưa có nguồn hợp lệ, dừng phần phụ thuộc và nhờ operator cung cấp cấu hình đúng.
5. Flyway và LocalQaSeed chạy theo đường chính thức trên DB mới. Kiểm đúng profile local, DB đích, image/source và fixture trước bất kỳ chuyển tiền nào.
6. Operator thử login/OTP qua UI với password vừa đặt. Sau đó mới kiểm capability, review và giao dịch fixture được phép. Mọi transfer UI là durable trong DB QA mới, không hứa rollback tự động.

Tác động: thêm một DB cùng volume nên tăng dung lượng; backend tạm gián đoạn khi recreate; UI sau đổi DB nhìn thấy dữ liệu fixture mới, không thấy dữ liệu DB cũ. Job nền và schema migration chạy trên DB mới. DB cũ vẫn được giữ để kiểm tra/khôi phục sau, nhưng chuyển ngược về đó không tự khôi phục mật khẩu đã mất. Không có thao tác xóa trong phương án này.

## 4. Fixture cần cho C5

Seed hiện có sáu user nhưng chỉ hai customer: `qa-sender` và `qa-receiver`. Các tài khoản demo `0012/0013/0014` cùng thuộc `qa-receiver`. C5 dương tính với hai chặng A → U → B cần **ba customer khác nhau** theo giả định user đã chốt; nhiều account cùng customer không thay thế được.

Để kiểm C5 đủ, cần một fixture customer thứ ba được tạo bằng đường seed/fixture chính thức đã review. Đề xuất thêm fixture tùy chọn, chỉ profile local + QA flag, không sửa credential hoặc số dư của fixture cũ, không làm guard chấp nhận user bất kỳ. Test guard phải kiểm DB trống, seed lặp, fixture thiếu/sai và customer có nhiều account. Không thêm public registration/reset hoặc nới quyền ứng dụng để phục vụ test.

Đã triển khai flag `app.qa.advisory-third-customer` và fixture `qa-forward` / phone `0900000013` / account `000000000015`, customer khác sender/receiver. SMS QA allowlist có số này. Sáu test PostgreSQL riêng kiểm seed/guard/credential preservation đã đạt. Khi flag tắt trên DB trống, seed vẫn chỉ có sáu user như cũ; bật tạo bảy user/ba customer. Không cập nhật mật khẩu của fixture đã có.

## 5. Phần kiểm chứng độc lập với quyết định môi trường

Tiếp tục được ngay: kiểm class JAR so với source freshly compiled, unit/controller/capability tests và PostgreSQL Testcontainers riêng nếu cần. Không dùng chúng thay bằng chứng browser trên QA. Runtime có capability parameter hoặc health UP không chứng minh đã phục vụ C5 thành công cho phiên CUSTOMER.

Sau khi có credential/fixture hợp lệ: kiểm browser C1–C5, đúng một câu hỏi, lifecycle nháp, confirm/OTP/history và kiểm tiền theo acceptance. SystemOne trên QA hiện tắt theo flag đọc riêng; cần kiểm provider riêng bằng cách được phép, không bật với dữ liệu chưa xác minh.

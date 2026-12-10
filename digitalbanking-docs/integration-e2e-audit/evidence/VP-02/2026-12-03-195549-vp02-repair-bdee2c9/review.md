# Tự rà soát VP-02 blocker repair

Ngày: 03/12/2026. Đây là self-review theo code-review-and-quality, systematic-debugging, security-and-hardening và verification-before-completion; chưa có reviewer độc lập hoặc phê duyệt release.

| Trục | Đối chiếu và kết luận |
|---|---|
| Đúng hành vi | Giữ HTTP regression expected503 gốc; CANCELLED chỉ đổi mã từ chối OTP, không đổi điều kiện cấp proof. Các terminal/method/purpose/ownership và consume checks giữ nguyên. Reread sau cả correct/wrong OTP CAS mất race đều được kiểm. |
| Kiến trúc | Wiring provider nằm ở application bootstrap ngoài hai business module; boundary rules giữ nguyên. Không thêm writer Ledger, callback vòng, quyền/schema/SQL mới. Test thực nạp đúng Spring proxy và yêu cầu MANDATORY. |
| Bảo mật | Tra production writer CANCELLED: dispatcher dùng verifier hash fence; không có API manual-cancel mới. OTP buffer vẫn xóa trong finally; challenge chưa giao không tạo session/proof, không bị consume hoặc tăng attempt do lỗi delivery. Không log token/body/OTP; diagnostic chỉ correlation UUID, route cố định, count và timing. |
| Hiệu năng/test isolation | Dùng một HttpClient cho suite Admin để giảm transport churn, không cookie jar và không đổi timeout20s/limiter. Power events trùng khoảng trống HTTP hỗ trợ giả thuyết host suspension; runner thêm idle-sleep guard theo tiến trình macOS. DB/JVM disposable cho mỗi lượt race; pool của app không đổi. Hai Common slice tắt đúng lát Transfer; integration thật vẫn bật và kiểm provider. |
| Migration/fixture | Exact chain/resources/history/checksum cùng ba ca âm PostgreSQL, không sửa SQL để thỏa count cũ. Maker test riêng tránh bootstrap V21; giữ kiểm role ngân hàng và container URL. |
| Notification fixture | Một poll có thể không claim khi row chưa đến hạn theo DB clock. Full thứ hai bắt thêm context/direct-guard cùng lỗi readiness. Chuẩn hóa14 enqueue fixture và một probe trong T2 về due theo DB clock trong transaction; giữ lịch retry/lease riêng. Direct claim cũng commit. Ca metric kiểm future/due0/1, no-send trước hạn, counter1 và tag allowlist. Body rollback T2 thiếu `@Test` từ baseline được đăng ký lại; T3 isolation phải claim1 trước khi so probe. Tái hiện đỏ bằng future row commit; thử ngoài TX không hợp lệ được giữ riêng. Production worker/metric không đổi. |
| Candidate startup | Flyway fixture gặp08001/EOF trước migration; đọc local Flyway source và kiểm fault. Helper test dùng3 connection retries, interval tối đa1s, không retry SQL/tx. Tiêm một EOF đầu tiên: cấu hình cũ Fail, cấu hình mới đủ30/30; fault gỡ và hash class khôi phục. Ba suite dùng helper đạt68/68. Chưa đủ server log để quy nguyên nhân TCP lịch sử; không đổi runtime DB/TLS hoặc gọi candidate stand-in là provider thật. |
| Phạm vi/đọc hiểu | Không thêm dependency hoặc feature ngoài lỗi được giao. Tài liệu phân biệt policy đích với runtime; VP-08/20 còn công việc nghiệm thu riêng. Timeout lịch sử chưa đủ bằng chứng để quy nguyên nhân, không suy pass rerun thành chứng minh root cause. |

Thực nghiệm mutation bỏ CANCELLED khỏi correct-OTP CAS reread bị test mới bắt đúng expected OTP_DISPATCH_FAILED/actual INVALID_STATE_TRANSITION. Đã khôi phục source byte-for-byte; OTP/ArchUnit58/58 Pass. Các lần full/Notification trước readiness toàn nhóm giữ nguyên số liệu; kiểm39 ca và full gate mới được ghi sau khi chạy thực tế trong run.md/verification.json. Không phát hiện defect bắt buộc sửa thêm trong diff sau sửa readiness. Không coi review này thay cho test hoặc reviewer độc lập.

## Kết quả trước xuất bản

Whitespace source/tài liệu ngoài evidence đạt; whitespace do log thô, patch context và script snapshot trong evidence được thống kê riêng và bảo toàn, không chuẩn hóa lại artifact lịch sử.

Full BE **2.439/2.439 Pass**,0 Fail/Error/Skip; FE252/252;5 vòng Admin và5 vòng Notification đều đạt.
Hash nguồn/SQL, dựng lại patch, JUnit, link và credential được kiểm tại verification.json.
Không có finding bắt buộc sửa còn mở trong diff thuộc phạm vi này; review là self-review, không tự ghi nhận reviewer độc lập hoặc phê duyệt release.

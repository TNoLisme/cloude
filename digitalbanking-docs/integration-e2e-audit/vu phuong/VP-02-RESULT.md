# Kết quả VP-02 — 03/12/2026

Trạng thái: **Hoàn thành gate BE VP-02 — 2.439/2.439 Pass,0 Fail/Error/Skip**. Baseline audit-E2E@bdee2c9 và patch/input hashes trong evidence; người điều hành đã cho phép sửa module phụ thuộc, commit/push nhánh hiện tại.

## Đã xử lý

- Fixture V25/V26: kiểm exact chain canonical/history/checksum và ba ca âm PostgreSQL; sửa schema/RBAC expectation theo V22/V25, maker Limit trùng bootstrap V21 và Common slice isolation. Không sửa26 SQL đã phát hành.
- Boundary Transfer–Ledger: application composition root sở hữu import provider; giữ public API boundary và transaction MANDATORY/T2. Test bootstrap thật xác nhận proxy, duy nhất một provider/orchestrator, fail khi gọi Ledger ngoài transaction và không bật khi tắt cờ.
- OTP409/503: generation bị dispatcher invalidate thành CANCELLED trả503 `OTP_DISPATCH_FAILED` khi verify, gồm race lúc CAS. Giữ single-use/binding/expiry/lock, không cấp session/proof hoặc tăng attempt cho generation chưa giao; VERIFIED replay và consume CANCELLED vẫn409.
- Fixture Notification phát hiện thêm: điều khiển initial eligibility theo DB clock trong transaction cho cả nhóm; giữ retry/lease riêng. Ca metric kiểm chưa đến hạn không claim/gửi/metric, đã đến hạn claim/gửi đúng1 và tag allowlist. Direct claim commit tường minh; đăng ký lại ca rollback T2 thiếu `@Test` từ baseline; ca T3 isolation phải claim1 trước kiểm probe. Không đổi worker/retry/metric production. Năm vòng DB/JVM mới đều39/39 Pass.
- Admin timeout: source dựng lại khớp hash cũ xác nhận timeout lúc xin **secondProof**, trước barrier. Power log sleep/wake trùng khoảng trống HTTP29,598s, hỗ trợ suy luận máy ngủ gây gián đoạn; thiếu trace client để khẳng định tuyệt đối. Dùng chung HttpClient, giữ deadline20s/limiter, thêm diagnostic an toàn và guard giữ máy thức theo tiến trình test trên macOS. Năm vòng DB/JVM mới đạt24/24 mỗi vòng,90 request không timeout, latency tối đa897ms. Không coi transport churn là nguyên nhân đã chứng minh.
- Kết nối fixture Transfer candidate: full gate phát hiện SQLState08001/EOF trước migration; thêm retry mở connection hữu hạn trong helper test. Tiêm EOF đầu tiên cho kết quả đỏ/xanh rồi khôi phục class,8 JPA và22 ArchUnit chạy đủ. Không retry SQL/transaction ứng dụng hoặc thay trạng thái nghiệm thu provider của candidate.

## Kiểm chứng

| Kiểm tra | Kết quả |
|---|---|
| Tái hiện hai blocker |25 ca,23 Pass/2 Fail/0 Error/Skip; đúng boundary và OTP503/409 |
| Sau sửa, nhóm OTP/boundary/bootstrap/ArchUnit |134/134 Pass,0 Fail/Error/Skip |
| Admin race5 vòng độc lập |24/24 mỗi vòng;0 Fail/Error/Skip |
| FE `corepack pnpm check`, Node22.14.0/pnpm10.34.9 |Exit0;43 file/252 test Pass; lint/typecheck/API check/format/build đạt |
| Full BE lượt đầu sau sửa |2.438 ca,2.437 Pass/1 Fail/0 Error/Skip; Fail mới ở fixture metric Notification. Admin30/30,220 HTTP request/0 timeout |
| Full BE lượt hai |2.438 ca,2.436 Pass/2 Fail/0 Error/Skip; hai ca Notification cùng readiness chưa cố định. Admin30/30,220 HTTP request/0 timeout |
| Notification readiness5 vòng |Mỗi vòng39/39:16 PostgreSQL outbox,1 unit metric,22 ArchUnit;0 Fail/Error/Skip |
| Mutation CAS và khôi phục |Bỏ nhánh CANCELLED làm regression Fail đúng mã lỗi; khôi phục source byte-for-byte rồi OTP/ArchUnit58/58 Pass |
| Full BE lượt ba |2.432 ca,2.431 Pass/1 initialization Fail/0 Error/Skip;8 ca JPA candidate chưa chạy vì kết nối EOF trước migration. Notification16/16 đã đạt |
| Readiness kết nối candidate |Tiêm một EOF đầu tiên: cấu hình cũ Fail, cấu hình mới30/30. Gỡ fault, ba suite candidate68/68 và3 vòng JPA30/30 mỗi vòng |
| Full BE sau readiness toàn nhóm |**2.439/2.439 Pass**,0 Fail/Error/Skip; exit0, 914.41s |

[Phiếu đầy đủ và nguyên nhân](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/run.md), [JUnit trước](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/blockers-before/summary.json), [JUnit sau](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/blockers-after/summary.json), [5 vòng Admin](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/admin-repeats.json), [FE log](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/frontend-check.log), [self-review](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/review.md).

Đây là sửa và kiểm chứng gate BE. VP-08 stress/atomicity và VP-20 notification/logging còn acceptance riêng; không đóng toàn bộ hai task đó. Các policy Limit/Fraud được chốt trong tài liệu chưa thay bằng chứng triển khai VP-10/11/16. Không suy kết quả này thành nghiệm thu toàn dự án, browser tiền, D5 hoặc HTTPS/deployment.

Image QA local VP-01 vẫn là baseline cũ; các lượt VP-02 dùng Testcontainers riêng. Khi tiếp tục VP-03, rebuild nguồn mới và lưu manifest/run mới; nhãn image `bdee2c9` trong script QA không tự ghim source hoặc thay thế hash JAR thực chạy.

## Bằng chứng cuối

[Full BE summary](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/backend-check-success/summary.json),
[JUnit](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/backend-check-success/junit/),
[5 vòng Notification](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/notification-repeats.json),
[điều tra Admin](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/admin-investigation.md),
[kiểm vệ sinh cuối](../evidence/VP-02/2026-12-03-195549-vp02-repair-bdee2c9/verification.json).

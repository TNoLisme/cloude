# VP-18 — AUTH bền và ma trận C1/C2/C3

Baseline audit-E2E@f698ddcc72a1eeb652fca51ab5ece52fea61bdb9, worktree sạch lúc 04/12/2026 22:33 +07:00. Đã đối chiếu Audit design §5/6, Modules §§5/10/11, Security §9, audit nhóm 01/07, VP-05/14/17 và catalog v1.

VP-05 xác nhận logout 204 và 0 audit bền. VP-14 xác nhận hai deny approval 403 thiếu C3. VP-17 xác nhận hai deny Fraud review 403 thiếu C3. Source cho thấy AuthAuditPort dùng log-only đối với login/logout, security listener chỉ chuyển một số GET account/customer, limit ownership gọi port chưa có writer. Sửa các đường đó bằng provider Audit hiện có.

## Ma trận và điểm ghi

| Ca | Điểm ghi và ranh giới | Kiểm chứng |
|---|---|---|
| OTP hoàn tất login | Identity → AuditModuleApi C2, transaction tạo session | Login các actor synthetic HTTP 200, actor APP_USER và AUTH_LOGIN_SUCCESS cùng correlation. |
| Sai credential / user vô danh | PasswordLoginService → AUTH_LOGIN_FAILED C3 sau state update | HTTP 401. Unknown user ghi SYSTEM/ANONYMOUS và anon SHA-256 dạng Base64URL, không chứa username gửi vào. |
| Chạm ngưỡng lockout | Identity giữ khóa trước, AUTH_LOGIN_FAILED và AUTH_ACCOUNT_LOCKED C3 | Sai lần 5 nhận 423, status LOCKED bền. |
| Logout | UPDATE RETURNING session_id, commit rồi AUTH_SESSION_LOGOUT standalone | HTTP 204, SESSION ID khớp row LOGGED_OUT; token cũ 401; chỉ emit khi có transition. |
| Limits permission / foreign account | Filter → Common event, hoặc port AccessDeniedAudit trong Limit | 403; đúng LIMIT_CONFIG/ACCOUNT và một durable C3, GET audit detail trả reasonCode. |
| Approval list/detail | Authorization filter → Common event | 403 Auditor; một C3/response, không ghi đúp qua accessDenied handler. |
| Fraud list/review | Authorization filter → Common event | Customer list và Admin/Auditor POST review 403. Có C3/FRAUD_FLAG cho cả GET/POST. |
| Audit list/detail/export | Authorization filter → Common event | 403 đúng principal; một C3/AUDIT_LOG, detail đọc được. |
| Audit C2 lỗi | CHECK test-only làm append AUTH_LOGIN_SUCCESS thất bại | 500 AUDIT_WRITE_FAILED, session rollback. Một AUTH_LOGIN_FAILED C3 vẫn bền. Gỡ fault rồi dùng lại OTP thành công. |
| Audit C3 lỗi | CHECK test-only làm append SECURITY_ACCESS_DENIED thất bại | 403 giữ nguyên, 0 row cho correlation fault, log fallback có marker. |
| Linkage / append-only | Snapshot read-only | prev_hash nối record trước và genesis zero; banking_app không có UPDATE/DELETE/TRUNCATE audit_log. |

[HTTP QA cuối, 24 assertion theo correlation](http-03/result.json) · [Metadata fallback](http-03/safe-fault-logs.json). Lượt HTTP đầu ghi được ma trận chính nhưng assertion C2 ban đầu chưa tính AUTH_LOGIN_FAILED độc lập. Lượt hai xác nhận C2/C3 và chỉ vấp so genesis zero với SQL null. Lượt cuối đối chiếu thêm GET audit detail cho mọi deny bằng JAR có projection cập nhật. Dữ liệu synthetic, constraint fault gỡ trong finally, container/network QA đã dừng.

Track VP-19 sở hữu UI audit/filter/export; VP-24 sở hữu D4 endpoint vận hành HTTPS và diễn tập deploy/restore. Hai thiếu sót C3 được chuyển từ VP-14/17 đã nhận kết quả runtime trong lượt này.

[Cách chạy lại](<../../../vu phuong/qa/vp18/README.md>).

**Backend 223/223 đạt**, Java21/PostgreSQL16 với Gradle offline, 2 workers. Các suite kiểm C1 tiền/T2, C2 maker–checker, Audit hash/append-only và fallback C3. [JUnit](backend-junit-summary.json).

```sh
GRADLE_USER_HOME=/tmp/vp10-gradle ./gradlew --offline --no-daemon --max-workers=2 test \
  --tests '*SessionCustomerAccountReadPostgreSqlIntegrationTest' --tests '*IdentityTransportSecurityIntegrationTest' \
  --tests '*SecurityLogAuditAdapterTest' --tests '*LogoutServiceTest' --tests '*SecurityAccessDeniedAuditorTest' \
  --tests '*AuditModulePostgreSqlIntegrationTest' --tests '*AuditDetailProjectionTest' --tests '*AuditChainVerifierTest' \
  --tests '*AdminMakerCheckerPostgreSqlIntegrationTest' --tests '*TransferT2PostgreSqlIntegrationTest' \
  --tests '*PasswordLoginServiceTest'
```

# Trạng thái hệ thống tại main

> Baseline `9c52b055`, 12/12/2026. Mô tả source đã chốt; kết quả kiểm chứng của lượt docs tại [run-02](evidence/run-02.md).

## Phạm vi

Digital Banking MVP mô phỏng core của một ngân hàng, dùng VND và dữ liệu tổng hợp. Backend là một Spring Boot modular monolith, dùng cùng PostgreSQL và transaction manager cho luồng tiền. Không có tích hợp liên ngân hàng, core banking thật, KYC thật, fee engine hoặc mô hình ML được huấn luyện trong runtime.

11 domain package: identity, customer, account, transfer, ledger, limit, audit, fraud, notification, admin, recipient. `common` là hạ tầng dùng chung; `bootstrap` lắp ghép. Tên “11 module” trong kế hoạch cũ gồm common và chưa có recipient. Package `transfercandidate` được composition import vào runtime thật; các SQL dưới `migration-legacy`, `transfer-candidate`, `ledger-candidate` không nằm trong `spring.flyway.locations` mặc định.

## Năng lực đã có trong source

| Miền | Hành vi hiện hành | Nguồn chính |
|---|---|---|
| Identity | Password đúng trả 202/challenge OTP; session chỉ cấp sau proof hợp lệ. Opaque DB_SESSION, cookie + CSRF hoặc bearer; idle 15 phút, absolute 8 giờ. Logout/revoke, lockout, OTP resend, step-up, enrollment/list/revoke WebAuthn, capabilities, staff directory | `banking/identity`, `common/config/SessionAuthenticationFilter.java` |
| Passcode/FIDO | `/auth/passcode` legacy không có positive flow, từ chối thiết bị chưa có proof. `/auth/passcode/verify` là alias WebAuthn có native user verification, không phải API gửi PIN lên server. FIDO chỉ hoạt động khi bật và có RP/origin/credential hợp lệ | `PasscodeController`, `FidoController`, `TrustedDeviceService` |
| Customer | Self profile, staff masked read, activation cùng provisioning default limit; CCCD 12 chữ số là dữ liệu tùy chọn mã hóa AES-GCM, chỉ self đọc bản mask/cập nhật với MFA mới. Không xác minh KYC | `CustomerLifecycleService`, `CustomerNationalIdService` |
| Account | Self/staff read, lock tài khoản cho tiền, số dư available/ledger, chứng cứ movement; trạng thái ACTIVE/LOCKED/CLOSED qua maker/checker, expected status version, CLOSED terminal và hai số dư bằng 0 | `banking/account`, `admin/application/AccountStatus*` |
| Recipient | Resolve account ID/number nội bộ, ownership nguồn, quota DB chia sẻ theo user/IP, trả tên đầy đủ theo ngoại lệ recipient disclosure, các trường tài khoản vẫn mask | `banking/recipient`, V26 |
| Transfer | T0 preflight, T1 PENDING/idempotency/reservation/audit, T2 debit/credit/ledger/limit/audit/terminal response/outbox; status/detail/history; retry HTTP chỉ replay hoặc báo đang xử lý | `TransferCreateOrchestrator`, `TransferSettlementHandoff` |
| Recovery | Worker primary đọc chứng cứ account/ledger/limit/audit/idempotency; resume/repair chỉ khi đủ chứng cứ và fence; trường hợp không chắc chuyển manual/alert, không suy COMPLETED từ timeout | `TransferRecoveryCandidate`, `transfercandidate/recovery` |
| Ledger | Double entry MANDATORY trong transaction tiền, xác minh cặp DEBIT/CREDIT, append-only, đọc evidence cho recovery | `banking/ledger/api/LedgerPosting.java` |
| Limit | Config có version theo CUSTOMER/ACCOUNT, usage/ngày nghiệp vụ, customer guard và durable reservation; default CUSTOMER 5.000.000/giao dịch, 20.000.000/ngày, provisioning trước activation; thay đổi tùy ý cần maker/checker | `banking/limit`, V20/V28 |
| Fraud T2 | Rule DB versioned, LARGE_VALUE và HIGH_FREQUENCY, savepoint/fail-open cho lỗi evaluator khi rollback an toàn; cờ và review có audit; seed không tự chặn tiền, pipeline hỗ trợ BLOCK khi config auto_block bật | `JdbcFraudEvaluation`, `FraudRuleEvaluator`, V15/V21/V27 |
| Advisory | Rule + SystemOne trước chuyển tiền, endpoint riêng, scenarios-v4 một request/provider-led, baseline giữ OR, không thay OTP/key/ledger; policy versioned trong DB; trace async và staff query | `PreTransferAdvisoryService`, `TransferRiskAssessment`, V34–V40 |
| Audit | JOIN/C1-C2, standalone/C3, JCS + SHA-256 chain, append-only, query/detail/CSV/JSONL export, retention/hold và bản sao archive mã hóa có manifest ký | `AuditModuleApi`, `AuditJdbcWriter`, `RetentionArchiveService` |
| Notification | OTP gateway có ACK trước khi challenge SENT; transfer SMS outbox trong T2, worker claim/lease/fence/retry và gateway HTTP khi bật | `banking/notification`, `NotificationConfiguration` |
| Admin | Role/limit/account-status/legal-hold maker/checker, idempotency/OTP binding/expected version theo từng flow; directory và approval read; detector vận hành không tự duyệt thay người | `banking/admin` |

Đường dẫn trong bảng tương đối với `digitalbanking-backend/src/main/java/com/simulatedbank/`. [Inventory module](module-inventory.md) liên kết trực tiếp từng provider, consumer và controller.

## Giá trị có hiệu lực và giới hạn

- Tiền là chuỗi thập phân VND, >0, tối đa 2 chữ số lẻ và vừa NUMERIC(19,2); `TransferAmount` không tự làm tròn. `app.transfer.min-amount-vnd=2000`, `max-amount-vnd=10000000`, `pin-otp-threshold-vnd=5000000`, `daily-cap-vnd=50000000` vẫn tồn tại trong cấu hình nhưng không phải nguồn enforce của flow Transfer hiện hành. Hạn mức thực thi đến từ Limit; step-up dùng `app.security.step-up` (single 10.000.000, daily 20.000.000), policy và usage/reservation được kiểm dưới customer guard.
- Default limit 5M/20M khác ngưỡng step-up; không nâng default limit để cố tạo demo step-up. Khách hàng có config được duyệt khác vẫn dùng config đó.
- LARGE_VALUE mặc định mới là **>=50.000.000 VND** sau V27, chỉ nâng default V21 chưa được chỉnh. HIGH_FREQUENCY là **>5 trong 600 giây**, không dùng `app.fraud.velocity-count=3/120s` để mô tả rule DB. Auto-block mặc định false; cấu hình DB môi trường có thể khác seed.
- Advisory route/classifier/scenario đều opt-in. `X-Advisory-Capability: scenarios-v4` dùng một request combined; case priority C5→C2→C3→C4→C1→customer-wide burst. SystemOne SUCCESS là nguồn warningLevel: score<yellow trả NONE/NO_WARNING và bỏ case/question/reasons; yellow<=score<red trả YELLOW, >=red trả RED, có thể generic warning dù rule không case. Không có điểm hợp lệ thì fallback rule (WARNING→YELLOW), không đổi lỗi thành0. Baseline không header giữ OR; v1/v2/v3 tương thích riêng, không áp “chỉ nâng rule” vào v4.
- V40 DB classifier config v2 seed yellow0.700/red0.900 (chưa hiệu chuẩn). Budget BE4500ms/capacity2/reserve100ms, provider timeout4s chia cùng deadline; không hứa hard real-time cho pool/config wait. Source median tối đa500 COMPLETED/90ngày; feature provider internal-advisory-v4, prompt internal-advisory-v5, scenario-facts-v2, recipient-activity-v1. Recipient activity chỉ account đích, windows24h×30ngày, >=7fullwindows mới có median/ratio, unknown không thành0; không tạo rule người nhận gian lận.
- Advisory trace dùng bounded executor tối đa 2 worker, queue 256, `AbortPolicy` được catch để tăng dropped metric; không phải `DiscardPolicy`. Write có transaction REQUIRES_NEW; V40 thêm warning_level/decision_source/classifier_red_threshold. V39 lưu draft reference trên transfer; staff query qua projection terminal khớp chính xác customer/draft/source/destination/amount/currency/purpose; nếu nhiều transfer cùng khớp thì không gán reference. Không chờ UPDATE trace đồng bộ trong POST chuyển tiền.
- Recovery scheduler **mặc định tắt**. Khi bật: ready event + fixed delay 60 giây, PENDING tối thiểu 5 phút, lease 2 phút, cửa sổ retry 15 phút, tối đa 5 lần, batch 100. Không suy việc khai báo `app.jobs.reconciliation-*` là worker đã chạy.
- SMS và outbox worker mặc định tắt. Local Compose không cấu hình `sns-bridge`, không có built-in email/inbox production. Gửi OTP cần gateway/contact thật của môi trường; simulator/QA không chứng minh SMS bên ngoài.
- Retention: tối thiểu 5 năm, copy archive audit từ 4 năm; purge tắt, không xóa audit gốc. Bất kỳ hold ACTIVE nào chặn toàn bộ archive. Storage/job chỉ bật khi có property tương ứng, private directory và hai khóa 256-bit độc lập. Không có S3 archive adapter/KMS tự động trong code.

## API, DB và công nghệ

- [OpenAPI](api-inventory.md): 3.1.0 / contract 1.9.0, 53 operations, 48 ErrorCode, base `/api/v1`. v2 là thiết kế FE/mock, không phải backend route tại mốc này.
- [Database](database-inventory.md): canonical Flyway V1–V40, 37 bảng + 5 view, role migrator/runtime riêng. Schema Hibernate validate, không ddl-auto update/create.
- Java 21, Gradle wrapper 8.14.3, Boot 4.1.3, Springdoc 3.1.1, BC 1.87; BOM quản lý các version không pin riêng. HTTP giữ Jackson2 qua module compatibility chính thức, strict unknown-field; audit canonical giữ nguyên. Không tự chuyển HTTP sang Jackson3 chỉ vì dependency tree chứa Jackson3.

## Triển khai và bằng chứng

CI chạy backend clean check + Docker build và FE check theo path filter. CD chạy độc lập khi push main/audit-E2E hoặc workflow_dispatch: build SPA mock tắt → S3/CloudFront; build image → ECR; SSH deploy EC2 chỉ khi EC2_SSH_PRIVATE_KEY khác rỗng; bước deploy kiểm EC2_HOST/EC2_USER/EC2_SSH_KNOWN_HOSTS/EC2_DEPLOY_PATH rồi mới SSH. Workflow không có `needs: CI`, không tự chứng minh bản deploy đã qua CI. RDS/SNS bridge và AWS metrics được ghi nhận trong README/artifact cloud; repo không có IaC tái tạo toàn bộ cloud hoặc source của bridge. Không biến thiết kế App Runner, SSM, Secrets Manager, Nginx/VPS tự quản thành hạ tầng đã triển khai.

Lịch sử GO-LIVE 05/12 ghi 2520 test backend pass trên baseline của lần đó; các thay đổi advisory sau đó dùng V34–V40. Không áp số 2520 hay kết quả load cũ cho mọi commit mới. k6 mới ở main ghi 634 GET 200 và 123 POST bị 4xx/429, không có POST 2xx; mẫu này không chứng minh D5 luồng tiền 20 RPS × 10 phút hoặc invariant DB. Xem [kế hoạch test hiện hành](../docs-common/09.%20Test%20plan.md) và [evidence mốc cuối](evidence/run-02.md).

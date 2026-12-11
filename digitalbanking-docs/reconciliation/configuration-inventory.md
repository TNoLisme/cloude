# Cấu hình theo source

> Sinh từ source main `9c52b055`, ngày 12/12/2026. Nguồn: [application.yml](../../digitalbanking-backend/src/main/resources/application.yml).
> Tái tạo: `python3 digitalbanking-docs/reconciliation/generate_inventories.py`; kiểm tra: thêm `--check`.

Giá trị là mặc định khai báo, không phải giá trị đang chạy trên cloud. Secret mặc định rỗng phải được cấp từ môi trường. Không đưa giá trị secret triển khai vào inventory. Compose chỉ truyền những biến được liệt kê trong `environment`; biến có trong application.yml chưa chắc đã được Compose forward. `app.jobs.*` là cấu hình khai báo, chỉ coi job đã hoạt động khi có bean/scheduler tương ứng.

## application.yml

| Property | Biến môi trường | Mặc định/khai báo |
|---|---|---|
| `spring.main.banner-mode` | — | false |
| `spring.application.name` | — | "digital-banking-backend" |
| `spring.profiles.default` | — | "local" |
| `spring.datasource.url` | `DB_HOST`, `DB_PORT`, `DB_NAME` | "jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:digital_banking}?currentSchema=banking" |
| `spring.datasource.username` | `DB_APP_USER` | "${DB_APP_USER:banking_app}" |
| `spring.datasource.password` | `DB_APP_PASSWORD` | (secret; xem tên biến, không sao chép giá trị) |
| `spring.datasource.hikari.pool-name` | — | "BankingHikariPool" |
| `spring.datasource.hikari.maximum-pool-size` | `DB_POOL_MAX_SIZE` | "${DB_POOL_MAX_SIZE:20}" |
| `spring.datasource.hikari.minimum-idle` | `DB_POOL_MIN_IDLE` | "${DB_POOL_MIN_IDLE:5}" |
| `spring.datasource.hikari.connection-timeout` | — | 3000 |
| `spring.datasource.hikari.validation-timeout` | — | 1000 |
| `spring.datasource.hikari.max-lifetime` | — | 1800000 |
| `spring.datasource.hikari.auto-commit` | — | false |
| `spring.datasource.hikari.leak-detection-threshold` | — | 10000 |
| `spring.jpa.open-in-view` | — | false |
| `spring.jpa.hibernate.ddl-auto` | — | "validate" |
| `spring.jpa.properties.hibernate.default_schema` | — | "banking" |
| `spring.jpa.properties.hibernate.jdbc.time_zone` | — | "UTC" |
| `spring.flyway.enabled` | — | true |
| `spring.flyway.url` | `DB_HOST`, `DB_PORT`, `DB_NAME` | "jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:digital_banking}?currentSchema=banking" |
| `spring.flyway.schemas` | — | "banking" |
| `spring.flyway.default-schema` | — | "banking" |
| `spring.flyway.user` | `DB_MIGRATION_USER` | "${DB_MIGRATION_USER:banking_migrator}" |
| `spring.flyway.password` | `DB_MIGRATION_PASSWORD` | (secret; xem tên biến, không sao chép giá trị) |
| `spring.flyway.locations` | — | "classpath:db/migration" |
| `spring.flyway.validate-on-migrate` | — | true |
| `spring.flyway.out-of-order` | — | false |
| `spring.http.converters.preferred-json-mapper` | — | "jackson2" |
| `spring.jackson2.deserialization.fail-on-unknown-properties` | — | true |
| `spring.jackson2.serialization.write-dates-as-timestamps` | — | false |
| `server.port` | `SERVER_PORT` | "${SERVER_PORT:8080}" |
| `server.shutdown` | — | "graceful" |
| `server.forward-headers-strategy` | — | "none" |
| `logging.environment` | `APP_ENVIRONMENT` | "${APP_ENVIRONMENT:${spring.profiles.active:local}}" |
| `management.metrics.distribution.percentiles-histogram.http.server.requests` | — | true |
| `management.endpoints.web.base-path` | — | "/actuator" |
| `management.endpoints.web.exposure.include` | — | "health,info,prometheus,metrics" |
| `management.endpoint.health.show-components` | — | "never" |
| `management.endpoint.health.show-details` | — | "never" |
| `management.endpoint.health.probes.enabled` | — | true |
| `springdoc.api-docs.enabled` | — | false |
| `springdoc.swagger-ui.enabled` | — | false |
| `info.app.version` | `APP_VERSION` | "${APP_VERSION:dev}" |
| `app.recipient.enabled` | `APP_RECIPIENT_ENABLED` | "${APP_RECIPIENT_ENABLED:true}" |
| `app.recipient.resolve-per-user-per-minute` | `APP_RECIPIENT_RESOLVE_PER_USER_PER_MINUTE` | "${APP_RECIPIENT_RESOLVE_PER_USER_PER_MINUTE:10}" |
| `app.recipient.resolve-per-ip-per-minute` | `APP_RECIPIENT_RESOLVE_PER_IP_PER_MINUTE` | "${APP_RECIPIENT_RESOLVE_PER_IP_PER_MINUTE:30}" |
| `app.timezone` | `APP_TIMEZONE` | "${APP_TIMEZONE:Asia/Ho_Chi_Minh}" |
| `app.identity.fido.enabled` | `APP_FIDO_ENABLED` | "${APP_FIDO_ENABLED:false}" |
| `app.identity.fido.rp-id` | `APP_FIDO_RP_ID` | "${APP_FIDO_RP_ID:}" |
| `app.identity.fido.allowed-origins` | `APP_FIDO_ALLOWED_ORIGINS` | "${APP_FIDO_ALLOWED_ORIGINS:}" |
| `app.identity.fido.challenge-ttl` | `APP_FIDO_CHALLENGE_TTL` | "${APP_FIDO_CHALLENGE_TTL:PT30S}" |
| `app.crypto.aes-key-id` | `APP_PII_AES_KEY_ID` | "${APP_PII_AES_KEY_ID:k-v1}" |
| `app.crypto.aes-key-base64` | `APP_PII_AES_KEY_BASE64` | (secret; xem tên biến, không sao chép giá trị) |
| `app.crypto.hmac-key-base64` | `APP_HMAC_KEY_BASE64` | (secret; xem tên biến, không sao chép giá trị) |
| `app.crypto.previous-keys` | — | [] |
| `app.security.cookie.name` | — | "DB_SESSION" |
| `app.security.cookie.secure` | `APP_COOKIE_SECURE` | "${APP_COOKIE_SECURE:false}" |
| `app.security.cookie.same-site` | — | "Strict" |
| `app.security.cookie.path` | — | "/" |
| `app.security.cookie.max-age-seconds` | — | 28800 |
| `app.security.cors-allowed-origins` | `APP_CORS_ALLOWED_ORIGINS` | "${APP_CORS_ALLOWED_ORIGINS:http://localhost:5173}" |
| `app.security.session.idle-timeout-minutes` | — | 15 |
| `app.security.session.absolute-timeout-hours` | — | 8 |
| `app.security.lockout.max-failed-attempts` | `APP_LOCKOUT_MAX_FAILED_ATTEMPTS` | "${APP_LOCKOUT_MAX_FAILED_ATTEMPTS:5}" |
| `app.security.lockout.lock-duration-minutes` | `APP_LOCKOUT_DURATION_MINUTES` | "${APP_LOCKOUT_DURATION_MINUTES:10}" |
| `app.security.lockout.max-locks-in-window` | `APP_LOCKOUT_MAX_LOCKS_IN_WINDOW` | "${APP_LOCKOUT_MAX_LOCKS_IN_WINDOW:3}" |
| `app.security.lockout.lock-window-hours` | `APP_LOCKOUT_WINDOW_HOURS` | "${APP_LOCKOUT_WINDOW_HOURS:24}" |
| `app.security.otp.ttl-seconds` | — | 300 |
| `app.security.otp.recovery-ttl-seconds` | — | 120 |
| `app.security.otp.max-verify-attempts` | — | 5 |
| `app.security.otp.resend-cooldown-seconds` | — | 60 |
| `app.security.otp.max-resend-count` | — | 3 |
| `app.security.http.max-request-body-bytes` | `APP_MAX_REQUEST_BODY_BYTES` | "${APP_MAX_REQUEST_BODY_BYTES:65536}" |
| `app.security.http.max-rate-limit-buckets` | `APP_MAX_RATE_LIMIT_BUCKETS` | "${APP_MAX_RATE_LIMIT_BUCKETS:10000}" |
| `app.security.rate-limit.login-per-ip-per-minute` | `APP_LOGIN_PER_IP_PER_MINUTE` | "${APP_LOGIN_PER_IP_PER_MINUTE:10}" |
| `app.security.rate-limit.login-per-username-per-minute` | `APP_LOGIN_PER_USERNAME_PER_MINUTE` | "${APP_LOGIN_PER_USERNAME_PER_MINUTE:10}" |
| `app.security.rate-limit.step-up-per-user-per-5-minutes` | `APP_STEP_UP_PER_USER_PER_5_MINUTES` | "${APP_STEP_UP_PER_USER_PER_5_MINUTES:10}" |
| `app.security.rate-limit.otp-verify-per-user-per-minute` | `APP_OTP_VERIFY_PER_USER_PER_MINUTE` | "${APP_OTP_VERIFY_PER_USER_PER_MINUTE:20}" |
| `app.security.rate-limit.transfer-per-customer-per-minute` | `APP_TRANSFER_RATE_LIMIT_PER_CUSTOMER_PER_MINUTE` | "${APP_TRANSFER_RATE_LIMIT_PER_CUSTOMER_PER_MINUTE:30}" |
| `app.security.rate-limit.audit-export-per-user-per-hour` | `APP_AUDIT_EXPORT_PER_USER_PER_HOUR` | "${APP_AUDIT_EXPORT_PER_USER_PER_HOUR:5}" |
| `app.security.rate-limit.read-per-user-per-minute` | `APP_GLOBAL_API_PER_SUBJECT_PER_MINUTE` | "${APP_GLOBAL_API_PER_SUBJECT_PER_MINUTE:120}" |
| `app.security.step-up.single-amount-vnd` | — | 10000000 |
| `app.security.step-up.daily-amount-vnd` | — | 20000000 |
| `app.transfer.enabled` | `APP_TRANSFER_ENABLED` | "${APP_TRANSFER_ENABLED:true}" |
| `app.transfer.advisory.enabled` | `APP_TRANSFER_ADVISORY_ENABLED` | "${APP_TRANSFER_ADVISORY_ENABLED:false}" |
| `app.transfer.advisory.budget-millis` | `APP_TRANSFER_ADVISORY_BUDGET_MILLIS` | "${APP_TRANSFER_ADVISORY_BUDGET_MILLIS:4500}" |
| `app.transfer.advisory.system-one.enabled` | `APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED` | "${APP_TRANSFER_ADVISORY_SYSTEM_ONE_ENABLED:false}" |
| `app.transfer.advisory.system-one.base-url` | `APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL` | "${APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL:}" |
| `app.transfer.advisory.system-one.api-key` | `APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY` | (secret; xem tên biến, không sao chép giá trị) |
| `app.transfer.advisory.system-one.model` | `APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL` | "${APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL:}" |
| `app.transfer.advisory.system-one.fallback-models` | `APP_TRANSFER_ADVISORY_SYSTEM_ONE_FALLBACK_MODELS` | "${APP_TRANSFER_ADVISORY_SYSTEM_ONE_FALLBACK_MODELS:}" |
| `app.transfer.advisory.system-one.timeout-seconds` | `APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS` | "${APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS:4}" |
| `app.transfer.recovery.enabled` | `APP_TRANSFER_RECOVERY_ENABLED` | "${APP_TRANSFER_RECOVERY_ENABLED:false}" |
| `app.transfer.min-amount-vnd` | — | 2000 |
| `app.transfer.max-amount-vnd` | — | 10000000 |
| `app.transfer.pin-otp-threshold-vnd` | — | 5000000 |
| `app.transfer.daily-cap-vnd` | — | 50000000 |
| `app.transfer.idempotency-ttl-hours` | — | 24 |
| `app.transfer.t2-lock-timeout-ms` | — | 2000 |
| `app.transfer.t2-statement-timeout-ms` | — | 5000 |
| `app.transfer.fraud-eval-timeout-ms` | — | 1000 |
| `app.limit.policy.max-per-transaction` | `APP_LIMIT_POLICY_MAX_PER_TRANSACTION` | "${APP_LIMIT_POLICY_MAX_PER_TRANSACTION:}" |
| `app.limit.policy.max-daily` | `APP_LIMIT_POLICY_MAX_DAILY` | "${APP_LIMIT_POLICY_MAX_DAILY:}" |
| `app.notification.sms.enabled` | `APP_NOTIFICATION_SMS_ENABLED` | "${APP_NOTIFICATION_SMS_ENABLED:false}" |
| `app.notification.sms.endpoint` | `APP_NOTIFICATION_SMS_ENDPOINT` | "${APP_NOTIFICATION_SMS_ENDPOINT:}" |
| `app.notification.worker.enabled` | `APP_NOTIFICATION_WORKER_ENABLED` | "${APP_NOTIFICATION_WORKER_ENABLED:false}" |
| `app.fraud.velocity-count` | — | 3 |
| `app.fraud.velocity-window-seconds` | — | 120 |
| `app.fraud.warning-ttl-minutes` | — | 15 |
| `app.fraud.review-timeout-minutes` | — | 30 |
| `app.jobs.reconciliation-on-startup` | — | true |
| `app.jobs.reconciliation-interval-ms` | — | 60000 |
| `app.jobs.reconciliation-pending-age-seconds` | — | 300 |
| `app.jobs.outbox-poll-interval-ms` | — | 2000 |
| `app.jobs.outbox-batch-size` | — | 50 |
| `app.jobs.outbox-lease-seconds` | — | 30 |
| `app.jobs.audit-verify-incremental-cron` | — | "0 */15 * * * *" |
| `app.jobs.audit-verify-full-cron` | — | "0 0 2 * * *" |
| `app.jobs.retention-cleanup-cron` | — | "0 0 3 * * *" |
| `app.admin.idempotency-ttl-hours` | `APP_ADMIN_IDEMPOTENCY_TTL_HOURS` | "${APP_ADMIN_IDEMPOTENCY_TTL_HOURS:24}" |
| `app.admin.idempotency-purge-batch-size` | `APP_ADMIN_IDEMPOTENCY_PURGE_BATCH_SIZE` | "${APP_ADMIN_IDEMPOTENCY_PURGE_BATCH_SIZE:500}" |
| `app.admin.ops.enabled` | `APP_ADMIN_OPS_ENABLED` | "${APP_ADMIN_OPS_ENABLED:true}" |
| `app.admin.ops.stuck-after` | `APP_ADMIN_OPS_STUCK_AFTER` | "${APP_ADMIN_OPS_STUCK_AFTER:PT30M}" |
| `app.admin.ops.attempt-window` | `APP_ADMIN_OPS_ATTEMPT_WINDOW` | "${APP_ADMIN_OPS_ATTEMPT_WINDOW:PT1H}" |
| `app.admin.ops.max-failed-attempts` | `APP_ADMIN_OPS_MAX_FAILED_ATTEMPTS` | "${APP_ADMIN_OPS_MAX_FAILED_ATTEMPTS:5}" |
| `app.admin.ops.sweep-delay` | `APP_ADMIN_OPS_SWEEP_DELAY` | "${APP_ADMIN_OPS_SWEEP_DELAY:PT5M}" |
| `app.admin.ops.sweep-initial-delay` | `APP_ADMIN_OPS_SWEEP_INITIAL_DELAY` | "${APP_ADMIN_OPS_SWEEP_INITIAL_DELAY:PT1M}" |

## application-local.yml

| Property | Biến môi trường | Mặc định/khai báo |
|---|---|---|
| `spring.config.activate.on-profile` | — | "local" |
| `spring.datasource.url` | `DB_HOST`, `DB_PORT`, `DB_NAME` | "jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:digital_banking}?currentSchema=banking" |
| `spring.datasource.username` | `DB_APP_USER` | "${DB_APP_USER:banking_app}" |
| `spring.datasource.password` | `DB_APP_PASSWORD` | (secret; xem tên biến, không sao chép giá trị) |
| `spring.flyway.url` | `DB_HOST`, `DB_PORT`, `DB_NAME` | "jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:digital_banking}?currentSchema=banking" |
| `spring.flyway.user` | `DB_MIGRATION_USER` | "${DB_MIGRATION_USER:banking_migrator}" |
| `spring.flyway.password` | `DB_MIGRATION_PASSWORD` | (secret; xem tên biến, không sao chép giá trị) |
| `springdoc.paths-to-match` | — | "/api/v1/**" |
| `springdoc.api-docs.enabled` | — | true |
| `springdoc.api-docs.path` | — | "/v3/runtime-api-docs" |
| `springdoc.swagger-ui.enabled` | — | true |
| `springdoc.swagger-ui.url` | — | "/v3/api-docs" |
| `springdoc.swagger-ui.disable-swagger-default-url` | — | true |
| `app.crypto.aes-key-base64` | `APP_PII_AES_KEY_BASE64` | (secret; xem tên biến, không sao chép giá trị) |
| `app.crypto.hmac-key-base64` | `APP_HMAC_KEY_BASE64` | (secret; xem tên biến, không sao chép giá trị) |

## application-demo.yml

| Property | Biến môi trường | Mặc định/khai báo |
|---|---|---|
| `logging.environment` | `APP_ENVIRONMENT` | "${APP_ENVIRONMENT:demo}" |
| `app.security.cookie.secure` | — | true |
| `app.security.cors-allowed-origins` | `APP_CORS_ALLOWED_ORIGINS` | "${APP_CORS_ALLOWED_ORIGINS:}" |

## application-test.yml

| Property | Biến môi trường | Mặc định/khai báo |
|---|---|---|
| `spring.config.activate.on-profile` | — | "test" |
| `spring.datasource.hikari.maximum-pool-size` | — | 3 |
| `spring.datasource.hikari.minimum-idle` | — | 0 |
| `spring.flyway.clean-disabled` | — | false |
| `app.transfer.enabled` | — | false |
| `app.crypto.aes-key-base64` | — | (secret; xem tên biến, không sao chép giá trị) |
| `app.crypto.hmac-key-base64` | — | (secret; xem tên biến, không sao chép giá trị) |
| `logging.environment` | — | "test" |

## Property kích hoạt trực tiếp trong Java

Bao gồm module flag và archive, có thể không xuất hiện trong application.yml. Giá trị `matchIfMissing=true` chỉ áp dụng điều kiện ghi tại bean đó.

| Source | Điều kiện/property |
|---|---|
| [AccountController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AccountController.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminCustomerAccountsController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AdminCustomerAccountsController.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/AccountJpaRepository.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountSecurityLogAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/AccountSecurityLogAuditAdapter.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [CommonAccountNumberProtectionAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/CommonAccountNumberProtectionAdapter.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcAccountBalanceAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JdbcAccountBalanceAdapter.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcAccountLockAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JdbcAccountLockAdapter.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcAccountStatusStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JdbcAccountStatusStore.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcAccountTransferEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JdbcAccountTransferEvidence.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaAccountReader.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JpaAccountReader.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountAccessService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountAccessService.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountBalanceService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountBalanceService.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountLockService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountLockService.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountQueryService.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountStatusService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountStatusService.java) | `name = "app.account.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountStatusAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/AccountStatusAdminController.java) | `name = { "app.admin.enabled", "app.identity.enabled", "app.audit.enabled", "app.account.enabled" }, havingValue = "true", matchIfMissing = true` |
| [AdminApprovalRecoveryJob.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/AdminApprovalRecoveryJob.java) | `name = {"app.admin.enabled", "app.admin.ops.enabled"}, havingValue = "true", matchIfMissing = true` |
| [AdminIdempotencyPurgeJob.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/AdminIdempotencyPurgeJob.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [ApprovalAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/ApprovalAdminController.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [LimitAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/LimitAdminController.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [RetentionAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/RetentionAdminController.java) | `name = {"app.admin.enabled", "app.identity.enabled", "app.audit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [RoleAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/RoleAdminController.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [AdminPayloadJsonCodec.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/AdminPayloadJsonCodec.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [ApprovalRequestJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/ApprovalRequestJpaRepository.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [DurableAdminAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/DurableAdminAuditAdapter.java) | `name = {"app.admin.enabled", "app.audit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [JdbcAdminIdempotencyStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/JdbcAdminIdempotencyStore.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaApprovalRequestReader.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/JpaApprovalRequestReader.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaApprovalRequestStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/JpaApprovalRequestStore.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AccountStatusProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AccountStatusProposalService.java) | `name = { "app.admin.enabled", "app.identity.enabled", "app.audit.enabled", "app.account.enabled" }, havingValue = "true", matchIfMissing = true` |
| [AdminApprovalView.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AdminApprovalView.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [AdminAuthorization.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AdminAuthorization.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminIdempotencyService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AdminIdempotencyService.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminRequestHasher.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AdminRequestHasher.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [ApprovalDecisionService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalDecisionService.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [ApprovalProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalProposalService.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [ApprovalReadAuthorization.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalReadAuthorization.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [ApprovalStepUpService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalStepUpService.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [RetentionHoldProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/RetentionHoldProposalService.java) | `name = {"app.admin.enabled", "app.identity.enabled", "app.audit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [AdminApprovalAttemptRecorder.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ops/AdminApprovalAttemptRecorder.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminApprovalMetrics.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ops/AdminApprovalMetrics.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminApprovalRecoveryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ops/AdminApprovalRecoveryService.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminOpsProperties.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ops/AdminOpsProperties.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminWorkflowLog.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ops/AdminWorkflowLog.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [ApprovalQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/query/ApprovalQueryService.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AdminProposalStepUpBinding.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/stepup/AdminProposalStepUpBinding.java) | `name = {"app.admin.enabled", "app.identity.enabled"}, havingValue = "true", matchIfMissing = true` |
| [ApprovalStepUpBinding.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/stepup/ApprovalStepUpBinding.java) | `name = "app.admin.enabled", havingValue = "true", matchIfMissing = true` |
| [AccessDeniedAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AccessDeniedAuditAdapter.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [AuditController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [ReadAccessDeniedAuditListener.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/ReadAccessDeniedAuditListener.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [RetentionArchiveJob.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/RetentionArchiveJob.java) | `name = "app.audit.retention.archive.job-enabled", havingValue = "true"` |
| [RetentionController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/RetentionController.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [AuditJdbcWriter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/AuditJdbcWriter.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [AuditQueryJdbcStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/AuditQueryJdbcStore.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [EncryptedFileArchiveStorage.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/EncryptedFileArchiveStorage.java) | `name = "app.audit.retention.archive.enabled", havingValue = "true"` |
| [EncryptedFileArchiveStorage.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/EncryptedFileArchiveStorage.java) | `${app.audit.retention.archive.directory}` |
| [EncryptedFileArchiveStorage.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/EncryptedFileArchiveStorage.java) | `${app.audit.retention.archive.encryption-key}` |
| [EncryptedFileArchiveStorage.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/EncryptedFileArchiveStorage.java) | `${app.audit.retention.archive.signing-key}` |
| [EncryptedFileArchiveStorage.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/EncryptedFileArchiveStorage.java) | `${app.audit.retention.archive.encryption-key-id}` |
| [EncryptedFileArchiveStorage.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/EncryptedFileArchiveStorage.java) | `${app.audit.retention.archive.signing-key-id}` |
| [JdbcAuditWriter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/JdbcAuditWriter.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcRetentionStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/JdbcRetentionStore.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcTransferAuditEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/JdbcTransferAuditEvidence.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [AuditModuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditModuleService.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [AuditQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditQueryService.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [AuditRecorder.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditRecorder.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [RetentionArchiveService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/RetentionArchiveService.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [RetentionHoldService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/RetentionHoldService.java) | `name = "app.audit.enabled", havingValue = "true", matchIfMissing = true` |
| [TransferCompositionConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/bootstrap/TransferCompositionConfiguration.java) | `name = "app.transfer.enabled", havingValue = "true", matchIfMissing = true` |
| [HealthController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/common/config/HealthController.java) | `${info.app.version:dev}` |
| [CustomerAdminDetailController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerAdminDetailController.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerLifecycleController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerLifecycleController.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerNationalIdController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerNationalIdController.java) | `name = {"app.customer.enabled", "app.audit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [CustomerProfileController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerProfileController.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/out/CustomerJpaRepository.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcCustomerDeliveryContact.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/out/JdbcCustomerDeliveryContact.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcCustomerNationalIdStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/out/JdbcCustomerNationalIdStore.java) | `name = {"app.customer.enabled", "app.audit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [JpaCustomerIdentityReader.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/out/JpaCustomerIdentityReader.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaCustomerProfileStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/out/JpaCustomerProfileStore.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerLifecycleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerLifecycleService.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerNationalIdService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerNationalIdService.java) | `name = {"app.customer.enabled", "app.audit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [CustomerPiiService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerPiiService.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerProfileService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerProfileService.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerQueryService.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [CustomerRecipientNameService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerRecipientNameService.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [StaffCustomerDetailService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/StaffCustomerDetailService.java) | `name = "app.customer.enabled", havingValue = "true", matchIfMissing = true` |
| [AdvisoryAssessmentController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/AdvisoryAssessmentController.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [FraudFlagController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java) | `name = {"app.fraud.enabled", "app.audit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [FraudFlagHttpQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/FraudFlagHttpQuery.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [FraudJdbcRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/FraudJdbcRepository.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcAdvisoryAssessmentRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcAdvisoryAssessmentRepository.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcAdvisoryThresholdQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcAdvisoryThresholdQuery.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcFraudEvaluation.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcFraudEvaluation.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcFraudFlagSummaryQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcFraudFlagSummaryQuery.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [FraudReviewService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/application/FraudReviewService.java) | `name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true` |
| [FraudAdvisoryConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/config/FraudAdvisoryConfiguration.java) | `name = "app.transfer.advisory.enabled", havingValue = "true"` |
| [AuthController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/AuthController.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [FidoController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/FidoController.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [OtpRecoveryJob.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/OtpRecoveryJob.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [PasscodeController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/PasscodeController.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [StaffDirectoryController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/StaffDirectoryController.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [StepUpVerificationController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/StepUpVerificationController.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [TrustedDeviceController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/TrustedDeviceController.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [Argon2PasswordHasher.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/Argon2PasswordHasher.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [AuthorityJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/AuthorityJpaRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [FidoCeremonyJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/FidoCeremonyJpaRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [FidoDeviceJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/FidoDeviceJpaRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [IdentitySessionAuthenticator.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/IdentitySessionAuthenticator.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcChallengeRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JdbcChallengeRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcDeviceRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JdbcDeviceRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcSessionRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JdbcSessionRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcStaffDirectoryStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JdbcStaffDirectoryStore.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcTrustedDeviceStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JdbcTrustedDeviceStore.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcUserAccountRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JdbcUserAccountRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaAuthorityReader.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JpaAuthorityReader.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaFidoCredentialStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JpaFidoCredentialStore.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaPasswordHistoryRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JpaPasswordHistoryRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [JpaRoleChangeStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JpaRoleChangeStore.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [PasswordHistoryJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/PasswordHistoryJpaRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [RoleChangeRoleJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/RoleChangeRoleJpaRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [RoleChangeUserJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/RoleChangeUserJpaRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [SecureRandomOtpCodeGenerator.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/SecureRandomOtpCodeGenerator.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [UserCredentialJpaRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/UserCredentialJpaRepository.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [YubicoFidoAssertionVerifier.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/YubicoFidoAssertionVerifier.java) | `name = "app.identity.fido.enabled", havingValue = "true"` |
| [YubicoFidoRegistrationVerifier.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/YubicoFidoRegistrationVerifier.java) | `name = "app.identity.fido.enabled", havingValue = "true"` |
| [FidoLoginService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/FidoLoginService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [IdentityRoleCommandService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/IdentityRoleCommandService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [IdentityUserQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/IdentityUserQueryService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [LoginSessionService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/LoginSessionService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [LogoutService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/LogoutService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [OtpChallengeService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/OtpChallengeService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [OtpDispatchService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/OtpDispatchService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [OtpExpiryRecoveryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/OtpExpiryRecoveryService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [PasscodeLoginService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/PasscodeLoginService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [PasswordHistoryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/PasswordHistoryService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [PasswordLoginService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/PasswordLoginService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [SessionCustomerBinding.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/SessionCustomerBinding.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [SessionViewService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/SessionViewService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [StaffDirectoryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/StaffDirectoryService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [TrustedDeviceService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/TrustedDeviceService.java) | `name = "app.identity.enabled", havingValue = "true", matchIfMissing = true` |
| [DefaultLimitBackfillJob.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/in/DefaultLimitBackfillJob.java) | `name = {"app.limit.enabled", "app.limit.default-backfill.enabled"}, havingValue = "true"` |
| [DefaultLimitController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/in/DefaultLimitController.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitCustomerController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/in/LimitCustomerController.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcLimitConfigStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/JdbcLimitConfigStore.java) | `name = {"app.limit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [JdbcLimitDefaultStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/JdbcLimitDefaultStore.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [JdbcLimitTransferStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/JdbcLimitTransferStore.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitCustomerGuard.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitCustomerGuard.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitJpaAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitJpaAdapter.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitReadAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitReadAdapter.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [DefaultLimitBackfill.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/DefaultLimitBackfill.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [DefaultLimitProvisioner.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/DefaultLimitProvisioner.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitChangeService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitChangeService.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitConfigMutationService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitConfigMutationService.java) | `name = {"app.limit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [LimitCustomerService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitCustomerService.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitEnforcementService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitEnforcementService.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitPolicy.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitPolicy.java) | `name = {"app.limit.enabled"}, havingValue = "true", matchIfMissing = true` |
| [LimitRuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitRuleService.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LimitSecurityDenialReporter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitSecurityDenialReporter.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [TransferLimitService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/TransferLimitService.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [NotificationJdbcRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/adapter/out/NotificationJdbcRepository.java) | `name = "app.notification.enabled", havingValue = "true", matchIfMissing = true` |
| [NotificationOutboxService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/application/NotificationOutboxService.java) | `name = "app.notification.enabled", havingValue = "true", matchIfMissing = true` |
| [NotificationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/configuration/NotificationConfiguration.java) | `name = "app.notification.sms.enabled", havingValue = "true"` |
| [NotificationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/configuration/NotificationConfiguration.java) | `name = {"app.notification.worker.enabled", "app.notification.sms.enabled"}, havingValue = "true"` |
| [NotificationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/configuration/NotificationConfiguration.java) | `name = {"app.notification.worker.enabled", "app.notification.sms.enabled"}, havingValue = "true"` |
| [NotificationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/configuration/NotificationConfiguration.java) | `${app.notification.sms.endpoint}` |
| [RecipientResolveController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/adapter/in/RecipientResolveController.java) | `name = {"app.customer.enabled", "app.account.enabled", "app.recipient.enabled"}, havingValue = "true", matchIfMissing = true` |
| [PostgresRecipientQuota.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/adapter/out/PostgresRecipientQuota.java) | `name = {"app.customer.enabled", "app.account.enabled", "app.recipient.enabled"}, havingValue = "true", matchIfMissing = true` |
| [PostgresRecipientQuota.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/adapter/out/PostgresRecipientQuota.java) | `${app.recipient.resolve-per-user-per-minute:10}` |
| [PostgresRecipientQuota.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/adapter/out/PostgresRecipientQuota.java) | `${app.recipient.resolve-per-ip-per-minute:30}` |
| [RecipientResolveService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/application/RecipientResolveService.java) | `name = {"app.customer.enabled", "app.account.enabled", "app.recipient.enabled"}, havingValue = "true", matchIfMissing = true` |
| [TransferLimitAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/limit/TransferLimitAdapter.java) | `name = "app.limit.enabled", havingValue = "true", matchIfMissing = true` |
| [LocalQaSeed.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaSeed.java) | `name = "app.qa.seed", havingValue = "true"` |
| [LocalQaSeed.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaSeed.java) | `${app.qa.advisory-demo:false}` |
| [LocalQaSeed.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaSeed.java) | `${app.qa.advisory-third-customer:false}` |
| [LocalQaSeed.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaSeed.java) | `${app.qa.advisory-history-fixture:false}` |
| [LocalQaSeed.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaSeed.java) | `${APP_QA_PASSWORD:}` |
| [TransferRecoveryJobConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/recovery/TransferRecoveryJobConfiguration.java) | `name = "app.transfer.recovery.enabled", havingValue = "true"` |
| [TransferAdvisoryConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferAdvisoryConfiguration.java) | `name = "app.transfer.advisory.enabled", havingValue = "true"` |
| [TransferRuntimeConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRuntimeConfiguration.java) | `name = "app.transfer.enabled", havingValue = "true", matchIfMissing = true` |

## Biến được Compose local truyền vào backend

`SPRING_PROFILES_ACTIVE`, `SERVER_PORT`, `APP_TIMEZONE`, `APP_LOCKOUT_MAX_FAILED_ATTEMPTS`, `APP_LOCKOUT_DURATION_MINUTES`, `APP_LOCKOUT_MAX_LOCKS_IN_WINDOW`, `APP_LOCKOUT_WINDOW_HOURS`, `APP_TRANSFER_RATE_LIMIT_PER_CUSTOMER_PER_MINUTE`, `APP_MAX_REQUEST_BODY_BYTES`, `APP_MAX_RATE_LIMIT_BUCKETS`, `APP_LOGIN_PER_IP_PER_MINUTE`, `APP_LOGIN_PER_USERNAME_PER_MINUTE`, `APP_STEP_UP_PER_USER_PER_5_MINUTES`, `APP_OTP_VERIFY_PER_USER_PER_MINUTE`, `APP_AUDIT_EXPORT_PER_USER_PER_HOUR`, `APP_GLOBAL_API_PER_SUBJECT_PER_MINUTE`, `APP_ENVIRONMENT`, `APP_VERSION`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_APP_USER`, `DB_APP_PASSWORD`, `DB_MIGRATION_USER`, `DB_MIGRATION_PASSWORD`, `DB_POOL_MAX_SIZE`, `DB_POOL_MIN_IDLE`, `APP_PII_AES_KEY_ID`, `APP_PII_AES_KEY_BASE64`, `APP_HMAC_KEY_BASE64`, `APP_COOKIE_SECURE`, `APP_CORS_ALLOWED_ORIGINS`, `APP_TRANSFER_ENABLED`, `APP_LIMIT_POLICY_MAX_PER_TRANSACTION`, `APP_LIMIT_POLICY_MAX_DAILY`, `APP_RECIPIENT_ENABLED`, `APP_RECIPIENT_RESOLVE_PER_USER_PER_MINUTE`, `APP_RECIPIENT_RESOLVE_PER_IP_PER_MINUTE`, `APP_TRANSFER_RECOVERY_ENABLED`, `APP_TRANSFER_ADVISORY_BUDGET_MILLIS`, `APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS`, `APP_NOTIFICATION_SMS_ENABLED`, `APP_NOTIFICATION_SMS_ENDPOINT`, `APP_NOTIFICATION_WORKER_ENABLED`, `APP_FIDO_ENABLED`, `APP_FIDO_RP_ID`, `APP_FIDO_ALLOWED_ORIGINS`, `APP_FIDO_CHALLENGE_TTL`.

Compose local forward budget/timeout; enable/URL/key/model/scenario cần override Compose có `environment` tương ứng hoặc chạy JAR với cấu hình môi trường. Không chỉ thêm biến vào shell/.env rồi suy rằng nó đã vào container.

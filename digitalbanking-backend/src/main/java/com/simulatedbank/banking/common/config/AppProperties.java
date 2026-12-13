package com.simulatedbank.banking.common.config;

import java.math.BigDecimal;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Max;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

@ConfigurationProperties(prefix = "app")
@Validated
public record AppProperties(
        @DefaultValue("Asia/Ho_Chi_Minh") String timezone,
        @DefaultValue Crypto crypto,
        @DefaultValue @Valid Security security,
        @DefaultValue Transfer transfer,
        @DefaultValue Fraud fraud,
        @DefaultValue Jobs jobs,
        @DefaultValue @Valid Admin admin
) {

    /**
     * Admin-owned operational settings. Idempotency TTL inherits the canonical 24h proposed by
     * 04 §9.6/07 §3.7 (BRL-013/OI-001); it is not a new business retention period.
     */
    public record Admin(
            @DefaultValue("24") @Positive int idempotencyTtlHours,
            @DefaultValue("500") @Positive @Max(10_000) int idempotencyPurgeBatchSize
    ) {
    }

    public record Crypto(
            @DefaultValue("k-v1") String aesKeyId,
            String aesKeyBase64,
            String hmacKeyBase64,
            @DefaultValue List<String> previousKeys
    ) {
        @Override
        public String toString() {
            return "Crypto[redacted]";
        }
    }

    public record Security(
            @DefaultValue Cookie cookie,
            @DefaultValue("http://localhost:5173") List<String> corsAllowedOrigins,
            @DefaultValue Session session,
            @DefaultValue @Valid Lockout lockout,
            @DefaultValue Otp otp,
            @DefaultValue @Valid RateLimit rateLimit,
            @DefaultValue @Valid Http http,
            @DefaultValue StepUp stepUp,
            @DefaultValue @Valid TransactionPin transactionPin
    ) {
        @ConstructorBinding
        public Security {}

        public Security(Cookie cookie, List<String> corsAllowedOrigins, Session session, Lockout lockout,
                Otp otp, RateLimit rateLimit, Http http, StepUp stepUp) {
            this(cookie, corsAllowedOrigins, session, lockout, otp, rateLimit, http, stepUp,
                    new TransactionPin(false, 300, 5, 10));
        }

        public record TransactionPin(
                @DefaultValue("true") boolean enabled,
                @DefaultValue("300") @Positive int proofTtlSeconds,
                @DefaultValue("5") @Positive @Max(32767) int maxFailedAttempts,
                @DefaultValue("10") @Positive int lockDurationMinutes
        ) {
        }

        public record Cookie(
                @DefaultValue("DB_SESSION") String name,
                @DefaultValue("false") boolean secure,
                @DefaultValue("Strict") String sameSite,
                @DefaultValue("/") String path,
                @DefaultValue("28800") long maxAgeSeconds
        ) {
        }

        public record Session(
                @DefaultValue("15") int idleTimeoutMinutes,
                @DefaultValue("8") int absoluteTimeoutHours
        ) {
        }

        public record Lockout(
                @DefaultValue("5") @Positive int maxFailedAttempts,
                @DefaultValue("10") @Positive int lockDurationMinutes,
                @DefaultValue("3") @Positive int maxLocksInWindow,
                @DefaultValue("24") @Positive int lockWindowHours
        ) {
        }

        public record Otp(
                @DefaultValue("300") int ttlSeconds,
                @DefaultValue("120") int recoveryTtlSeconds,
                @DefaultValue("5") int maxVerifyAttempts,
                @DefaultValue("60") int resendCooldownSeconds,
                @DefaultValue("3") int maxResendCount
        ) {
        }

        public record Http(
                @DefaultValue("65536") @Positive @Max(2147483646) int maxRequestBodyBytes,
                @DefaultValue("10000") @Positive int maxRateLimitBuckets
        ) {
        }

        public record RateLimit(
                @DefaultValue("10") @Positive int loginPerIpPerMinute,
                @DefaultValue("10") @Positive int loginPerUsernamePerMinute,
                @DefaultValue("10") @Positive int stepUpPerUserPer5Minutes,
                @DefaultValue("20") @Positive int otpVerifyPerUserPerMinute,
                @DefaultValue("30") @Positive int transferPerCustomerPerMinute,
                @DefaultValue("5") @Positive int auditExportPerUserPerHour,
                @DefaultValue("120") @Positive int readPerUserPerMinute
        ) {
        }

        public record StepUp(
                @DefaultValue("10000000") BigDecimal singleAmountVnd,
                @DefaultValue("20000000") BigDecimal dailyAmountVnd
        ) {
        }
    }

    public record Transfer(
            @DefaultValue("2000") BigDecimal minAmountVnd,
            @DefaultValue("10000000") BigDecimal maxAmountVnd,
            @DefaultValue("5000000") BigDecimal pinOtpThresholdVnd,
            @DefaultValue("50000000") BigDecimal dailyCapVnd,
            @DefaultValue("24") int idempotencyTtlHours,
            @DefaultValue("2000") long t2LockTimeoutMs,
            @DefaultValue("5000") long t2StatementTimeoutMs,
            @DefaultValue("1000") long fraudEvalTimeoutMs,
            @DefaultValue Advisory advisory
    ) {
        /** Advisory-only pre-transfer warning. Never read by POST /transfers. */
        public record Advisory(
                @DefaultValue("false") boolean enabled,
                @DefaultValue("4500") long budgetMillis,
                @DefaultValue SystemOne systemOne
        ) {
            /**
             * External classifier. Off by default and only reachable when the advisory flag is on.
             * The API key is never logged; {@link #toString()} redacts it.
             */
            public record SystemOne(
                    @DefaultValue("false") boolean enabled,
                    @DefaultValue("") String baseUrl,
                    @DefaultValue("") String apiKey,
                    @DefaultValue("") String model,
                    @DefaultValue List<String> fallbackModels,
                    @DefaultValue("4") int timeoutSeconds
            ) {
                public SystemOne {
                    fallbackModels = fallbackModels == null ? List.of() : fallbackModels.stream()
                            .filter(fallback -> fallback != null && !fallback.isBlank())
                            .map(String::trim)
                            .toList();
                }

                @Override
                public String toString() {
                    return "SystemOne[enabled=" + enabled + ", baseUrl=" + baseUrl
                            + ", model=" + model + ", fallbackModels=" + fallbackModels
                            + ", apiKey=redacted]";
                }
            }
        }
    }

    public record Fraud(
            @DefaultValue("3") int velocityCount,
            @DefaultValue("120") int velocityWindowSeconds,
            @DefaultValue("15") int warningTtlMinutes,
            @DefaultValue("30") int reviewTimeoutMinutes
    ) {
    }

    public record Jobs(
            @DefaultValue("true") boolean reconciliationOnStartup,
            @DefaultValue("60000") long reconciliationIntervalMs,
            @DefaultValue("300") long reconciliationPendingAgeSeconds,
            @DefaultValue("2000") long outboxPollIntervalMs,
            @DefaultValue("50") int outboxBatchSize,
            @DefaultValue("30") int outboxLeaseSeconds,
            @DefaultValue("0 */15 * * * *") String auditVerifyIncrementalCron,
            @DefaultValue("0 0 2 * * *") String auditVerifyFullCron,
            @DefaultValue("0 0 3 * * *") String retentionCleanupCron
    ) {
    }
}

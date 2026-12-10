package com.simulatedbank.banking.recipient.adapter.out;

import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.recipient.application.RecipientQuota;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Atomic fixed windows shared across nodes; DB clock is authoritative. No raw subject is persisted. */
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = {"app.customer.enabled", "app.account.enabled", "app.recipient.enabled"},
        havingValue = "true", matchIfMissing = true)
@Repository
public class PostgresRecipientQuota implements RecipientQuota {
    private final JdbcTemplate jdbc;
    private final HmacService hmac;
    private final MeterRegistry metrics;
    private final int userLimit;
    private final int ipLimit;

    public PostgresRecipientQuota(JdbcTemplate jdbc, HmacService hmac, MeterRegistry metrics,
            @Value("${app.recipient.resolve-per-user-per-minute:10}") int userLimit,
            @Value("${app.recipient.resolve-per-ip-per-minute:30}") int ipLimit) {
        if (userLimit <= 0 || ipLimit <= 0) throw new IllegalArgumentException("Invalid recipient quota");
        this.jdbc = jdbc;
        this.hmac = hmac;
        this.metrics = metrics;
        this.userLimit = userLimit;
        this.ipLimit = ipLimit;
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public long acquire(String userId, String remoteAddress) {
        try {
            // Both buckets are consumed for every authorized request, including a denied lookup.
            boolean user = consume("user", userId, userLimit);
            boolean ip = consume("ip", remoteAddress, ipLimit);
            if (user && ip) return 0;
            metrics.counter("recipient.resolve.quota.denied", "group", user ? "ip" : "user").increment();
            return jdbc.queryForObject(
                    "SELECT greatest(1, ceil(60 - mod(extract(epoch from statement_timestamp()), 60)))::bigint",
                    Long.class);
        } catch (DataAccessException failure) {
            throw new BankingBusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        }
    }

    private boolean consume(String group, String subject, int limit) {
        String hash = hmac.hmacSha256Hex("recipient-resolve:" + group + ":" + subject);
        List<Integer> values = jdbc.query("""
                INSERT INTO banking.recipient_lookup_quota(subject_hash, window_start, used)
                VALUES (?, date_trunc('minute', statement_timestamp()), 1)
                ON CONFLICT (subject_hash) DO UPDATE SET
                  window_start = EXCLUDED.window_start,
                  used = CASE WHEN recipient_lookup_quota.window_start < EXCLUDED.window_start
                         THEN 1 ELSE recipient_lookup_quota.used + 1 END
                WHERE recipient_lookup_quota.window_start < EXCLUDED.window_start
                   OR (recipient_lookup_quota.window_start = EXCLUDED.window_start
                       AND recipient_lookup_quota.used < ?)
                RETURNING used
                """, (rs, row) -> rs.getInt(1), hash, limit);
        return !values.isEmpty();
    }

    /** Only expired rate counters; never business or audit data. */
    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void clearExpiredWindows() {
        jdbc.update("""
                DELETE FROM banking.recipient_lookup_quota
                WHERE window_start < date_trunc('minute', statement_timestamp()) AND subject_hash IN (
                  SELECT subject_hash FROM banking.recipient_lookup_quota
                  WHERE window_start < date_trunc('minute', statement_timestamp())
                  ORDER BY subject_hash LIMIT 1000 FOR UPDATE SKIP LOCKED)
                """);
    }
}

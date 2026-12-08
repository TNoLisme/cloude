package com.simulatedbank.banking.limit.adapter.out;

import com.simulatedbank.banking.limit.application.port.LimitDefaultStore;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;

@Repository
@ConditionalOnProperty(name = "app.limit.enabled", havingValue = "true", matchIfMissing = true)
@Transactional(propagation = Propagation.MANDATORY)
public class JdbcLimitDefaultStore implements LimitDefaultStore {
    private final JdbcTemplate jdbc;
    private final LimitCustomerGuard guard;

    public JdbcLimitDefaultStore(JdbcTemplate jdbc, LimitCustomerGuard guard) {
        this.jdbc = jdbc;
        this.guard = guard;
    }

    @Override
    public void lockCustomer(long id) {
        guard.lock(id);
    }

    @Override
    public boolean activeCustomer(long id) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT EXISTS(SELECT FROM banking.customer_activation_scope WHERE"
                            + " customer_id=? AND status='ACTIVE')",
                        Boolean.class,
                        id));
    }

    @Override
    public boolean hasHistory(long id) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT EXISTS(SELECT FROM banking.limit_config WHERE customer_id=? AND"
                            + " account_id IS NULL)",
                        Boolean.class,
                        id));
    }

    @Override
    public boolean hasEffectiveConfiguration(long id) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        """
SELECT EXISTS(SELECT FROM banking.limit_config WHERE customer_id=? AND account_id IS NULL
    AND status='ACTIVE' AND effective_from <= clock_timestamp()
    AND (effective_to IS NULL OR effective_to > clock_timestamp()))
""",
                        Boolean.class,
                        id));
    }

    @Override
    public long insertDefault(long id) {
        return jdbc.queryForObject(
                """
INSERT INTO banking.limit_config(customer_id,per_transaction_limit,daily_limit,currency,
    effective_from,status,version,created_by,default_policy_version)
SELECT ?,per_transaction_limit,daily_limit,currency,clock_timestamp(),'ACTIVE',1,NULL,policy_version
FROM banking.limit_default_policy WHERE policy_version=1 RETURNING limit_id
""",
                Long.class,
                id);
    }

    @Override
    public Instant currentTime() {
        return jdbc.queryForObject("SELECT clock_timestamp()", OffsetDateTime.class).toInstant();
    }

    @Override
    public List<Long> missingCustomers(long after, int size) {
        if (size < 1 || size > 100) throw new IllegalArgumentException("Batch size must be 1..100");
        return jdbc.queryForList(
                """
SELECT c.customer_id FROM banking.customer_activation_scope c WHERE c.status='ACTIVE' AND c.customer_id>?
  AND NOT EXISTS(SELECT FROM banking.limit_config l
    WHERE l.customer_id=c.customer_id AND l.account_id IS NULL)
ORDER BY c.customer_id LIMIT ?
""",
                Long.class,
                after,
                size);
    }
}

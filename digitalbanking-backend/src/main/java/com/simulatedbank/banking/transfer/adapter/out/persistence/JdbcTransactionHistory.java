package com.simulatedbank.banking.transfer.adapter.out.persistence;

import com.simulatedbank.banking.common.config.ApiPage;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

public class JdbcTransactionHistory implements TransactionHistory {
    /** Bound the aggregate input; LIMIT alone does not bound the rows PostgreSQL scans. */
    static final int MAX_ADVISORY_SAMPLE = 500;

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcTransactionHistory(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    public AdvisoryFeatures advisory(long customerId, long sourceAccountId, long destinationAccountId,
                                     Instant from, Instant to, Duration statementBudget) {
        if (customerId <= 0 || sourceAccountId <= 0 || destinationAccountId <= 0
                || from == null || to == null || !from.isBefore(to)
                || statementBudget == null || statementBudget.isZero() || statementBudget.isNegative()) {
            throw new IllegalArgumentException("Invalid advisory history query");
        }
        // Transaction-local setting cancels the SQL on PostgreSQL and never leaks to the next pool borrower.
        jdbc.getJdbcOperations().query("SELECT set_config('statement_timeout', ?, true)",
                rs -> null, Math.max(1, statementBudget.toMillis()) + "ms");
        var args = new MapSqlParameterSource().addValue("customer", customerId)
                .addValue("source", sourceAccountId).addValue("destination", destinationAccountId)
                .addValue("from", Timestamp.from(from)).addValue("to", Timestamp.from(to))
                .addValue("dayFrom", Timestamp.from(to.minus(Duration.ofHours(24))))
                .addValue("burstFrom", Timestamp.from(to.minus(Duration.ofMinutes(10))))
                .addValue("limit", MAX_ADVISORY_SAMPLE);
        // Aggregate at most MAX_ADVISORY_SAMPLE newest completed transfers in the window.
        // The sample size is bounded; the number of rows scanned and the query plan are
        // not bounded until this SQL is verified against PostgreSQL with a real index.
        return jdbc.queryForObject("""
                WITH baseline AS (SELECT count(*) AS history_count,
                       count(*) FILTER (WHERE destination_account_id = :destination) AS recipient_count,
                       percentile_cont(0.5) WITHIN GROUP (ORDER BY amount) AS median_amount
                FROM (SELECT destination_account_id, amount
                      FROM banking.transfer
                      WHERE customer_id = :customer AND source_account_id = :source AND status = 'COMPLETED'
                        AND completed_at >= :from AND completed_at < :to
                      ORDER BY completed_at DESC, transfer_id DESC
                      LIMIT :limit) recent),
                sender_activity AS (
                    SELECT count(*) AS sender_count, coalesce(sum(amount), 0) AS sender_amount
                    FROM banking.transfer
                    WHERE customer_id = :customer AND source_account_id = :source
                      AND destination_account_id = :destination AND status = 'COMPLETED'
                      AND completed_at >= :dayFrom AND completed_at < :to
                ), recipient_activity AS (
                    SELECT count(*) AS incoming_count, count(DISTINCT customer_id) AS distinct_senders,
                           coalesce(sum(amount), 0) AS incoming_amount
                    FROM banking.transfer
                    WHERE destination_account_id = :destination AND status = 'COMPLETED'
                      AND completed_at >= :dayFrom AND completed_at < :to
                ), customer_activity AS (
                    SELECT count(*) AS customer_count, coalesce(sum(amount), 0) AS customer_amount,
                           count(DISTINCT destination_account_id) AS customer_destinations
                    FROM banking.transfer
                    WHERE customer_id = :customer AND status = 'COMPLETED'
                      AND completed_at >= :burstFrom AND completed_at < :to
                ), historical_sample AS (
                    SELECT completed_at FROM banking.transfer
                    WHERE customer_id = :customer AND status = 'COMPLETED'
                      AND completed_at >= :from AND completed_at < :dayFrom
                    ORDER BY completed_at DESC, transfer_id DESC LIMIT :limit
                ), historical_windows AS (
                    SELECT count(*) OVER (ORDER BY completed_at
                        RANGE BETWEEN INTERVAL '10 minutes' PRECEDING AND CURRENT ROW) AS window_count
                    FROM historical_sample
                ), historical_baseline AS (
                    SELECT coalesce(max(window_count), 0) AS historical_max FROM historical_windows
                )
                SELECT * FROM baseline CROSS JOIN sender_activity CROSS JOIN recipient_activity
                    CROSS JOIN customer_activity CROSS JOIN historical_baseline
                """, args, (row, index) -> new AdvisoryFeatures(row.getBigDecimal("median_amount"),
                        row.getInt("history_count"), row.getInt("recipient_count"),
                        new AdvisoryActivity(row.getInt("sender_count"), row.getBigDecimal("sender_amount"),
                                row.getInt("incoming_count"), row.getInt("distinct_senders"),
                                row.getBigDecimal("incoming_amount"), row.getInt("customer_count"),
                                row.getBigDecimal("customer_amount"), row.getInt("customer_destinations"),
                                row.getInt("historical_max"))));
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ApiPage<Item> list(Filter filter) {
        var window = filter.window();
        var args = new MapSqlParameterSource()
                .addValue("from", Timestamp.from(window.from())).addValue("to", Timestamp.from(window.to()))
                .addValue("limit", window.size()).addValue("offset", window.offset());
        StringBuilder where = new StringBuilder(" WHERE t.created_at >= :from AND t.created_at < :to");
        if (filter.customerId() != null) {
            args.addValue("customer", filter.customerId());
            where.append(" AND (s.customer_id = :customer OR d.customer_id = :customer)");
        }
        String direction = filter.customerId() == null ? "'DEBIT'" : """
                CASE WHEN s.customer_id = :customer AND d.customer_id = :customer THEN 'INTERNAL'
                     WHEN d.customer_id = :customer THEN 'CREDIT' ELSE 'DEBIT' END
                """;
        if (filter.accountId() != null) {
            args.addValue("account", filter.accountId());
            where.append(" AND (s.account_id = :account OR d.account_id = :account)");
            if (filter.accountPerspective()) {
                direction = "CASE WHEN d.account_id = :account THEN 'CREDIT' ELSE 'DEBIT' END";
            }
        }
        if (filter.direction() != null) {
            where.append(" AND (").append(direction).append(") = :direction");
            args.addValue("direction", filter.direction().name());
        }
        if (filter.status() != null) {
            where.append(" AND t.status = :status");
            args.addValue("status", filter.status().name());
        }
        if (filter.minAmount() != null) {
            where.append(" AND t.amount >= :min");
            args.addValue("min", filter.minAmount());
        }
        if (filter.maxAmount() != null) {
            where.append(" AND t.amount <= :max");
            args.addValue("max", filter.maxAmount());
        }

        String tables = """
                FROM banking.transfer t
                JOIN banking.account_history_participant s ON s.account_id = t.source_account_id
                JOIN banking.account_history_participant d ON d.account_id = t.destination_account_id
                """;
        String order = switch (filter.sort()) {
            case "createdAt,desc" -> "t.created_at DESC, t.transfer_id DESC";
            case "createdAt,asc" -> "t.created_at ASC, t.transfer_id ASC";
            case "amount,desc" -> "t.amount DESC, t.transfer_id DESC";
            case "amount,asc" -> "t.amount ASC, t.transfer_id ASC";
            default -> throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        };
        long count = jdbc.queryForObject("SELECT count(*) " + tables + where, args, Long.class);
        var items = jdbc.query("""
                SELECT t.reference_no, t.amount, t.currency, t.status, t.description, t.created_at, t.purpose_category,
                       t.completed_at, s.account_no_last4 AS source_last4, d.account_no_last4 AS destination_last4,
                """ + direction + " AS direction " + tables + where
                + " ORDER BY " + order + " LIMIT :limit OFFSET :offset", args, (row, index) -> {
                    Direction relative = Direction.valueOf(row.getString("direction"));
                    String last4 = row.getString(relative == Direction.CREDIT ? "source_last4" : "destination_last4");
                    Timestamp completed = row.getTimestamp("completed_at");
                    return new Item(row.getString("reference_no"), relative, row.getBigDecimal("amount").toPlainString(),
                            row.getString("currency"), row.getString("status"), Counterparty.withLast4(last4),
                            row.getString("description"), row.getTimestamp("created_at").toInstant(),
                            completed == null ? null : completed.toInstant(), row.getString("purpose_category"));
                });
        return ApiPage.of(items, count, window);
    }
}

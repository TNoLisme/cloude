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
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    public java.util.Optional<PairShadowFeatures> advisoryPairShadow(long customerId, long sourceAccountId,
            long destinationAccountId, Instant from, Instant to, Duration budget) {
        if (customerId <= 0 || sourceAccountId <= 0 || destinationAccountId <= 0 || from == null || to == null
                || from.isAfter(to.minus(Duration.ofHours(24))) || budget == null || budget.isZero() || budget.isNegative()) {
            throw new IllegalArgumentException("Invalid pair shadow query");
        }
        jdbc.getJdbcOperations().query("SELECT set_config('statement_timeout', ?, true)",
                rs -> null, Math.max(1, budget.toMillis()) + "ms");
        var args = new MapSqlParameterSource().addValue("customer", customerId).addValue("source", sourceAccountId)
                .addValue("destination", destinationAccountId).addValue("from", Timestamp.from(from))
                .addValue("to", Timestamp.from(to)).addValue("dayFrom", Timestamp.from(to.minus(Duration.ofHours(24))))
                .addValue("limit", MAX_ADVISORY_SAMPLE);
        return java.util.Optional.ofNullable(jdbc.queryForObject("""
                WITH candidates AS (
                  SELECT amount, completed_at, transfer_id FROM banking.transfer
                  WHERE customer_id = :customer AND source_account_id = :source
                    AND destination_account_id = :destination AND status = 'COMPLETED'
                    AND completed_at >= :from AND completed_at < :to
                  ORDER BY completed_at DESC, transfer_id DESC LIMIT (:limit + 1)
                ), pair AS (SELECT * FROM candidates ORDER BY completed_at DESC, transfer_id DESC LIMIT :limit),
                completeness AS (SELECT count(*) > :limit AS truncated FROM candidates), counts AS (
                  SELECT count(*) FILTER (WHERE completed_at >= :dayFrom) AS recent_count,
                    coalesce(sum(amount) FILTER (WHERE completed_at >= :dayFrom), 0) AS recent_sum,
                    coalesce(sum(power(2.0, -extract(epoch FROM (CAST(:to AS timestamptz) - completed_at)) / 7200.0))
                        FILTER (WHERE completed_at >= :dayFrom), 0) AS weighted_count,
                    coalesce(sum(amount * power(2.0, -extract(epoch FROM (CAST(:to AS timestamptz) - completed_at)) / 7200.0))
                        FILTER (WHERE completed_at >= :dayFrom), 0) AS weighted_sum,
                    count(*) FILTER (WHERE completed_at < :dayFrom) AS baseline_count,
                    count(DISTINCT CAST(completed_at AT TIME ZONE 'UTC' AS date)) FILTER
                        (WHERE completed_at < :dayFrom) AS baseline_days,
                    percentile_cont(0.5) WITHIN GROUP (ORDER BY amount) FILTER
                        (WHERE completed_at < :dayFrom) AS baseline_median
                  FROM pair
                ), latest AS (
                  SELECT amount, floor(extract(epoch FROM (CAST(:to AS timestamptz) - completed_at)))::bigint AS age
                  FROM pair WHERE completed_at >= :dayFrom ORDER BY completed_at DESC, transfer_id DESC LIMIT 1
                )
                SELECT * FROM counts CROSS JOIN completeness LEFT JOIN latest ON TRUE
                """, args, (row, index) -> row.getBoolean("truncated") ? null : new PairShadowFeatures(row.getInt("recent_count"),
                row.getBigDecimal("recent_sum"), row.getDouble("weighted_count"), row.getBigDecimal("weighted_sum"),
                row.getObject("age", Long.class), row.getBigDecimal("amount"), row.getInt("baseline_count"),
                row.getInt("baseline_days"), row.getBigDecimal("baseline_median"))));
    }

    @Override
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    public java.util.Optional<ScenarioFacts> advisoryScenarioFacts(long customerId, long sourceAccountId,
            long destinationAccountId, java.math.BigDecimal amount, Instant from, Instant to, Duration budget,
            Duration incomingWindow, Duration burstWindow, java.math.BigDecimal incomingTolerance) {
        if (customerId <= 0 || sourceAccountId <= 0 || destinationAccountId <= 0 || amount == null
                || amount.signum() <= 0 || from == null || to == null || !from.isBefore(to)
                || budget == null || budget.isZero() || budget.isNegative() || incomingWindow == null
                || incomingWindow.isNegative() || incomingWindow.isZero() || burstWindow == null
                || burstWindow.isZero() || burstWindow.isNegative() || incomingTolerance == null
                || incomingTolerance.signum() < 0 || incomingTolerance.compareTo(java.math.BigDecimal.ONE) >= 0
                || from.isAfter(to.minus(Duration.ofDays(90))) || burstWindow.compareTo(Duration.ofHours(24)) > 0) {
            throw new IllegalArgumentException("Invalid scenario projection");
        }
        jdbc.getJdbcOperations().query("SELECT set_config('statement_timeout', ?, true)",
                rs -> null, Math.max(1, budget.toMillis()) + "ms");
        var args = new MapSqlParameterSource().addValue("customer", customerId).addValue("source", sourceAccountId)
                .addValue("destination", destinationAccountId).addValue("from", Timestamp.from(from))
                .addValue("to", Timestamp.from(to)).addValue("day", Timestamp.from(to.minus(Duration.ofHours(24))))
                .addValue("burst", Timestamp.from(to.minus(burstWindow)))
                .addValue("incoming", Timestamp.from(to.minus(incomingWindow))).addValue("amount", amount)
                .addValue("tolerance", incomingTolerance).addValue("limit", MAX_ADVISORY_SAMPLE);
        return java.util.Optional.ofNullable(jdbc.queryForObject("""
                WITH source_sample AS (
                  SELECT amount, destination_account_id FROM banking.transfer
                  WHERE customer_id=:customer AND source_account_id=:source AND status='COMPLETED'
                    AND completed_at>=:from AND completed_at<:to
                  ORDER BY completed_at DESC, transfer_id DESC LIMIT :limit
                ), source_facts AS (
                  SELECT count(*) AS source_count, count(*) FILTER (WHERE destination_account_id=:destination) AS recipient_count,
                    percentile_cont(0.5) WITHIN GROUP (ORDER BY amount) AS source_median FROM source_sample
                ), pair_sample AS (
                  SELECT amount, completed_at, transfer_id FROM banking.transfer
                  WHERE customer_id=:customer AND source_account_id=:source AND destination_account_id=:destination
                    AND status='COMPLETED' AND completed_at>=:from AND completed_at<:to
                  ORDER BY completed_at DESC, transfer_id DESC LIMIT (:limit+1)
                ), pair_windowed AS (
                  SELECT *, lag(completed_at) OVER (ORDER BY completed_at, transfer_id) AS previous_at
                  FROM pair_sample WHERE completed_at<:day
                ), pair_facts AS (
                  SELECT count(*)>:limit AS truncated,
                    count(*) FILTER (WHERE completed_at>=:day) AS recent_count,
                    coalesce(sum(amount) FILTER (WHERE completed_at>=:day),0) AS recent_sum,
                    count(*) FILTER (WHERE completed_at>=:burst) AS burst_count,
                    coalesce(sum(amount) FILTER (WHERE completed_at>=:burst),0) AS burst_sum,
                    count(*) FILTER (WHERE completed_at<:day) AS baseline_count,
                    count(DISTINCT CAST(completed_at AT TIME ZONE 'UTC' AS date)) FILTER (WHERE completed_at<:day) AS baseline_days,
                    percentile_cont(0.5) WITHIN GROUP (ORDER BY amount) FILTER (WHERE completed_at<:day) AS baseline_median
                  FROM pair_sample
                ), rhythm AS (
                  SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (completed_at-previous_at))) AS median_gap
                  FROM pair_windowed WHERE previous_at IS NOT NULL
                ), latest AS (
                  SELECT amount, ceil(extract(epoch FROM (CAST(:to AS timestamptz)-completed_at))) AS age
                  FROM pair_sample WHERE completed_at>=:day ORDER BY completed_at DESC, transfer_id DESC LIMIT 1
                ), incoming_sample AS (
                  SELECT customer_id, amount FROM banking.transfer WHERE destination_account_id=:source AND status='COMPLETED'
                    AND completed_at>=:incoming AND completed_at<:to
                  ORDER BY completed_at DESC, transfer_id DESC LIMIT (:limit+1)
                ), incoming_facts AS (
                  SELECT count(*)>:limit AS truncated,
                    count(*) FILTER (WHERE amount>=:amount*(1-:tolerance) AND amount<=:amount*(1+:tolerance)) AS matches,
                    min(customer_id) FILTER (WHERE amount>=:amount*(1-:tolerance) AND amount<=:amount*(1+:tolerance)) AS sender
                  FROM incoming_sample
                ), destination_owner AS (
                  SELECT customer_id FROM banking.account_history_participant WHERE account_id=:destination
                )
                SELECT s.*, p.*, r.median_gap, l.amount AS latest_amount, l.age,
                  i.truncated AS incoming_truncated, i.matches, i.sender=:customer AS sender_same,
                  i.sender<>d.customer_id AS distinct_party
                FROM source_facts s CROSS JOIN pair_facts p CROSS JOIN rhythm r CROSS JOIN incoming_facts i
                  LEFT JOIN latest l ON TRUE LEFT JOIN destination_owner d ON TRUE
                """, args, (r, index) -> new ScenarioFacts(r.getInt("source_count"), r.getInt("recipient_count"),
                    r.getBigDecimal("source_median"), !r.getBoolean("truncated"), r.getInt("recent_count"),
                    r.getBigDecimal("recent_sum"), r.getObject("age") == null ? null : r.getLong("age"),
                    r.getBigDecimal("latest_amount"), r.getInt("baseline_count"), r.getInt("baseline_days"),
                    r.getBigDecimal("baseline_median"), r.getObject("median_gap") == null ? null : r.getLong("median_gap"),
                    r.getInt("burst_count"), r.getBigDecimal("burst_sum"), !r.getBoolean("incoming_truncated"),
                    r.getInt("matches"), (Boolean) r.getObject("sender_same"), (Boolean) r.getObject("distinct_party"))));
    }

    @Override
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    public java.util.Optional<RecipientActivityProjection> advisoryRecipientActivity(
            long recipientAccountId, long recipientOwnerId, Instant openedAt,
            Instant evaluationTime, Duration statementBudget) {
        if (recipientAccountId <= 0 || recipientOwnerId <= 0 || evaluationTime == null
                || statementBudget == null || statementBudget.isZero() || statementBudget.isNegative()) {
            throw new IllegalArgumentException("Invalid recipient activity query");
        }
        jdbc.getJdbcOperations().query("SELECT set_config('statement_timeout', ?, true)",
                rs -> null, Math.max(1, statementBudget.toMillis()) + "ms");
        var lookbackFrom = evaluationTime.minus(Duration.ofHours(31L * 24L));
        var args = new MapSqlParameterSource()
                .addValue("recipient", recipientAccountId)
                .addValue("owner", recipientOwnerId)
                .addValue("openedAt", openedAt == null ? null : Timestamp.from(openedAt))
                .addValue("lookbackFrom", Timestamp.from(lookbackFrom))
                .addValue("to", Timestamp.from(evaluationTime));
        var rows = jdbc.query("""
                WITH windows AS (
                    SELECT idx,
                           (CAST(:to AS timestamptz) - ((idx + 1) * INTERVAL '24 hours')) AS w_start,
                           (CAST(:to AS timestamptz) - (idx * INTERVAL '24 hours')) AS w_end
                    FROM generate_series(0, 30) AS idx
                    WHERE idx = 0
                       OR (CAST(:openedAt AS timestamptz) IS NOT NULL
                           AND CAST(:openedAt AS timestamptz) <= (CAST(:to AS timestamptz) - ((idx + 1) * INTERVAL '24 hours')))
                ),
                incoming AS (
                    SELECT t.transfer_id, t.customer_id AS sender_customer_id, t.amount, t.completed_at
                    FROM banking.transfer t
                    WHERE t.destination_account_id = :recipient
                      AND t.status = 'COMPLETED'
                      AND t.currency = 'VND'
                      AND t.completed_at >= :lookbackFrom
                      AND t.completed_at < :to
                ),
                outgoing AS (
                    SELECT t.transfer_id, d.customer_id AS recipient_customer_id, t.amount, t.completed_at
                    FROM banking.transfer t
                    LEFT JOIN banking.account_history_participant d ON d.account_id = t.destination_account_id
                    WHERE t.source_account_id = :recipient
                      AND t.status = 'COMPLETED'
                      AND t.currency = 'VND'
                      AND t.completed_at >= :lookbackFrom
                      AND t.completed_at < :to
                ),
                in_agg AS (
                    SELECT w.idx,
                           COUNT(*) FILTER (WHERE i.sender_customer_id <> :owner)::int AS ext_in_count,
                           COALESCE(SUM(i.amount) FILTER (WHERE i.sender_customer_id <> :owner), 0) AS ext_in_amount,
                           COUNT(DISTINCT i.sender_customer_id) FILTER (WHERE i.sender_customer_id <> :owner)::int AS ext_in_senders,
                           COUNT(*) FILTER (WHERE i.sender_customer_id = :owner)::int AS same_in_count
                    FROM windows w
                    LEFT JOIN incoming i ON i.completed_at >= w.w_start AND i.completed_at < w.w_end
                    GROUP BY w.idx
                ),
                out_agg AS (
                    SELECT w.idx,
                           COUNT(*) FILTER (WHERE o.recipient_customer_id IS NOT NULL AND o.recipient_customer_id <> :owner)::int AS ext_out_count,
                           COALESCE(SUM(o.amount) FILTER (WHERE o.recipient_customer_id IS NOT NULL AND o.recipient_customer_id <> :owner), 0) AS ext_out_amount,
                           COUNT(DISTINCT o.recipient_customer_id) FILTER (WHERE o.recipient_customer_id IS NOT NULL AND o.recipient_customer_id <> :owner)::int AS ext_out_recipients,
                           COUNT(*) FILTER (WHERE o.recipient_customer_id = :owner)::int AS same_out_count,
                           COUNT(*) FILTER (WHERE o.transfer_id IS NOT NULL AND o.recipient_customer_id IS NULL)::int AS unverified_out_count
                    FROM windows w
                    LEFT JOIN outgoing o ON o.completed_at >= w.w_start AND o.completed_at < w.w_end
                    GROUP BY w.idx
                )
                SELECT w.idx,
                       i.ext_in_count, i.ext_in_amount, i.ext_in_senders, i.same_in_count,
                       o.ext_out_count, o.ext_out_amount, o.ext_out_recipients, o.same_out_count,
                       o.unverified_out_count
                FROM windows w
                JOIN in_agg i ON i.idx = w.idx
                JOIN out_agg o ON o.idx = w.idx
                ORDER BY w.idx ASC
                """, args, (rs, rowNum) -> new Object[]{
                rs.getInt("idx"),
                rs.getInt("ext_in_count"),
                rs.getBigDecimal("ext_in_amount"),
                rs.getInt("ext_in_senders"),
                rs.getInt("same_in_count"),
                rs.getInt("ext_out_count"),
                rs.getBigDecimal("ext_out_amount"),
                rs.getInt("ext_out_recipients"),
                rs.getInt("same_out_count"),
                rs.getInt("unverified_out_count")
        });
        RecipientCurrentWindow24h currentWindow = null;
        boolean currentComplete = false;
        boolean baselineComplete = true;
        var baselineWindows = new java.util.ArrayList<RecipientBaselineWindow24h>();
        for (var row : rows) {
            int idx = (Integer) row[0];
            int unverified = (Integer) row[9];
            if (idx == 0) {
                if (unverified == 0) {
                    currentComplete = true;
                    currentWindow = new RecipientCurrentWindow24h(
                            (Integer) row[1],
                            (java.math.BigDecimal) row[2],
                            (Integer) row[3],
                            (Integer) row[5],
                            (java.math.BigDecimal) row[6],
                            (Integer) row[7],
                            (Integer) row[4],
                            (Integer) row[8]);
                }
            } else {
                if (unverified > 0) {
                    baselineComplete = false;
                } else {
                    baselineWindows.add(new RecipientBaselineWindow24h(
                            idx,
                            (Integer) row[1],
                            (java.math.BigDecimal) row[2],
                            (Integer) row[5],
                            (java.math.BigDecimal) row[6]));
                }
            }
        }
        return java.util.Optional.of(new RecipientActivityProjection(
                currentComplete,
                currentWindow,
                baselineComplete,
                baselineComplete ? java.util.List.copyOf(baselineWindows) : java.util.List.of()));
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

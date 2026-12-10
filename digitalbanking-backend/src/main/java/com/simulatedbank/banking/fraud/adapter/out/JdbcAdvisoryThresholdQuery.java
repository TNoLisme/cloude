package com.simulatedbank.banking.fraud.adapter.out;

import com.simulatedbank.banking.fraud.adapter.out.persistence.AdvisoryConfigEntity;
import com.simulatedbank.banking.fraud.adapter.out.persistence.AdvisoryConfigJpaRepository;
import com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery;
import java.time.Clock;
import java.time.Instant;
import java.util.OptionalDouble;
import java.util.Objects;
import org.springframework.stereotype.Component;

/**
 * Reads the versioned advisory threshold.
 *
 * <p>Fails soft on purpose: a missing row or a query error returns empty so the caller runs
 * rule-only. The alternative, throwing, would turn an advisory UI feature into a startup or request
 * failure, which is disproportionate for something that never gates a transfer.
 */
@Component
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true)
public class JdbcAdvisoryThresholdQuery implements AdvisoryThresholdQuery {

    private final AdvisoryConfigJpaRepository configurations;
    private final Clock clock;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public JdbcAdvisoryThresholdQuery(AdvisoryConfigJpaRepository configurations, Clock clock,
                                      org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.configurations = Objects.requireNonNull(configurations);
        this.clock = Objects.requireNonNull(clock);
        this.jdbc = Objects.requireNonNull(jdbc);
    }

    @Override
    public java.util.Optional<RulePolicy> activeRulePolicy(Instant at) {
        if (at == null) return java.util.Optional.empty();
        var policies = jdbc.query("""
                SELECT version, amount_multiplier, minimum_history, recipient_count_threshold, burst_minimum_count
                FROM banking.advisory_rule_config
                WHERE enabled AND effective_from <= ? AND (effective_to IS NULL OR effective_to > ?)
                ORDER BY version DESC
                """, (row, index) -> new RulePolicy(row.getInt("version"), row.getBigDecimal("amount_multiplier"),
                row.getInt("minimum_history"), row.getInt("recipient_count_threshold"),
                row.getInt("burst_minimum_count")), java.sql.Timestamp.from(at), java.sql.Timestamp.from(at));
        if (policies.size() > 1) throw new IllegalStateException("Overlapping advisory rule policies");
        return policies.stream().findFirst();
    }

    @Override
    public OptionalDouble activeThreshold(String configCode, Instant at) {
        if (configCode == null || configCode.isBlank() || at == null) return OptionalDouble.empty();
        var rows = configurations.findActive(configCode, at);
        if (rows.size() != 1) return OptionalDouble.empty();
        return toScore(rows.get(0));
    }

    @Override
    public java.util.Optional<ClassifierConfig> activeClassifierConfig(String configCode, Instant at) {
        if (configCode == null || configCode.isBlank() || at == null) return java.util.Optional.empty();
        var rows = configurations.findActive(configCode, at);
        if (rows.size() != 1) return java.util.Optional.empty();
        var row = rows.get(0);
        var score = toScore(row);
        if (score.isEmpty()) return java.util.Optional.empty();
        return java.util.Optional.of(new ClassifierConfig(row.getVersion(), score.getAsDouble()));
    }

    @Override
    public java.util.Optional<DualClassifierConfig> activeDualClassifierConfig(String configCode, Instant at) {
        if (configCode == null || configCode.isBlank() || at == null) return java.util.Optional.empty();
        var rows = configurations.findActive(configCode, at);
        if (rows.size() != 1) return java.util.Optional.empty();
        var row = rows.get(0);
        var yellow = toScore(row.getScoreThreshold());
        var red = toScore(row.getRedScoreThreshold());
        if (yellow.isEmpty() || red.isEmpty() || yellow.getAsDouble() >= red.getAsDouble()) {
            return java.util.Optional.empty();
        }
        return java.util.Optional.of(
                new DualClassifierConfig(row.getVersion(), yellow.getAsDouble(), red.getAsDouble()));
    }

    /** Convenience for callers that only know "now". */
    public OptionalDouble activeThresholdNow(String configCode) {
        return activeThreshold(configCode, clock.instant());
    }

    private static OptionalDouble toScore(AdvisoryConfigEntity row) {
        return toScore(row.getScoreThreshold());
    }

    private static OptionalDouble toScore(java.math.BigDecimal value) {
        if (value == null) return OptionalDouble.empty();
        double score = value.doubleValue();
        if (!Double.isFinite(score) || score < 0 || score > 1) return OptionalDouble.empty();
        return OptionalDouble.of(score);
    }
}

package com.simulatedbank.banking.fraud.api;

import java.time.Instant;
import java.util.OptionalDouble;

/**
 * Read-only contract for the advisory classifier threshold.
 *
 * <p>The value lives in {@code banking.advisory_config} rather than in {@code application.yml}
 * because {@code design/03 §5} requires fraud-related thresholds to be versioned and traceable: an
 * operator must be able to explain why a warning fired at a past moment. A property cannot answer
 * that question, a versioned row with {@code created_by}/{@code approved_by} can.
 *
 * <p>Empty means "no active configuration", never "threshold zero". Callers must degrade to
 * rule-only instead of letting the classifier warn on every transfer.
 */
public interface AdvisoryThresholdQuery {

    /** Active score threshold for {@code configCode} at {@code at}, or empty when none is configured. */
    OptionalDouble activeThreshold(String configCode, Instant at);

    default java.util.Optional<ClassifierConfig> activeClassifierConfig(String configCode, Instant at) {
        var score = activeThreshold(configCode, at);
        return score.isPresent()
                ? java.util.Optional.of(new ClassifierConfig(1, score.getAsDouble()))
                : java.util.Optional.empty();
    }

    default java.util.Optional<DualClassifierConfig> activeDualClassifierConfig(String configCode, Instant at) {
        return java.util.Optional.empty();
    }

    default java.util.Optional<RulePolicy> activeRulePolicy(Instant at) {
        return java.util.Optional.empty();
    }

    record ClassifierConfig(int version, double threshold) {
        public ClassifierConfig {
            if (version < 1 || !Double.isFinite(threshold) || threshold < 0 || threshold > 1) {
                throw new IllegalArgumentException("Invalid advisory classifier config");
            }
        }
    }

    record DualClassifierConfig(int version, double yellowThreshold, double redThreshold) {
        public DualClassifierConfig {
            if (version < 1 || !Double.isFinite(yellowThreshold) || !Double.isFinite(redThreshold)
                    || yellowThreshold < 0 || yellowThreshold >= redThreshold || redThreshold > 1) {
                throw new IllegalArgumentException("Invalid dual advisory classifier config");
            }
        }
    }

    record RulePolicy(int version, java.math.BigDecimal amountMultiplier, int minimumHistory,
                      int recipientCountThreshold, int burstMinimumCount) {
        public RulePolicy {
            if (version < 1 || amountMultiplier == null || amountMultiplier.compareTo(java.math.BigDecimal.ONE) <= 0
                    || minimumHistory < 1 || recipientCountThreshold < 2 || burstMinimumCount < 2) {
                throw new IllegalArgumentException("Invalid advisory rule policy");
            }
        }
    }
}

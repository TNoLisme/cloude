package com.simulatedbank.banking.fraud.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.OptionalDouble;

/** Experimental, side-effect-free advisory scoring; not a production decision policy. */
public final class AdvisoryScenarioScorer {
    private static final MathContext MC = MathContext.DECIMAL64;
    private static final Duration WINDOW = Duration.ofHours(24);

    private AdvisoryScenarioScorer() { }

    /** A known completed transfer relative to the assessment instant; the current draft is excluded. */
    public record PriorTransfer(BigDecimal amount, Duration age) {
        public PriorTransfer {
            Objects.requireNonNull(amount);
            Objects.requireNonNull(age);
            if (amount.signum() <= 0 || age.isNegative() || age.isZero()) {
                throw new IllegalArgumentException("Invalid completed transfer");
            }
        }
    }

    /** Derived values describe one pair and do not themselves assert fraudulent behavior. */
    public record RecentActivity(double weightedPriorCount, BigDecimal weightedPriorAmount,
                                 int priorCount, BigDecimal priorAmount, Duration latestAge,
                                 BigDecimal latestAmount) { }

    /** A bounded input is mandatory: truncation must be reported as unknown by the caller. */
    public static RecentActivity recent(List<PriorTransfer> completeHistory, Duration halfLife) {
        Objects.requireNonNull(completeHistory);
        Objects.requireNonNull(halfLife);
        if (halfLife.isZero() || halfLife.isNegative()) {
            throw new IllegalArgumentException("Invalid half-life");
        }
        double count = 0;
        BigDecimal weighted = BigDecimal.ZERO;
        BigDecimal total = BigDecimal.ZERO;
        int entries = 0;
        PriorTransfer latest = null;
        for (var prior : completeHistory) {
            Objects.requireNonNull(prior);
            // The historical window is [now - 24h, now); age is positive by construction.
            if (prior.age().compareTo(WINDOW) > 0) continue;
            double ageSeconds = prior.age().getSeconds() + prior.age().getNano() / 1_000_000_000.0;
            double halfLifeSeconds = halfLife.getSeconds() + halfLife.getNano() / 1_000_000_000.0;
            double weight = Math.pow(2.0, -ageSeconds / halfLifeSeconds);
            count += weight;
            weighted = weighted.add(prior.amount().multiply(BigDecimal.valueOf(weight), MC), MC);
            total = total.add(prior.amount());
            entries++;
            if (latest == null || prior.age().compareTo(latest.age()) < 0) latest = prior;
        }
        return new RecentActivity(count, weighted, entries, total,
                latest == null ? null : latest.age(), latest == null ? null : latest.amount());
    }

    /** Normalized facts; missing required input remains unknown. */
    public static OptionalDouble scenario(OptionalDouble relationship, OptionalDouble amount,
                                          OptionalDouble timing) {
        Objects.requireNonNull(relationship);
        Objects.requireNonNull(amount);
        Objects.requireNonNull(timing);
        if (relationship.isEmpty() || amount.isEmpty() || timing.isEmpty()) return OptionalDouble.empty();
        double r = relationship.getAsDouble();
        double a = amount.getAsDouble();
        double t = timing.getAsDouble();
        requireUnit(r);
        requireUnit(a);
        requireUnit(t);
        return OptionalDouble.of(Math.cbrt(r * a * t));
    }

    /** Only use when the caller has established that the two scenarios add distinct evidence. */
    public static double combine(double firstScenario, double secondScenario, double interactionWeight) {
        requireUnit(firstScenario);
        requireUnit(secondScenario);
        requireUnit(interactionWeight);
        return Math.min(1.0, Math.max(firstScenario, secondScenario)
                + interactionWeight * firstScenario * secondScenario);
    }

    /** Missing classifier input is not equivalent to zero. */
    public static OptionalDouble fuse(OptionalDouble ruleScore, OptionalDouble classifierScore, double classifierWeight) {
        Objects.requireNonNull(ruleScore);
        Objects.requireNonNull(classifierScore);
        requireUnit(classifierWeight);
        if (ruleScore.isEmpty() || classifierScore.isEmpty()) return OptionalDouble.empty();
        double rule = ruleScore.getAsDouble();
        double classifier = classifierScore.getAsDouble();
        requireUnit(rule);
        requireUnit(classifier);
        return OptionalDouble.of((1.0 - classifierWeight) * rule + classifierWeight * classifier);
    }

    /** Experimental versioned coefficients; scores are not calibrated or customer decisions. */
    public static final String SHADOW_VERSION = "pair-shadow-v1";

    public record ShadowScores(OptionalDouble newPairJump, OptionalDouble familiarPairDeviation,
                               OptionalDouble interaction) { }

    public static ShadowScores scorePair(BigDecimal draftAmount, int recentCount, int baselineCount,
            int baselineDays, BigDecimal baselineMedian, Long latestAgeSeconds, BigDecimal latestAmount,
            boolean sameCustomer) {
        Objects.requireNonNull(draftAmount);
        if (draftAmount.signum() <= 0 || recentCount < 0 || baselineCount < 0 || baselineDays < 0
                || (latestAgeSeconds != null && latestAgeSeconds < 0)
                || (latestAmount != null && latestAmount.signum() <= 0)
                || (baselineMedian != null && baselineMedian.signum() <= 0)) {
            throw new IllegalArgumentException("Invalid pair facts");
        }
        if (sameCustomer) return new ShadowScores(OptionalDouble.empty(), OptionalDouble.empty(), OptionalDouble.empty());
        OptionalDouble familiar = baselineCount >= 3 && baselineDays >= 3 && baselineMedian != null
                ? OptionalDouble.of(amountDeviation(draftAmount, baselineMedian)) : OptionalDouble.empty();
        OptionalDouble newPair = OptionalDouble.empty();
        if (recentCount == 1 && baselineCount == 0 && latestAgeSeconds != null && latestAmount != null) {
            double timing = Math.pow(2.0, -latestAgeSeconds / 7200.0);
            newPair = scenario(OptionalDouble.of(1), OptionalDouble.of(amountDeviation(draftAmount, latestAmount)),
                    OptionalDouble.of(timing));
        }
        OptionalDouble interaction = OptionalDouble.empty();
        // Combining amount and recency alone would assume an abnormal pair rhythm without evidence.
        return new ShadowScores(newPair, familiar, interaction);
    }

    private static double amountDeviation(BigDecimal amount, BigDecimal reference) {
        if (amount.compareTo(reference) <= 0) return 0;
        double ratio = amount.divide(reference, MC).doubleValue();
        // Scale is experimental; absolute amount must be considered before any customer policy.
        return Math.min(1.0, Math.max(0.0, (ratio - 1.0) / 9.0));
    }

    private static void requireUnit(double value) {
        if (!Double.isFinite(value) || value < 0 || value > 1) {
            throw new IllegalArgumentException("Score must be finite and in [0, 1]");
        }
    }
}

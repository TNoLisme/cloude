package com.simulatedbank.banking.fraud.domain;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.OptionalDouble;

/**
 * Runs the advisory outside transfer T1/T2.
 *
 * <p>The decision is a monotone OR of a deterministic rule and one
 * external classifier (SystemOne). No weighted score and no calibrated probability is produced, so
 * there is nothing to present as a fraud probability. A missing classifier never suppresses a rule
 * warning and is never turned into a zero score.
 */
public final class PreTransferAdvisoryService implements PreTransferAdvisory {

    private final PreTransferRuleScorer rules;
    private final AdvisoryClassifier classifier;
    private final java.util.function.Supplier<java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig>> systemOneConfig;

    public PreTransferAdvisoryService(PreTransferRuleScorer rules, AdvisoryClassifier classifier,
                                      double systemOneThreshold) {
        this(rules, classifier, constant(validated(systemOneThreshold)));
    }

    /**
     * Threshold is resolved per assessment so the versioned row in {@code banking.advisory_config}
     * is authoritative. A supplier returning {@link Double#NaN} means "no active configuration",
     * which disables the classifier rather than letting it warn on everything.
     */
    public PreTransferAdvisoryService(PreTransferRuleScorer rules, AdvisoryClassifier classifier,
                                      java.util.function.DoubleSupplier systemOneThreshold) {
        this(rules, classifier, () -> {
            double threshold = Objects.requireNonNull(systemOneThreshold).getAsDouble();
            if (!Double.isFinite(threshold) || threshold < 0 || threshold > 1) {
                return java.util.Optional.empty();
            }
            return java.util.Optional.of(new com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig(1, threshold));
        }, true);
    }

    public PreTransferAdvisoryService(
            PreTransferRuleScorer rules,
            AdvisoryClassifier classifier,
            java.util.function.Supplier<java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig>> systemOneConfig,
            boolean marker) {
        this.rules = Objects.requireNonNull(rules);
        this.classifier = Objects.requireNonNull(classifier);
        this.systemOneConfig = Objects.requireNonNull(systemOneConfig);
    }

    private static double validated(double threshold) {
        if (!Double.isFinite(threshold) || threshold < 0 || threshold > 1) {
            throw new IllegalArgumentException("Invalid SystemOne threshold");
        }
        return threshold;
    }

    private static java.util.function.DoubleSupplier constant(double threshold) {
        return () -> threshold;
    }

    /** No classifier configured: the advisory is rule-only and still answers honestly. */
    public static PreTransferAdvisoryService ruleOnly(PreTransferRuleScorer rules) {
        return new PreTransferAdvisoryService(rules, AdvisoryClassifier.disabled(), 1.0);
    }

    public Result assess(Features features) {
        return assess(features, java.time.Duration.ofSeconds(5));
    }

    public Result assess(Features features, java.time.Duration remaining) {
        return assess(features, remaining, true);
    }

    public Result assess(Features features, java.time.Duration remaining, boolean includeClassifier) {
        return assessDetailed(features, remaining, includeClassifier).result();
    }

    @Override
    public DetailedResult assessDetailed(Features features, java.time.Duration remaining, boolean includeClassifier) {
        Objects.requireNonNull(features);
        Objects.requireNonNull(remaining);
        long totalStart = System.nanoTime();
        long ruleStart = totalStart;
        PreTransferRuleScorer.DetailedResult detailedRule;
        try {
            detailedRule = rules.evaluateDetailed(features);
        } catch (RuntimeException unavailable) {
            int ruleMs = elapsedMs(ruleStart);
            int totalMs = elapsedMs(totalStart);
            var res = new Result(Status.UNAVAILABLE, OptionalDouble.empty(), List.of(), List.of());
            var trace = new TraceDetails(Status.UNAVAILABLE, List.of(), null,
                    ClassifierStatus.SKIPPED, null, null, null, null, null,
                    ruleMs, null, totalMs);
            return new DetailedResult(res, trace);
        }
        int ruleMs = elapsedMs(ruleStart);
        var rule = detailedRule.result();
        var sources = new ArrayList<String>();
        boolean ruleWarning = rule.status() == PreTransferRuleScorer.Status.WARNING;
        var configOpt = resolveClassifierConfig();
        boolean classifierAllowed = configOpt.isPresent();
        if (rule.status() != PreTransferRuleScorer.Status.INSUFFICIENT_HISTORY) sources.add("RULE");

        Integer classifierMs = null;
        AdvisoryClassifier.ClassifierOutcome outcome;
        if (!classifierAllowed) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(
                    ClassifierStatus.DISABLED, OptionalDouble.empty(), null, null, null);
        } else if (!includeClassifier || rule.status() == PreTransferRuleScorer.Status.INSUFFICIENT_HISTORY) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(
                    ClassifierStatus.SKIPPED, OptionalDouble.empty(), null, null, null);
        } else {
            long clsStart = System.nanoTime();
            outcome = safeScoreWithOutcome(features, rule, remaining, sources);
            classifierMs = elapsedMs(clsStart);
        }

        Status status;
        if (rule.status() == PreTransferRuleScorer.Status.INSUFFICIENT_HISTORY) {
            // No baseline for this sender: neither a warning nor an all-clear is defensible.
            status = Status.INSUFFICIENT_HISTORY;
        } else if (ruleWarning
                || (classifierAllowed && outcome.score().stream().anyMatch(score -> score >= configOpt.get().threshold()))) {
            status = Status.WARNING;
        } else {
            status = Status.NO_WARNING;
        }
        int totalMs = elapsedMs(totalStart);
        var result = new Result(status, outcome.score(), List.copyOf(sources), rule.reasons());
        var ruleStatus = Status.valueOf(rule.status().name());
        var trace = new TraceDetails(
                ruleStatus,
                rule.reasons(),
                detailedRule.policy(),
                outcome.status(),
                outcome.model(),
                outcome.promptVersion(),
                configOpt.map(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig::version).orElse(null),
                configOpt.map(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig::threshold).orElse(null),
                outcome.httpStatus(),
                ruleMs,
                classifierMs,
                totalMs);
        return new DetailedResult(result, trace);
    }

    private java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig> resolveClassifierConfig() {
        try {
            var config = systemOneConfig.get();
            return config == null ? java.util.Optional.empty() : config;
        } catch (RuntimeException unavailable) {
            return java.util.Optional.empty();
        }
    }

    /** An absent, failed or out-of-range classifier contributes no signal; it never scores zero. */
    private AdvisoryClassifier.ClassifierOutcome safeScoreWithOutcome(
            Features features, PreTransferRuleScorer.Result rule, java.time.Duration remaining, List<String> sources) {
        if (remaining.isZero() || remaining.isNegative()) {
            return new AdvisoryClassifier.ClassifierOutcome(
                    ClassifierStatus.SKIPPED, OptionalDouble.empty(), null, null, null);
        }
        try {
            var outcome = Objects.requireNonNull(classifier.scoreWithOutcome(features, rule, remaining));
            if (outcome.status() == ClassifierStatus.SUCCESS) {
                OptionalDouble score = outcome.score();
                if (score.isEmpty() || !Double.isFinite(score.getAsDouble())
                        || score.getAsDouble() < 0 || score.getAsDouble() > 1) {
                    return new AdvisoryClassifier.ClassifierOutcome(
                            ClassifierStatus.INVALID_RESPONSE, OptionalDouble.empty(),
                            outcome.model(), outcome.promptVersion(), outcome.httpStatus());
                }
                sources.add("SYSTEMONE");
            }
            return outcome;
        } catch (RuntimeException ignored) {
            return new AdvisoryClassifier.ClassifierOutcome(
                    ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(), null, null, null);
        }
    }

    private static int elapsedMs(long startNanos) {
        return (int) Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
    }
}

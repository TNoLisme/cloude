package com.simulatedbank.banking.fraud.domain;

import java.math.BigDecimal;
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
public final class PreTransferAdvisoryService {
    public static final String FEATURE_VERSION = "internal-advisory-v2";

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
                    AdvisoryClassifier.ClassifierStatus.SKIPPED, null, null, null, null, null,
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
                    AdvisoryClassifier.ClassifierStatus.DISABLED, OptionalDouble.empty(), null, null, null);
        } else if (!includeClassifier || rule.status() == PreTransferRuleScorer.Status.INSUFFICIENT_HISTORY) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(
                    AdvisoryClassifier.ClassifierStatus.SKIPPED, OptionalDouble.empty(), null, null, null);
        } else {
            long clsStart = System.nanoTime();
            outcome = safeScoreWithOutcome(features, rule,
                    remaining.minusNanos(System.nanoTime() - totalStart), sources);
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

    /** Cross-checks an already selected scenario; the classifier cannot invent or suppress a case. */
    public DetailedResult crossCheck(Features features, Status ruleStatus, java.time.Duration remaining) {
        return crossCheck(features, ruleStatus, List.of(), null, remaining);
    }

    public DetailedResult crossCheck(Features features, Status ruleStatus, List<PreTransferRuleScorer.Reason> ruleReasons,
            AdvisoryClassifier.ScenarioContext scenario, java.time.Duration remaining) {
        long start = System.nanoTime();
        var config = resolveClassifierConfig();
        var sources = new ArrayList<String>();
        sources.add("RULE");
        AdvisoryClassifier.ClassifierOutcome outcome;
        if (config.isEmpty()) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(AdvisoryClassifier.ClassifierStatus.DISABLED,
                    OptionalDouble.empty(), null, null, null);
        } else if (features.medianAmount() == null || ruleStatus == Status.UNAVAILABLE
                || ruleStatus == Status.INSUFFICIENT_HISTORY) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(AdvisoryClassifier.ClassifierStatus.SKIPPED,
                    OptionalDouble.empty(), null, null, null);
        } else {
            outcome = safeScoreWithOutcome(features,
                    new PreTransferRuleScorer.Result(PreTransferRuleScorer.Status.valueOf(ruleStatus.name()), ruleReasons),
                    scenario, remaining.minusNanos(System.nanoTime() - start), sources);
        }
        int elapsed = elapsedMs(start);
        return new DetailedResult(new Result(ruleStatus, outcome.score(), List.copyOf(sources), ruleReasons),
                new TraceDetails(ruleStatus, ruleReasons, null, outcome.status(), outcome.model(), outcome.promptVersion(),
                        config.map(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig::version).orElse(null),
                        config.map(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig::threshold).orElse(null),
                        outcome.httpStatus(), 0, elapsed, elapsed));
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
        return safeScoreWithOutcome(features, rule, null, remaining, sources);
    }

    private AdvisoryClassifier.ClassifierOutcome safeScoreWithOutcome(
            Features features, PreTransferRuleScorer.Result rule, AdvisoryClassifier.ScenarioContext scenario,
            java.time.Duration remaining, List<String> sources) {
        if (remaining.isZero() || remaining.isNegative()) {
            return new AdvisoryClassifier.ClassifierOutcome(
                    AdvisoryClassifier.ClassifierStatus.SKIPPED, OptionalDouble.empty(), null, null, null);
        }
        try {
            var outcome = Objects.requireNonNull(scenario == null
                    ? classifier.scoreWithOutcome(features, rule, remaining)
                    : classifier.scoreWithOutcome(features, rule, scenario, remaining));
            if (outcome.status() == AdvisoryClassifier.ClassifierStatus.SUCCESS) {
                OptionalDouble score = outcome.score();
                if (score.isEmpty() || !Double.isFinite(score.getAsDouble())
                        || score.getAsDouble() < 0 || score.getAsDouble() > 1) {
                    return new AdvisoryClassifier.ClassifierOutcome(
                            AdvisoryClassifier.ClassifierStatus.INVALID_RESPONSE, OptionalDouble.empty(),
                            outcome.model(), outcome.promptVersion(), outcome.httpStatus());
                }
                sources.add("SYSTEMONE");
            }
            return outcome;
        } catch (RuntimeException ignored) {
            return new AdvisoryClassifier.ClassifierOutcome(
                    AdvisoryClassifier.ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(), null, null, null);
        }
    }

    private static int elapsedMs(long startNanos) {
        return (int) Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
    }

    public record Features(BigDecimal amount, BigDecimal medianAmount, int historyCount,
                           int recipientTransferCount, Context context, String purposeCategory) {
        public Features(BigDecimal amount, BigDecimal medianAmount, int historyCount, int recipientTransferCount) {
            this(amount, medianAmount, historyCount, recipientTransferCount, Context.unknown(), "UNKNOWN");
        }

        public Features {
            Objects.requireNonNull(amount);
            Objects.requireNonNull(context);
            Objects.requireNonNull(purposeCategory);
            if (amount.signum() <= 0 || historyCount < 0 || recipientTransferCount < 0
                    || recipientTransferCount > historyCount
                    || (medianAmount != null && medianAmount.signum() <= 0)) {
                throw new IllegalArgumentException("Invalid advisory features");
            }
        }
    }

    /** Minimized bank-derived context. Null aggregates mean unknown, never zero activity. */
    public record Context(Boolean sameCustomer, Long destinationAgeDays, Integer transfersToRecipient24h,
                          BigDecimal amountToRecipient24h, Integer incomingCount24h,
                          Integer distinctSenders24h, BigDecimal incomingAmount24h,
                          Integer customerCount10m, BigDecimal customerAmount10m, Integer distinctRecipients10m,
                          Integer historicalMaxCount10m) {
        public Context {
            if ((destinationAgeDays != null && destinationAgeDays < 0)
                    || (transfersToRecipient24h != null && transfersToRecipient24h < 0)
                    || (incomingCount24h != null && incomingCount24h < 0)
                    || (distinctSenders24h != null && distinctSenders24h < 0)
                    || (amountToRecipient24h != null && amountToRecipient24h.signum() < 0)
                    || (incomingAmount24h != null && incomingAmount24h.signum() < 0)
                    || (transfersToRecipient24h != null && amountToRecipient24h == null)
                    || (customerCount10m != null && (customerCount10m < 0 || customerAmount10m == null
                        || customerAmount10m.signum() < 0 || historicalMaxCount10m == null
                        || historicalMaxCount10m < 0))
                    || (distinctRecipients10m != null && distinctRecipients10m < 0)) {
                throw new IllegalArgumentException("Invalid advisory context");
            }
        }

        public static Context unknown() {
            return new Context(null, null, null, null, null, null, null, null, null, null, null);
        }
    }

    public enum Status { WARNING, NO_WARNING, INSUFFICIENT_HISTORY, UNAVAILABLE }
    public record Result(Status status, OptionalDouble systemOneScore, List<String> sources,
                         List<PreTransferRuleScorer.Reason> reasons) { }
    public record TraceDetails(
            Status ruleStatus,
            List<PreTransferRuleScorer.Reason> ruleReasons,
            com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.RulePolicy rulePolicy,
            AdvisoryClassifier.ClassifierStatus classifierStatus,
            String classifierModel,
            String promptVersion,
            Integer classifierConfigVersion,
            Double classifierThreshold,
            Integer classifierHttpStatus,
            int ruleDurationMs,
            Integer classifierDurationMs,
            int totalDurationMs) { }
    public record DetailedResult(Result result, TraceDetails trace) { }
}

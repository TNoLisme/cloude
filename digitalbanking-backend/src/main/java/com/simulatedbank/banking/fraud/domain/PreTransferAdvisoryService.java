package com.simulatedbank.banking.fraud.domain;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.OptionalDouble;

/**
 * Runs the advisory outside transfer T1/T2.
 *
 * <p>Legacy assessment combines rule/classifier by monotone OR; scenarios-v2/v3 cross-check a
 * selected rule case. Scenarios-v4 supplies rule facts and the versioned dual-threshold outcome to
 * TransferRiskAssessment, which selects the final provider-led level or rule fallback.
 * No weighted rule score or calibrated fraud probability is produced. A missing classifier is never
 * turned into a zero score.
 */
public final class PreTransferAdvisoryService implements PreTransferAdvisory {

    private final PreTransferRuleScorer rules;
    private final AdvisoryClassifier classifier;
    private final java.util.function.Supplier<java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig>> systemOneConfig;
    private final java.util.function.Supplier<java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig>> dualSystemOneConfig;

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
        this(rules, classifier, systemOneConfig, java.util.Optional::empty);
    }

    public PreTransferAdvisoryService(
            PreTransferRuleScorer rules,
            AdvisoryClassifier classifier,
            java.util.function.Supplier<java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig>> systemOneConfig,
            java.util.function.Supplier<java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig>> dualSystemOneConfig) {
        this.rules = Objects.requireNonNull(rules);
        this.classifier = Objects.requireNonNull(classifier);
        this.systemOneConfig = Objects.requireNonNull(systemOneConfig);
        this.dualSystemOneConfig = Objects.requireNonNull(dualSystemOneConfig);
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

    /** Evaluates deterministic scenarios (C1-C5) using Fraud-owned policy rules. */
    @Override
    public java.util.Optional<ScenarioDecision> evaluateScenario(ScenarioFacts facts, ScenarioConfig config) {
        Objects.requireNonNull(facts);
        Objects.requireNonNull(config);
        var policyConfig = new AdvisoryScenarioPolicy.Config(
                config.minimumSourceCount(), config.sourceMultiplier(), config.minimumAmount(),
                config.jumpMultiplier(), config.minimumJump(), config.recentWindow(),
                config.burstCount(), config.burstSum(), config.burstWindow(),
                config.baselineCount(), config.baselineDays(), config.pairMultiplier(),
                config.rhythmMultiplier());
        var pair = facts.pair() == null ? null : new AdvisoryScenarioPolicy.Pair(
                facts.pair().complete(), facts.pair().recentCount(), facts.pair().recentSum(),
                facts.pair().latestAge(), facts.pair().latestAmount(), facts.pair().baselineCount(),
                facts.pair().baselineDays(), facts.pair().baselineMedian(), facts.pair().baselineMedianGap(),
                facts.pair().burstPriorCount(), facts.pair().burstPriorSum());
        var incoming = facts.incoming() == null ? null : new AdvisoryScenarioPolicy.Incoming(
                facts.incoming().complete(), facts.incoming().matchingCount(),
                facts.incoming().distinctCounterparty(), facts.incoming().senderSameCustomer(),
                facts.incoming().destinationSameCustomer());
        return new AdvisoryScenarioPolicy(policyConfig)
                .evaluate(new AdvisoryScenarioPolicy.Facts(
                        facts.amount(), facts.sourceMedian(), facts.sourceCount(),
                        facts.recipientSampleCount(), facts.sameCustomer(), pair, incoming))
                .map(decision -> new ScenarioDecision(
                        Scenario.valueOf(decision.scenario().name()),
                        decision.question() == null ? null : Question.valueOf(decision.question().name())));
    }

    /** Cross-checks an already selected scenario; the classifier cannot invent or suppress a case. */
    public DetailedResult crossCheck(Features features, Status ruleStatus, java.time.Duration remaining) {
        return crossCheck(features, ruleStatus, List.of(), (AdvisoryClassifier.ScenarioContext) null, remaining);
    }

    @Override
    public DetailedResult crossCheck(Features features, Status ruleStatus, List<Reason> ruleReasons,
            ScenarioContext scenario, java.time.Duration remaining) {
        var mapped = scenario == null ? null : new AdvisoryClassifier.ScenarioContext(
                scenario.policyVersion(), scenario.caseCode(), scenario.pairRecentCount(),
                scenario.pairRecentSum(), scenario.pairLatestAgeSeconds(), scenario.pairLatestAmount(),
                scenario.pairBaselineCount(), scenario.pairBaselineDays(), scenario.pairBaselineMedian(),
                scenario.pairBaselineMedianGapSeconds(), scenario.pairBurstPriorCount(),
                scenario.pairBurstPriorSum(), scenario.pairComplete(), scenario.incomingComplete(),
                scenario.incomingMatchingCount(), scenario.incomingDistinctCounterparty(),
                scenario.incomingSenderSameCustomer());
        return crossCheck(features, ruleStatus, ruleReasons, mapped, remaining);
    }

    public DetailedResult crossCheck(Features features, Status ruleStatus, List<Reason> ruleReasons,
            AdvisoryClassifier.ScenarioContext scenario, java.time.Duration remaining) {
        long start = System.nanoTime();
        var config = resolveClassifierConfig();
        var sources = new ArrayList<String>();
        sources.add("RULE");
        AdvisoryClassifier.ClassifierOutcome outcome;
        if (config.isEmpty()) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(ClassifierStatus.DISABLED,
                    OptionalDouble.empty(), null, null, null);
        } else if (features.medianAmount() == null || ruleStatus == Status.UNAVAILABLE
                || ruleStatus == Status.INSUFFICIENT_HISTORY) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(ClassifierStatus.SKIPPED,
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

    @Override
    public DetailedResult crossCheckDual(Features features, Status ruleStatus, List<Reason> ruleReasons,
            ScenarioContext scenario, java.time.Duration remaining) {
        long start = System.nanoTime();
        var config = resolveDualClassifierConfig();
        var sources = new ArrayList<String>();
        sources.add("RULE");
        AdvisoryClassifier.ClassifierOutcome outcome;
        if (config.isEmpty()) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(ClassifierStatus.DISABLED,
                    OptionalDouble.empty(), null, null, null);
        } else if (features.medianAmount() == null || ruleStatus == Status.UNAVAILABLE) {
            outcome = new AdvisoryClassifier.ClassifierOutcome(ClassifierStatus.SKIPPED,
                    OptionalDouble.empty(), null, null, null);
        } else {
            var mapped = scenario == null ? null : new AdvisoryClassifier.ScenarioContext(
                    scenario.policyVersion(), scenario.caseCode(), scenario.pairRecentCount(),
                    scenario.pairRecentSum(), scenario.pairLatestAgeSeconds(), scenario.pairLatestAmount(),
                    scenario.pairBaselineCount(), scenario.pairBaselineDays(), scenario.pairBaselineMedian(),
                    scenario.pairBaselineMedianGapSeconds(), scenario.pairBurstPriorCount(),
                    scenario.pairBurstPriorSum(), scenario.pairComplete(), scenario.incomingComplete(),
                    scenario.incomingMatchingCount(), scenario.incomingDistinctCounterparty(),
                    scenario.incomingSenderSameCustomer());
            outcome = safeScoreWithOutcome(features,
                    new PreTransferRuleScorer.Result(PreTransferRuleScorer.Status.valueOf(ruleStatus.name()), ruleReasons),
                    mapped, remaining.minusNanos(System.nanoTime() - start), sources);
        }
        int elapsed = elapsedMs(start);
        return new DetailedResult(new Result(ruleStatus, outcome.score(), List.copyOf(sources), ruleReasons),
                new TraceDetails(ruleStatus, ruleReasons, null, outcome.status(), outcome.model(), outcome.promptVersion(),
                        config.map(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig::version).orElse(null),
                        config.map(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig::yellowThreshold).orElse(null),
                        config.map(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig::redThreshold).orElse(null),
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

    private java.util.Optional<com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig> resolveDualClassifierConfig() {
        try {
            var config = dualSystemOneConfig.get();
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
                    ClassifierStatus.SKIPPED, OptionalDouble.empty(), null, null, null);
        }
        try {
            var outcome = Objects.requireNonNull(scenario == null
                    ? classifier.scoreWithOutcome(features, rule, remaining)
                    : classifier.scoreWithOutcome(features, rule, scenario, remaining));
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

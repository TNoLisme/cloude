package com.simulatedbank.transfercandidate.web;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.simulatedbank.banking.fraud.api.RecipientActivityMetrics;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import com.simulatedbank.banking.transfer.application.TransferActor;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.Destination;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.DestinationType;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.OptionalDouble;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import org.springframework.dao.QueryTimeoutException;

/** Read-only advisory; source ownership is checked before history is accessed. */
public final class TransferRiskAssessment {
    /**
     * Total advisory budget. The remote classifier measurably needs 0.5-2 s per answer, so a shorter
     * budget would make SystemOne structurally unable to contribute. The confirm button is never
     * gated on this call, so a slower answer costs latency, not the user's ability to proceed.
     */
    static final Duration DEFAULT_BUDGET = Duration.ofMillis(4500);
    /** Tail kept back from the classifier so the rule answer can still be returned. */
    private static final Duration RESERVE = Duration.ofMillis(100);
    private static final PreTransferAdvisory.Result UNAVAILABLE = new PreTransferAdvisory.Result(
            PreTransferAdvisory.Status.UNAVAILABLE, OptionalDouble.empty(), List.of(), List.of());
    private final Semaphore capacity = new Semaphore(2);
    private final AccountQuery accounts;
    private final TransactionHistory history;
    private final Clock clock;
    private final PreTransferAdvisory advisory;
    private final Duration budget;
    private final AdvisoryAssessmentTracePort tracePort;

    public TransferRiskAssessment(AccountQuery accounts, TransactionHistory history, Clock clock,
                                 PreTransferAdvisory advisory) {
        this(accounts, history, clock, advisory, DEFAULT_BUDGET, AdvisoryAssessmentTracePort.NO_OP);
    }

    public TransferRiskAssessment(AccountQuery accounts, TransactionHistory history, Clock clock,
                                 PreTransferAdvisory advisory, Duration budget) {
        this(accounts, history, clock, advisory, budget, AdvisoryAssessmentTracePort.NO_OP);
    }

    public TransferRiskAssessment(AccountQuery accounts, TransactionHistory history, Clock clock,
                                 PreTransferAdvisory advisory, Duration budget,
                                 AdvisoryAssessmentTracePort tracePort) {
        this.accounts = Objects.requireNonNull(accounts);
        this.history = Objects.requireNonNull(history);
        this.clock = Objects.requireNonNull(clock);
        this.advisory = Objects.requireNonNull(advisory);
        this.budget = Objects.requireNonNull(budget);
        this.tracePort = Objects.requireNonNull(tracePort);
    }

    public record ScenarioV4Result(String status, PreTransferAdvisory.WarningLevel warningLevel,
                                   PreTransferAdvisory.ScenarioDecision decision, List<String> reasons) { }

    public ScenarioV4Result assessScenarioV4(
            TransferActor actor, String sourceId, Destination destination, BigDecimal amount,
            String purpose, String draftId, PreTransferAdvisory.ScenarioConfig config, boolean includeClassifier) {
        if (actor.customerId() == null || !actor.hasAuthority("ROLE_CUSTOMER") || !actor.hasAuthority("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        long source = parseId(sourceId);
        if (amount == null || amount.signum() <= 0) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        if (!capacity.tryAcquire()) throw new IllegalStateException("Scenario capacity unavailable");
        long start = System.nanoTime();
        long deadline = start + budget.toNanos();
        try {
            accounts.assertOwnership(source, actor.customerId(), actor.correlationId());
            var target = lookup(destination).orElseThrow(() -> new BankingBusinessException(ErrorCode.ACCOUNT_NOT_FOUND));
            if (source == target.accountId()) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
            if (target.status() != AccountQuery.Status.ACTIVE) throw new BankingBusinessException(ErrorCode.ACCOUNT_INACTIVE);
            var now = clock.instant();
            long remaining = deadline - System.nanoTime();
            if (remaining <= 0) throw new IllegalStateException("Scenario budget exhausted");
            var opt = history.advisoryScenarioFacts(actor.customerId(), source, target.accountId(), amount,
                    now.minus(Duration.ofDays(90)), now, Duration.ofNanos(remaining), Duration.ofHours(12),
                    config.burstWindow(), new BigDecimal("0.10"));
            if (opt.isEmpty() || deadline - System.nanoTime() <= 0) throw new IllegalStateException("Scenario facts unavailable");
            var x = opt.get();
            var pair = new PreTransferAdvisory.ScenarioPair(x.pairComplete(),
                    x.pairRecentCount(), x.pairRecentSum(), x.latestAgeSeconds() == null ? null : Duration.ofSeconds(x.latestAgeSeconds()),
                    x.latestAmount(), x.pairBaselineCount(), x.pairBaselineDays(), x.pairMedian(),
                    x.pairMedianGapSeconds() == null ? null : Duration.ofSeconds(x.pairMedianGapSeconds()),
                    x.burstCount(), x.burstSum());
            boolean same = target.customerId() == actor.customerId();
            var incoming = new PreTransferAdvisory.ScenarioIncoming(x.incomingComplete(),
                    x.incomingMatches(), x.distinctCounterparty(), x.incomingSameCustomer(), same);
            var decision = advisory.evaluateScenario(
                    new PreTransferAdvisory.ScenarioFacts(amount, x.sourceMedian(),
                            x.sourceCount(), x.recipientCount(), same, pair, incoming),
                    config);
            String ruleStatus = decision.isPresent() ? "WARNING"
                    : !x.pairComplete() || !x.incomingComplete()
                            || (x.incomingMatches() == 1 && (x.distinctCounterparty() == null || x.incomingSameCustomer() == null))
                            ? "UNAVAILABLE"
                    : x.sourceCount() < config.minimumSourceCount() || x.sourceMedian() == null ? "INSUFFICIENT_HISTORY"
                    : "NO_WARNING";
            int ruleMs = (int) Duration.ofNanos(System.nanoTime() - start).toMillis();
            PreTransferAdvisory.DetailedResult crossCheck = null;
            var features = new PreTransferAdvisory.Features(amount, x.sourceMedian(), x.sourceCount(),
                    x.recipientCount(), PreTransferAdvisory.Context.unknown(), purpose);
            boolean burstTriggered = false;
            boolean burstEvaluationRequired = "NO_WARNING".equals(ruleStatus);
            boolean burstEvaluated = !burstEvaluationRequired;
            if (!"UNAVAILABLE".equals(ruleStatus)) {
                try {
                    long left = deadline - System.nanoTime() - (includeClassifier ? RESERVE.toNanos() : 0L);
                    if (left > 0) {
                        var activity = history.advisory(actor.customerId(), source, target.accountId(),
                                now.minus(Duration.ofDays(90)), now, Duration.ofNanos(left)).activity();
                        java.util.Optional<java.time.Instant> openedAtOpt = includeClassifier
                                ? accounts.findAccountOpenedAt(target.accountId())
                                : java.util.Optional.empty();
                        Long age = openedAtOpt
                                .filter(opened -> !opened.isAfter(now))
                                .map(opened -> Duration.between(opened, now).toDays()).orElse(null);
                        PreTransferAdvisory.RecipientActivity recipientActivity = null;
                        if (includeClassifier) {
                            long recipientLeft = deadline - System.nanoTime() - RESERVE.toNanos();
                            recipientActivity = loadRecipientActivity(
                                    target.accountId(), target.customerId(), openedAtOpt.orElse(null), now, recipientLeft);
                        }
                        if (activity != null) {
                            features = new PreTransferAdvisory.Features(amount, x.sourceMedian(),
                                    x.sourceCount(), x.recipientCount(), context(same, age, activity, recipientActivity), purpose);
                            burstEvaluated = burstEvaluationRequired;
                            if (burstEvaluationRequired && x.sourceMedian() != null && x.sourceCount() >= config.minimumSourceCount()
                                    && activity.historicalMaxCount10m() > 0
                                    && activity.customerCount10m() + 1 >= 2
                                    && activity.customerCount10m() + 1 > activity.historicalMaxCount10m()
                                    && activity.customerAmount10m().add(amount)
                                            .compareTo(x.sourceMedian().multiply(config.sourceMultiplier())) >= 0) {
                                burstTriggered = true;
                                ruleStatus = "WARNING";
                            }
                        }
                        if (burstEvaluationRequired && !burstEvaluated && "NO_WARNING".equals(ruleStatus)) {
                            ruleStatus = "UNAVAILABLE";
                        }
                        if (includeClassifier) {
                            var scorerReasons = scenarioScorerReasons(decision.orElse(null), burstTriggered);
                            var scenarioContext = scenarioContext(decision.orElse(null), x);
                            ruleMs = (int) Duration.ofNanos(System.nanoTime() - start).toMillis();
                            crossCheck = advisory.crossCheckDual(features, PreTransferAdvisory.Status.valueOf(ruleStatus),
                                    scorerReasons, scenarioContext,
                                    Duration.ofNanos(Math.max(0, deadline - System.nanoTime() - RESERVE.toNanos())));
                        }
                    }
                } catch (RuntimeException unavailable) {
                    // Enrichment/provider failure never discards the already computed rule result.
                }
            }
            if (burstEvaluationRequired && !burstEvaluated && "NO_WARNING".equals(ruleStatus)) {
                ruleStatus = "UNAVAILABLE";
            }
            if (crossCheck == null) {
                ruleMs = (int) Duration.ofNanos(System.nanoTime() - start).toMillis();
            }
            List<String> ruleReasons = burstTriggered ? List.of("UNUSUAL_TRANSFER_BURST") : List.of();
            boolean providerValid = crossCheck != null
                    && crossCheck.trace().classifierStatus() == PreTransferAdvisory.ClassifierStatus.SUCCESS
                    && crossCheck.trace().classifierThreshold() != null
                    && crossCheck.trace().classifierRedThreshold() != null
                    && crossCheck.result().systemOneScore().isPresent();
            String finalStatus;
            PreTransferAdvisory.WarningLevel warningLevel;
            PreTransferAdvisory.DecisionSource decisionSource;
            PreTransferAdvisory.ScenarioDecision effectiveDecision;
            List<String> effectiveReasons;
            if (providerValid) {
                double score = crossCheck.result().systemOneScore().getAsDouble();
                double yellow = crossCheck.trace().classifierThreshold();
                double red = crossCheck.trace().classifierRedThreshold();
                decisionSource = PreTransferAdvisory.DecisionSource.PROVIDER;
                if (score >= red) {
                    finalStatus = "WARNING";
                    warningLevel = PreTransferAdvisory.WarningLevel.RED;
                    effectiveDecision = decision.orElse(null);
                    effectiveReasons = ruleReasons;
                } else if (score >= yellow) {
                    finalStatus = "WARNING";
                    warningLevel = PreTransferAdvisory.WarningLevel.YELLOW;
                    effectiveDecision = decision.orElse(null);
                    effectiveReasons = ruleReasons;
                } else {
                    finalStatus = "NO_WARNING";
                    warningLevel = PreTransferAdvisory.WarningLevel.NONE;
                    effectiveDecision = null;
                    effectiveReasons = List.of();
                }
            } else {
                finalStatus = ruleStatus;
                if ("WARNING".equals(ruleStatus)) {
                    warningLevel = PreTransferAdvisory.WarningLevel.YELLOW;
                    decisionSource = PreTransferAdvisory.DecisionSource.RULE;
                    effectiveDecision = decision.orElse(null);
                    effectiveReasons = ruleReasons;
                } else if ("NO_WARNING".equals(ruleStatus)) {
                    warningLevel = PreTransferAdvisory.WarningLevel.NONE;
                    decisionSource = PreTransferAdvisory.DecisionSource.RULE;
                    effectiveDecision = null;
                    effectiveReasons = List.of();
                } else {
                    warningLevel = PreTransferAdvisory.WarningLevel.NONE;
                    decisionSource = PreTransferAdvisory.DecisionSource.NONE;
                    effectiveDecision = null;
                    effectiveReasons = List.of();
                }
            }
            recordScenarioTrace(actor, source, target.accountId(), same, amount, purpose, draftId,
                    decision.orElse(null), ruleStatus, finalStatus, warningLevel, decisionSource,
                    ruleReasons, now, ruleMs,
                    (int) Duration.ofNanos(System.nanoTime() - start).toMillis(), config, includeClassifier,
                    true, "scenarios-v4", crossCheck, features,
                    warningLevel != PreTransferAdvisory.WarningLevel.NONE, x);
            return new ScenarioV4Result(finalStatus, warningLevel, effectiveDecision, effectiveReasons);
        } catch (QueryTimeoutException timeout) {
            throw new IllegalStateException("Scenario query timed out", timeout);
        } finally {
            capacity.release();
        }
    }

    public record ScenarioResult(String status, PreTransferAdvisory.ScenarioDecision decision,
                                 boolean reviewRecommended, List<String> reasons) {
        public ScenarioResult(String status, PreTransferAdvisory.ScenarioDecision decision,
                              boolean reviewRecommended) {
            this(status, decision, reviewRecommended, List.of());
        }
    }

    public ScenarioResult assessScenario(
            TransferActor actor, String sourceId, Destination destination, BigDecimal amount,
            String purpose, String draftId, PreTransferAdvisory.ScenarioConfig config) {
        return assessScenario(actor, sourceId, destination, amount, purpose, draftId, config, false, false);
    }

    public ScenarioResult assessScenario(
            TransferActor actor, String sourceId, Destination destination, BigDecimal amount,
            String purpose, String draftId, PreTransferAdvisory.ScenarioConfig config,
            boolean includeClassifier) {
        return assessScenario(actor, sourceId, destination, amount, purpose, draftId, config, includeClassifier, false);
    }

    public ScenarioResult assessScenario(
            TransferActor actor, String sourceId, Destination destination, BigDecimal amount,
            String purpose, String draftId, PreTransferAdvisory.ScenarioConfig config,
            boolean includeClassifier, boolean includeCustomerBurst) {
        if (actor.customerId() == null || !actor.hasAuthority("ROLE_CUSTOMER") || !actor.hasAuthority("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        long source = parseId(sourceId);
        if (amount == null || amount.signum() <= 0) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        if (!capacity.tryAcquire()) throw new IllegalStateException("Scenario capacity unavailable");
        long start = System.nanoTime();
        long deadline = start + budget.toNanos();
        try {
            accounts.assertOwnership(source, actor.customerId(), actor.correlationId());
            var target = lookup(destination).orElseThrow(() -> new BankingBusinessException(ErrorCode.ACCOUNT_NOT_FOUND));
            if (source == target.accountId()) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
            if (target.status() != AccountQuery.Status.ACTIVE) throw new BankingBusinessException(ErrorCode.ACCOUNT_INACTIVE);
            var now = clock.instant();
            long remaining = deadline - System.nanoTime();
            if (remaining <= 0) throw new IllegalStateException("Scenario budget exhausted");
            var opt = history.advisoryScenarioFacts(actor.customerId(), source, target.accountId(), amount,
                    now.minus(Duration.ofDays(90)), now, Duration.ofNanos(remaining), Duration.ofHours(12),
                    config.burstWindow(), new BigDecimal("0.10"));
            if (opt.isEmpty() || deadline - System.nanoTime() <= 0) throw new IllegalStateException("Scenario facts unavailable");
            var x = opt.get();
            var pair = new PreTransferAdvisory.ScenarioPair(x.pairComplete(),
                    x.pairRecentCount(), x.pairRecentSum(), x.latestAgeSeconds() == null ? null : Duration.ofSeconds(x.latestAgeSeconds()),
                    x.latestAmount(), x.pairBaselineCount(), x.pairBaselineDays(), x.pairMedian(),
                    x.pairMedianGapSeconds() == null ? null : Duration.ofSeconds(x.pairMedianGapSeconds()),
                    x.burstCount(), x.burstSum());
            boolean same = target.customerId() == actor.customerId();
            // In this simulated bank customer IDs identify distinct counterparties.
            var incoming = new PreTransferAdvisory.ScenarioIncoming(x.incomingComplete(),
                    x.incomingMatches(), x.distinctCounterparty(), x.incomingSameCustomer(), same);
            var decision = advisory.evaluateScenario(
                    new PreTransferAdvisory.ScenarioFacts(amount, x.sourceMedian(),
                            x.sourceCount(), x.recipientCount(), same, pair, incoming),
                    config);
            String status = decision.isPresent() ? "WARNING"
                    : !x.pairComplete() || !x.incomingComplete()
                            || (x.incomingMatches() == 1 && (x.distinctCounterparty() == null || x.incomingSameCustomer() == null))
                            ? "UNAVAILABLE"
                    : x.sourceCount() < config.minimumSourceCount() || x.sourceMedian() == null ? "INSUFFICIENT_HISTORY"
                    : "NO_WARNING";
            int ruleMs = (int) Duration.ofNanos(System.nanoTime() - start).toMillis();
            PreTransferAdvisory.DetailedResult crossCheck = null;
            var features = new PreTransferAdvisory.Features(amount, x.sourceMedian(), x.sourceCount(),
                    x.recipientCount(), PreTransferAdvisory.Context.unknown(), purpose);
            boolean burstTriggered = false;
            boolean burstEvaluationRequired = includeCustomerBurst && "NO_WARNING".equals(status);
            boolean burstEvaluated = !burstEvaluationRequired;
            boolean needActivity = !"UNAVAILABLE".equals(status)
                    && (includeClassifier || (includeCustomerBurst && "NO_WARNING".equals(status)));
            if (needActivity) {
                try {
                    long left = deadline - System.nanoTime() - (includeClassifier ? RESERVE.toNanos() : 0L);
                    if (left > 0) {
                        var activity = history.advisory(actor.customerId(), source, target.accountId(),
                                now.minus(Duration.ofDays(90)), now, Duration.ofNanos(left)).activity();
                        java.util.Optional<java.time.Instant> openedAtOpt = includeClassifier
                                ? accounts.findAccountOpenedAt(target.accountId())
                                : java.util.Optional.empty();
                        Long age = openedAtOpt
                                .filter(opened -> !opened.isAfter(now))
                                .map(opened -> Duration.between(opened, now).toDays()).orElse(null);
                        PreTransferAdvisory.RecipientActivity recipientActivity = null;
                        if (includeClassifier) {
                            long recipientLeft = deadline - System.nanoTime() - RESERVE.toNanos();
                            recipientActivity = loadRecipientActivity(
                                    target.accountId(), target.customerId(), openedAtOpt.orElse(null), now, recipientLeft);
                        }
                        if (activity != null) {
                            features = new PreTransferAdvisory.Features(amount, x.sourceMedian(),
                                    x.sourceCount(), x.recipientCount(), context(same, age, activity, recipientActivity), purpose);
                            burstEvaluated = includeCustomerBurst && "NO_WARNING".equals(status);
                            if (burstEvaluationRequired && x.sourceMedian() != null && x.sourceCount() >= config.minimumSourceCount()
                                    && activity.historicalMaxCount10m() > 0
                                    && activity.customerCount10m() + 1 >= 2
                                    && activity.customerCount10m() + 1 > activity.historicalMaxCount10m()
                                    && activity.customerAmount10m().add(amount)
                                            .compareTo(x.sourceMedian().multiply(config.sourceMultiplier())) >= 0) {
                                burstTriggered = true;
                                status = "WARNING";
                            }
                        }
                        if (burstEvaluationRequired && !burstEvaluated && "NO_WARNING".equals(status)) {
                            status = "UNAVAILABLE";
                        }
                        if (includeClassifier) {
                            var scorerReasons = scenarioScorerReasons(decision.orElse(null), burstTriggered);
                            var scenarioContext = scenarioContext(decision.orElse(null), x);
                            ruleMs = (int) Duration.ofNanos(System.nanoTime() - start).toMillis();
                            crossCheck = advisory.crossCheck(features, PreTransferAdvisory.Status.valueOf(status),
                                    scorerReasons, scenarioContext,
                                    Duration.ofNanos(Math.max(0, deadline - System.nanoTime() - RESERVE.toNanos())));
                        }
                    }
                } catch (RuntimeException unavailable) {
                    // Enrichment/provider failure never discards the already computed scenario.
                }
            }
            if (burstEvaluationRequired && !burstEvaluated && "NO_WARNING".equals(status)) {
                status = "UNAVAILABLE";
            }
            if (crossCheck == null) {
                ruleMs = (int) Duration.ofNanos(System.nanoTime() - start).toMillis();
            }
            List<String> reasons = burstTriggered ? List.of("UNUSUAL_TRANSFER_BURST") : List.of();
            boolean recommended = (decision.isPresent() || burstTriggered) && crossCheck != null
                    && crossCheck.trace().classifierStatus() == PreTransferAdvisory.ClassifierStatus.SUCCESS
                    && crossCheck.trace().classifierThreshold() != null
                    && crossCheck.result().systemOneScore().orElse(-1) >= crossCheck.trace().classifierThreshold();
            recordScenarioTrace(actor, source, target.accountId(), same, amount, purpose, draftId,
                    decision.orElse(null), status, status, null, null, reasons, now, ruleMs,
                    (int) Duration.ofNanos(System.nanoTime() - start).toMillis(), config, includeClassifier,
                    includeCustomerBurst, includeCustomerBurst ? "scenarios-v3" : (includeClassifier ? "scenarios-v2" : "scenarios-v1"),
                    crossCheck, features, recommended, x);
            return new ScenarioResult(status, decision.orElse(null), recommended, reasons);
        } catch (QueryTimeoutException timeout) {
            throw new IllegalStateException("Scenario query timed out", timeout);
        } finally {
            capacity.release();
        }
    }

    private static List<PreTransferAdvisory.Reason> scenarioScorerReasons(
            PreTransferAdvisory.ScenarioDecision decision, boolean burstTriggered) {
        if (burstTriggered) {
            return List.of(PreTransferAdvisory.Reason.UNUSUAL_TRANSFER_BURST);
        }
        if (decision == null) {
            return List.of();
        }
        return switch (decision.scenario()) {
            case C1 -> List.of(
                    PreTransferAdvisory.Reason.NEW_RECIPIENT,
                    PreTransferAdvisory.Reason.AMOUNT_ABOVE_BASELINE);
            // Pair and incoming scenarios have their own case code and cannot be expressed as baseline reasons.
            case C2, C3, C4, C5 -> List.of();
        };
    }

    private static PreTransferAdvisory.ScenarioContext scenarioContext(
            PreTransferAdvisory.ScenarioDecision decision,
            TransactionHistory.ScenarioFacts facts) {
        return new PreTransferAdvisory.ScenarioContext(
                PreTransferAdvisory.SCENARIO_POLICY_VERSION,
                decision == null ? null : decision.scenario().name(),
                facts.pairRecentCount(), facts.pairRecentSum(), facts.latestAgeSeconds(), facts.latestAmount(),
                facts.pairBaselineCount(), facts.pairBaselineDays(), facts.pairMedian(), facts.pairMedianGapSeconds(),
                facts.burstCount(), facts.burstSum(), facts.pairComplete(), facts.incomingComplete(),
                facts.incomingMatches(), facts.distinctCounterparty(), facts.incomingSameCustomer());
    }

    private void recordScenarioTrace(TransferActor actor, long source, long destination, boolean same, BigDecimal amount,
            String purpose, String draftId, PreTransferAdvisory.ScenarioDecision decision,
            String ruleStatus, String finalStatus, PreTransferAdvisory.WarningLevel warningLevel,
            PreTransferAdvisory.DecisionSource decisionSource, List<String> reasons, java.time.Instant now,
            int ruleMs, int elapsedMs, PreTransferAdvisory.ScenarioConfig config, boolean combined,
            boolean includeCustomerBurst, String capability, PreTransferAdvisory.DetailedResult crossCheck,
            PreTransferAdvisory.Features features, boolean recommended, TransactionHistory.ScenarioFacts facts) {
        try {
            var policy = new LinkedHashMap<String, Object>();
            policy.put("policyVersion", PreTransferAdvisory.SCENARIO_POLICY_VERSION);
            policy.put("capability", capability);
            policy.put("providerPromptVersion", PreTransferAdvisory.PROVIDER_PROMPT_VERSION);
            policy.put("providerFeatureVersion", PreTransferAdvisory.PROVIDER_FEATURE_VERSION);
            policy.put("providerScenarioFactsVersion", PreTransferAdvisory.SCENARIO_FACTS_VERSION);
            policy.put("caseCode", decision == null ? "NONE" : decision.scenario().name());
            policy.put("minimumAmount", config.minimumAmount());
            policy.put("minimumJump", config.minimumJump());
            policy.put("burstSum", config.burstSum());
            policy.put("reviewRecommended", recommended);
            if (warningLevel != null) policy.put("warningLevel", warningLevel.name());
            if (decisionSource != null) policy.put("decisionSource", decisionSource.name());
            policy.put("minimumSourceCount", config.minimumSourceCount());
            policy.put("sourceMultiplier", config.sourceMultiplier());
            policy.put("jumpMultiplier", config.jumpMultiplier());
            policy.put("recentWindowSeconds", config.recentWindow().toSeconds());
            policy.put("burstCount", config.burstCount());
            policy.put("burstWindowSeconds", config.burstWindow().toSeconds());
            policy.put("baselineCount", config.baselineCount());
            policy.put("baselineDays", config.baselineDays());
            policy.put("pairMultiplier", config.pairMultiplier());
            policy.put("rhythmMultiplier", config.rhythmMultiplier());
            var classifierTrace = crossCheck == null ? null : crossCheck.trace();
            var featureMap = new LinkedHashMap<String, Object>();
            featureMap.put("pairComplete", facts.pairComplete());
            featureMap.put("pairRecentCount", facts.pairRecentCount());
            featureMap.put("pairRecentSum", facts.pairRecentSum());
            featureMap.put("pairLatestAgeSeconds", facts.latestAgeSeconds());
            featureMap.put("pairLatestAmount", facts.latestAmount());
            featureMap.put("pairBaselineCount", facts.pairBaselineCount());
            featureMap.put("pairBaselineDays", facts.pairBaselineDays());
            featureMap.put("pairBaselineMedian", facts.pairMedian());
            featureMap.put("pairBaselineMedianGapSeconds", facts.pairMedianGapSeconds());
            featureMap.put("pairBurstPriorCount", facts.burstCount());
            featureMap.put("pairBurstPriorSum", facts.burstSum());
            featureMap.put("incomingComplete", facts.incomingComplete());
            featureMap.put("incomingMatchingCount", facts.incomingMatches());
            featureMap.put("incomingDistinctCounterparty", facts.distinctCounterparty());
            featureMap.put("incomingSenderSameCustomer", facts.incomingSameCustomer());
            featureMap.put("historyCount", features.historyCount());
            featureMap.put("historyMedianAmount", features.medianAmount());
            featureMap.put("priorRecipientTransfers", features.recipientTransferCount());
            featureMap.put("destinationIsSameCustomer", same);
            featureMap.put("destinationAgeDays", features.context().destinationAgeDays());
            featureMap.put("transfersToRecipient24h", features.context().transfersToRecipient24h());
            featureMap.put("amountToRecipient24h", features.context().amountToRecipient24h());
            featureMap.put("recipientIncomingCount24h", features.context().incomingCount24h());
            featureMap.put("recipientDistinctSenders24h", features.context().distinctSenders24h());
            featureMap.put("recipientIncomingAmount24h", features.context().incomingAmount24h());
            featureMap.put("customerTransferCount10m", features.context().customerCount10m());
            featureMap.put("customerTransferAmount10m", features.context().customerAmount10m());
            featureMap.put("customerDistinctRecipients10m", features.context().distinctRecipients10m());
            featureMap.put("historicalMaxTransferCount10m", features.context().historicalMaxCount10m());
            if (features.context().recipientActivity() != null) {
                featureMap.put("recipientActivity", recipientActivitySnapshot(features.context().recipientActivity()));
            }
            List<String> sources;
            if (decisionSource == PreTransferAdvisory.DecisionSource.PROVIDER) {
                sources = "WARNING".equals(ruleStatus) ? List.of("RULE", "SYSTEMONE") : List.of("SYSTEMONE");
            } else if (decisionSource == PreTransferAdvisory.DecisionSource.RULE) {
                sources = List.of("RULE");
            } else if (decisionSource == PreTransferAdvisory.DecisionSource.NONE) {
                sources = List.of();
            } else {
                sources = recommended ? List.of("RULE", "SYSTEMONE") : List.of("RULE");
            }
            tracePort.recordAsync(new AdvisoryAssessmentTracePort.TraceRecord(
                    draftId == null ? UUID.randomUUID().toString() : draftId, combined ? "COMBINED" : "RULE_ONLY", actor.customerId(), actor.userId(),
                    source, destination, same, amount, "VND", purpose,
                    PreTransferAdvisory.SCENARIO_POLICY_VERSION,
                    featureMap, ruleStatus, reasons, null, policy,
                    classifierTrace == null ? "SKIPPED" : classifierTrace.classifierStatus().name(),
                    classifierTrace == null ? null : classifierTrace.classifierModel(),
                    classifierTrace == null ? null : classifierTrace.promptVersion(),
                    classifierTrace == null ? null : classifierTrace.classifierConfigVersion(),
                    classifierTrace == null ? null : classifierTrace.classifierThreshold(),
                    classifierTrace == null ? null : classifierTrace.classifierHttpStatus(),
                    crossCheck == null || crossCheck.result().systemOneScore().isEmpty() ? null
                            : crossCheck.result().systemOneScore().getAsDouble(),
                    ruleMs, classifierTrace == null ? null : classifierTrace.classifierDurationMs(), elapsedMs, finalStatus,
                    sources, actor.correlationId() == null ? UUID.randomUUID().toString() : actor.correlationId(),
                    actor.requestId(), now,
                    warningLevel == null ? null : warningLevel.name(),
                    decisionSource == null ? null : decisionSource.name(),
                    classifierTrace == null ? null : classifierTrace.classifierRedThreshold()));
        } catch (RuntimeException ignored) {
            // Trace is best effort and must not block the advisory.
        }
    }

    private static PreTransferAdvisory.Context context(boolean same, Long age,
            TransactionHistory.AdvisoryActivity a, PreTransferAdvisory.RecipientActivity recipientActivity) {
        return new PreTransferAdvisory.Context(same, age, a.transfersToRecipient(), a.amountToRecipient(),
                a.incomingCount(), a.distinctSenders(), a.incomingAmount(), a.customerCount10m(),
                a.customerAmount10m(), a.distinctRecipients10m(), a.historicalMaxCount10m(), recipientActivity);
    }

    private PreTransferAdvisory.RecipientActivity loadRecipientActivity(
            long recipientAccountId, long recipientOwnerId, java.time.Instant openedAt,
            java.time.Instant evaluationTime, long remainingNanos) {
        if (remainingNanos <= 0) {
            return PreTransferAdvisory.RecipientActivity.unavailable();
        }
        try {
            var opt = history.advisoryRecipientActivity(
                    recipientAccountId, recipientOwnerId, openedAt, evaluationTime, Duration.ofNanos(remainingNanos));
            if (opt.isEmpty()) {
                return PreTransferAdvisory.RecipientActivity.unavailable();
            }
            var proj = opt.get();
            var cur = proj.currentWindow() == null ? null : new RecipientActivityMetrics.CurrentSample(
                    proj.currentWindow().externalIncomingCount24h(),
                    proj.currentWindow().externalIncomingAmount24h(),
                    proj.currentWindow().externalDistinctSenders24h(),
                    proj.currentWindow().externalOutgoingCount24h(),
                    proj.currentWindow().externalOutgoingAmount24h(),
                    proj.currentWindow().externalDistinctRecipients24h(),
                    proj.currentWindow().sameOwnerIncomingCount24h(),
                    proj.currentWindow().sameOwnerOutgoingCount24h());
            var baseline = proj.baselineWindows() == null ? List.<RecipientActivityMetrics.BaselineSample>of()
                    : proj.baselineWindows().stream()
                            .map(w -> new RecipientActivityMetrics.BaselineSample(
                                    w.windowIndex(),
                                    w.externalIncomingCount(),
                                    w.externalIncomingAmount(),
                                    w.externalOutgoingCount(),
                                    w.externalOutgoingAmount()))
                            .toList();
            return RecipientActivityMetrics.summarize(
                    proj.currentWindowComplete(),
                    cur,
                    proj.baselineQueryComplete(),
                    openedAt != null,
                    baseline);
        } catch (RuntimeException unavailable) {
            return PreTransferAdvisory.RecipientActivity.unavailable();
        }
    }

    private static Map<String, Object> recipientActivitySnapshot(PreTransferAdvisory.RecipientActivity ra) {
        var map = new LinkedHashMap<String, Object>();
        map.put("version", ra.activityVersion());
        map.put("currentWindowComplete", ra.currentWindowComplete());
        map.put("baselineStatus", ra.baselineStatus().name());
        map.put("baselineAvailableWindows", ra.baselineAvailableWindows());
        map.put("externalIncomingCount24h", ra.externalIncomingCount24h());
        map.put("externalIncomingAmount24h", ra.externalIncomingAmount24h());
        map.put("externalDistinctSenders24h", ra.externalDistinctSenders24h());
        map.put("externalOutgoingCount24h", ra.externalOutgoingCount24h());
        map.put("externalOutgoingAmount24h", ra.externalOutgoingAmount24h());
        map.put("externalDistinctRecipients24h", ra.externalDistinctRecipients24h());
        map.put("sameOwnerIncomingCount24h", ra.sameOwnerIncomingCount24h());
        map.put("sameOwnerOutgoingCount24h", ra.sameOwnerOutgoingCount24h());
        map.put("baselineIncomingActiveWindows", ra.baselineIncomingActiveWindows());
        map.put("baselineOutgoingActiveWindows", ra.baselineOutgoingActiveWindows());
        map.put("baselineIncomingCountMedian", ra.baselineIncomingCountMedian());
        map.put("baselineIncomingAmountMedian", ra.baselineIncomingAmountMedian());
        map.put("baselineOutgoingCountMedian", ra.baselineOutgoingCountMedian());
        map.put("baselineOutgoingAmountMedian", ra.baselineOutgoingAmountMedian());
        map.put("incomingCountRatio", ra.incomingCountRatio());
        map.put("incomingAmountRatio", ra.incomingAmountRatio());
        map.put("outgoingCountRatio", ra.outgoingCountRatio());
        map.put("outgoingAmountRatio", ra.outgoingAmountRatio());
        return map;
    }

    public PreTransferAdvisory.Result assess(TransferActor actor, String sourceId,
                                                    String destinationId, BigDecimal amount) {
        return assess(actor, sourceId, new Destination(DestinationType.ACCOUNT_ID, destinationId), amount);
    }

    public PreTransferAdvisory.Result assess(TransferActor actor, String sourceId,
                                                    Destination destination, BigDecimal amount) {
        return assess(actor, sourceId, destination, amount, true);
    }

    public PreTransferAdvisory.Result assess(TransferActor actor, String sourceId,
            Destination destination, BigDecimal amount, boolean includeClassifier) {
        return assess(actor, sourceId, destination, amount, includeClassifier, "UNKNOWN");
    }

    public PreTransferAdvisory.Result assess(TransferActor actor, String sourceId,
            Destination destination, BigDecimal amount, boolean includeClassifier, String purposeCategory) {
        return assess(actor, sourceId, destination, amount, includeClassifier, purposeCategory, null);
    }

    public PreTransferAdvisory.Result assess(TransferActor actor, String sourceId,
            Destination destination, BigDecimal amount, boolean includeClassifier, String purposeCategory,
            String draftId) {
        com.simulatedbank.banking.transfer.domain.TransferPurpose.valueOf(purposeCategory);
        if (actor.customerId() == null || !actor.hasAuthority("ROLE_CUSTOMER")
                || !actor.hasAuthority("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        long source = parseId(sourceId);
        if (amount == null || amount.signum() <= 0) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        String resolvedDraftId = (draftId == null || draftId.isBlank()) ? UUID.randomUUID().toString() : draftId;
        if (!capacity.tryAcquire()) return UNAVAILABLE;
        long deadline = System.nanoTime() + budget.toNanos();
        try {
            return assessWithinBudget(actor, source, destination, amount, deadline, includeClassifier,
                    purposeCategory, resolvedDraftId);
        } catch (QueryTimeoutException timeout) {
            return UNAVAILABLE;
        } finally {
            capacity.release();
        }
    }

    private PreTransferAdvisory.Result assessWithinBudget(TransferActor actor, long source,
            Destination destination, BigDecimal amount, long deadline, boolean includeClassifier,
            String purposeCategory, String draftId) {
        accounts.assertOwnership(source, actor.customerId(), actor.correlationId());
        if (deadline - System.nanoTime() <= 0) return UNAVAILABLE;
        var destinationAccount = lookup(destination)
                .orElseThrow(() -> new BankingBusinessException(ErrorCode.ACCOUNT_NOT_FOUND));
        long destinationId = destinationAccount.accountId();
        if (source == destinationId) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        if (destinationAccount.status() != AccountQuery.Status.ACTIVE) {
            throw new BankingBusinessException(ErrorCode.ACCOUNT_INACTIVE);
        }
        var now = clock.instant();
        var openedAtOpt = accounts.findAccountOpenedAt(destinationId);
        Long ageDays = openedAtOpt
                .filter(opened -> !opened.isAfter(now))
                .map(opened -> Duration.between(opened, now).toDays()).orElse(null);
        long remaining = deadline - System.nanoTime();
        if (remaining <= 0) return UNAVAILABLE;
        var facts = history.advisory(actor.customerId(), source, destinationId,
                now.minus(Duration.ofDays(90)), now, Duration.ofNanos(remaining));
        if (deadline - System.nanoTime() <= 0) return UNAVAILABLE;
        var activity = facts.activity();
        PreTransferAdvisory.RecipientActivity recipientActivity = includeClassifier
                ? loadRecipientActivity(destinationId, destinationAccount.customerId(),
                        openedAtOpt.orElse(null), now, deadline - System.nanoTime() - RESERVE.toNanos())
                : null;
        boolean sameCustomer = destinationAccount.customerId() == actor.customerId();
        var context = new PreTransferAdvisory.Context(sameCustomer,
                ageDays, activity == null ? null : activity.transfersToRecipient(),
                activity == null ? null : activity.amountToRecipient(),
                activity == null ? null : activity.incomingCount(),
                activity == null ? null : activity.distinctSenders(),
                activity == null ? null : activity.incomingAmount(),
                activity == null ? null : activity.customerCount10m(),
                activity == null ? null : activity.customerAmount10m(),
                activity == null ? null : activity.distinctRecipients10m(),
                activity == null ? null : activity.historicalMaxCount10m(),
                recipientActivity);
        var features = new PreTransferAdvisory.Features(amount, facts.medianAmount(),
                facts.historyCount(), facts.recipientTransferCount(), context, purposeCategory);
        // The classifier gets only what is left of the advisory budget, less a tail reserved for
        // building and returning the answer. Without the reserve, an external call that burns the
        // whole budget would report UNAVAILABLE even though the rule already had a warning.
        long classifierBudget = deadline - System.nanoTime() - RESERVE.toNanos();
        var detailed = advisory.assessDetailed(features, Duration.ofNanos(Math.max(0, classifierBudget)), includeClassifier);
        var result = detailed.result();
        if (deadline - System.nanoTime() <= 0) {
            recordTraceFailOpen(actor, source, destinationId, sameCustomer, amount, purposeCategory,
                    draftId, includeClassifier, features, UNAVAILABLE, detailed.trace(), now);
            return UNAVAILABLE;
        }
        recordTraceFailOpen(actor, source, destinationId, sameCustomer, amount, purposeCategory,
                draftId, includeClassifier, features, result, detailed.trace(), now);
        return result;
    }

    private void recordTraceFailOpen(TransferActor actor, long sourceId, long destinationId, boolean sameCustomer,
            BigDecimal amount, String purposeCategory, String draftId, boolean includeClassifier,
            PreTransferAdvisory.Features features, PreTransferAdvisory.Result result,
            PreTransferAdvisory.TraceDetails trace, java.time.Instant now) {
        try {
            var featureMap = new LinkedHashMap<String, Object>();
            featureMap.put("historyCount", features.historyCount());
            featureMap.put("historyMedianAmount", features.medianAmount());
            featureMap.put("recipientIsNew", features.recipientTransferCount() == 0);
            featureMap.put("priorRecipientTransfers", features.recipientTransferCount());
            featureMap.put("destinationIsSameCustomer", sameCustomer);
            featureMap.put("destinationAgeDays", features.context().destinationAgeDays());
            featureMap.put("transfersToRecipient24h", features.context().transfersToRecipient24h());
            featureMap.put("amountToRecipient24h", features.context().amountToRecipient24h());
            featureMap.put("recipientIncomingCount24h", features.context().incomingCount24h());
            featureMap.put("recipientDistinctSenders24h", features.context().distinctSenders24h());
            featureMap.put("recipientIncomingAmount24h", features.context().incomingAmount24h());
            featureMap.put("customerTransferCount10m", features.context().customerCount10m());
            featureMap.put("customerTransferAmount10m", features.context().customerAmount10m());
            featureMap.put("customerDistinctRecipients10m", features.context().distinctRecipients10m());
            featureMap.put("historicalMaxTransferCount10m", features.context().historicalMaxCount10m());
            if (features.context().recipientActivity() != null) {
                featureMap.put("recipientActivity", recipientActivitySnapshot(features.context().recipientActivity()));
            }

            Map<String, Object> policySnapshot = null;
            Integer policyVersion = null;
            if (trace.rulePolicy() != null) {
                var p = trace.rulePolicy();
                policyVersion = p.version();
                policySnapshot = new LinkedHashMap<>();
                policySnapshot.put("amountMultiplier", p.amountMultiplier());
                policySnapshot.put("minimumHistory", p.minimumHistory());
                policySnapshot.put("recipientCountThreshold", p.recipientCountThreshold());
                policySnapshot.put("burstMinimumCount", p.burstMinimumCount());
                policySnapshot.put("recipientWindowSeconds", 86400);
                policySnapshot.put("burstWindowSeconds", 600);
            }

            Double classifierScore = "SUCCESS".equals(trace.classifierStatus().name())
                    && result.systemOneScore().isPresent()
                    ? result.systemOneScore().getAsDouble()
                    : null;

            tracePort.recordAsync(new AdvisoryAssessmentTracePort.TraceRecord(
                    draftId,
                    includeClassifier ? "COMBINED" : "RULE_ONLY",
                    actor.customerId(),
                    actor.userId(),
                    sourceId,
                    destinationId,
                    sameCustomer,
                    amount,
                    "VND",
                    purposeCategory,
                    PreTransferAdvisory.FEATURE_VERSION,
                    featureMap,
                    trace.ruleStatus().name(),
                    trace.ruleReasons().stream().map(Enum::name).toList(),
                    policyVersion,
                    policySnapshot,
                    trace.classifierStatus().name(),
                    trace.classifierModel(),
                    trace.promptVersion(),
                    trace.classifierConfigVersion(),
                    trace.classifierThreshold(),
                    trace.classifierHttpStatus(),
                    classifierScore,
                    trace.ruleDurationMs(),
                    trace.classifierDurationMs(),
                    trace.totalDurationMs(),
                    result.status().name(),
                    result.sources(),
                    actor.correlationId() == null ? UUID.randomUUID().toString() : actor.correlationId(),
                    actor.requestId(),
                    now));
        } catch (RuntimeException ex) {
            org.slf4j.LoggerFactory.getLogger(TransferRiskAssessment.class)
                    .warn("ADVISORY_TRACE_PREPARE_FAILED reason={}", ex.getClass().getSimpleName(), ex);
            // Trace persistence is strictly fail-open and must never affect customer advisory or transfer.
        }
    }

    /** Advisory must not score a transfer the money path would reject for an inactive destination. */
    private java.util.Optional<AccountQuery.AccountSnapshot> lookup(Destination destination) {
        return destination.type() == DestinationType.ACCOUNT_ID
                ? accounts.findAccount(parseId(destination.value()))
                : accounts.resolveDestination(destination.value());
    }

    private static long parseId(String value) {
        try {
            long id = Long.parseLong(value);
            if (id > 0 && value.matches("[1-9][0-9]{0,18}")) return id;
        } catch (RuntimeException ignored) { }
        throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
    }
}

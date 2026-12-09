package com.simulatedbank.banking.fraud.api;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.OptionalDouble;

/** Fraud-owned evaluation of bank-derived draft features. Does not authorize payment. */
public interface PreTransferAdvisory {
    String FEATURE_VERSION = "internal-advisory-v2";
    String SCENARIO_POLICY_VERSION = "scenarios-qa-v1";
    String PROVIDER_FEATURE_VERSION = "internal-advisory-v4";
    String PROVIDER_PROMPT_VERSION = "internal-advisory-v5";
    String SCENARIO_FACTS_VERSION = "scenario-facts-v2";
    String RECIPIENT_ACTIVITY_VERSION = "recipient-activity-v1";

    DetailedResult assessDetailed(Features features, Duration remaining, boolean includeClassifier);

    Optional<ScenarioDecision> evaluateScenario(ScenarioFacts facts, ScenarioConfig config);

    DetailedResult crossCheck(Features features, Status ruleStatus, List<Reason> ruleReasons,
            ScenarioContext scenario, Duration remaining);

    default DetailedResult crossCheckDual(Features features, Status ruleStatus, List<Reason> ruleReasons,
            ScenarioContext scenario, Duration remaining) {
        return crossCheck(features, ruleStatus, ruleReasons, scenario, remaining);
    }

    enum WarningLevel { NONE, YELLOW, RED }
    enum DecisionSource { PROVIDER, RULE, NONE }
    enum RecipientBaselineStatus { AVAILABLE, INSUFFICIENT_HISTORY, UNAVAILABLE }
    enum Scenario { C1, C2, C3, C4, C5 }
    enum Question { SECOND_TRANSFER_ESCALATION, RECENT_INCOMING_FORWARD }
    record ScenarioDecision(Scenario scenario, Question question) { }

    record ScenarioPair(boolean complete, int recentCount, BigDecimal recentSum, Duration latestAge,
                        BigDecimal latestAmount, int baselineCount, int baselineDays,
                        BigDecimal baselineMedian, Duration baselineMedianGap,
                        Integer burstPriorCount, BigDecimal burstPriorSum) { }

    record ScenarioIncoming(boolean complete, int matchingCount, Boolean distinctCounterparty,
                            Boolean senderSameCustomer, Boolean destinationSameCustomer) { }

    record ScenarioFacts(BigDecimal amount, BigDecimal sourceMedian, Integer sourceCount,
                         Integer recipientSampleCount, Boolean sameCustomer, ScenarioPair pair,
                         ScenarioIncoming incoming) { }

    record ScenarioConfig(int minimumSourceCount, BigDecimal sourceMultiplier, BigDecimal minimumAmount,
                          BigDecimal jumpMultiplier, BigDecimal minimumJump, Duration recentWindow,
                          int burstCount, BigDecimal burstSum, Duration burstWindow,
                          int baselineCount, int baselineDays, BigDecimal pairMultiplier,
                          BigDecimal rhythmMultiplier) {
        public ScenarioConfig {
            if (minimumSourceCount < 1 || burstCount < 2 || baselineCount < 2 || baselineDays < 1
                    || sourceMultiplier == null || sourceMultiplier.compareTo(BigDecimal.ONE) <= 0
                    || minimumAmount == null || minimumAmount.signum() <= 0
                    || jumpMultiplier == null || jumpMultiplier.compareTo(BigDecimal.ONE) <= 0
                    || minimumJump == null || minimumJump.signum() <= 0
                    || burstSum == null || burstSum.signum() <= 0
                    || pairMultiplier == null || pairMultiplier.compareTo(BigDecimal.ONE) <= 0
                    || rhythmMultiplier == null || rhythmMultiplier.compareTo(BigDecimal.ONE) <= 0
                    || recentWindow == null || recentWindow.isZero() || recentWindow.isNegative()
                    || burstWindow == null || burstWindow.isZero() || burstWindow.isNegative()) {
                throw new IllegalArgumentException("Invalid scenario policy");
            }
        }
    }

    record ScenarioContext(String policyVersion, String caseCode, Integer pairRecentCount,
                           BigDecimal pairRecentSum, Long pairLatestAgeSeconds,
                           BigDecimal pairLatestAmount, Integer pairBaselineCount,
                           Integer pairBaselineDays, BigDecimal pairBaselineMedian,
                           Long pairBaselineMedianGapSeconds, Integer pairBurstPriorCount,
                           BigDecimal pairBurstPriorSum, Boolean pairComplete, Boolean incomingComplete,
                           Integer incomingMatchingCount, Boolean incomingDistinctCounterparty,
                           Boolean incomingSenderSameCustomer) { }

    enum Reason { NEW_RECIPIENT, AMOUNT_ABOVE_BASELINE, RECIPIENT_CUMULATIVE_AMOUNT,
        RECIPIENT_HIGH_FREQUENCY, UNUSUAL_TRANSFER_BURST }
    enum ClassifierStatus { DISABLED, SKIPPED, SUCCESS, TIMEOUT, HTTP_ERROR, INVALID_RESPONSE }

    record Features(BigDecimal amount, BigDecimal medianAmount, int historyCount,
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
    record Context(Boolean sameCustomer, Long destinationAgeDays, Integer transfersToRecipient24h,
                          BigDecimal amountToRecipient24h, Integer incomingCount24h,
                          Integer distinctSenders24h, BigDecimal incomingAmount24h,
                          Integer customerCount10m, BigDecimal customerAmount10m, Integer distinctRecipients10m,
                          Integer historicalMaxCount10m, RecipientActivity recipientActivity) {
        public Context(Boolean sameCustomer, Long destinationAgeDays, Integer transfersToRecipient24h,
                       BigDecimal amountToRecipient24h, Integer incomingCount24h,
                       Integer distinctSenders24h, BigDecimal incomingAmount24h,
                       Integer customerCount10m, BigDecimal customerAmount10m, Integer distinctRecipients10m,
                       Integer historicalMaxCount10m) {
            this(sameCustomer, destinationAgeDays, transfersToRecipient24h, amountToRecipient24h,
                    incomingCount24h, distinctSenders24h, incomingAmount24h, customerCount10m,
                    customerAmount10m, distinctRecipients10m, historicalMaxCount10m, null);
        }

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
            return new Context(null, null, null, null, null, null, null, null, null, null, null, null);
        }
    }

    /**
     * Typed recipient activity summary (W0 + up to 30 prior 24h baseline windows, external vs same-owner).
     * Null values denote unknown/uncomputable (e.g., insufficient baseline or zero denominator), never zero.
     */
    record RecipientActivity(
            String activityVersion,
            boolean currentWindowComplete,
            RecipientBaselineStatus baselineStatus,
            Integer baselineAvailableWindows,
            Integer externalIncomingCount24h,
            BigDecimal externalIncomingAmount24h,
            Integer externalDistinctSenders24h,
            Integer externalOutgoingCount24h,
            BigDecimal externalOutgoingAmount24h,
            Integer externalDistinctRecipients24h,
            Integer sameOwnerIncomingCount24h,
            Integer sameOwnerOutgoingCount24h,
            Integer baselineIncomingActiveWindows,
            Integer baselineOutgoingActiveWindows,
            BigDecimal baselineIncomingCountMedian,
            BigDecimal baselineIncomingAmountMedian,
            BigDecimal baselineOutgoingCountMedian,
            BigDecimal baselineOutgoingAmountMedian,
            BigDecimal incomingCountRatio,
            BigDecimal incomingAmountRatio,
            BigDecimal outgoingCountRatio,
            BigDecimal outgoingAmountRatio) {
        public static RecipientActivity unavailable() {
            return new RecipientActivity(
                    RECIPIENT_ACTIVITY_VERSION, false, RecipientBaselineStatus.UNAVAILABLE, null,
                    null, null, null, null, null, null, null, null,
                    null, null, null, null, null, null, null, null, null, null);
        }
    }

    enum Status { WARNING, NO_WARNING, INSUFFICIENT_HISTORY, UNAVAILABLE }
    record Result(Status status, OptionalDouble systemOneScore, List<String> sources,
                         List<Reason> reasons) { }
    record TraceDetails(
            Status ruleStatus,
            List<Reason> ruleReasons,
            AdvisoryThresholdQuery.RulePolicy rulePolicy,
            ClassifierStatus classifierStatus,
            String classifierModel,
            String promptVersion,
            Integer classifierConfigVersion,
            Double classifierThreshold,
            Double classifierRedThreshold,
            Integer classifierHttpStatus,
            int ruleDurationMs,
            Integer classifierDurationMs,
            int totalDurationMs) {
        public TraceDetails(
                Status ruleStatus,
                List<Reason> ruleReasons,
                AdvisoryThresholdQuery.RulePolicy rulePolicy,
                ClassifierStatus classifierStatus,
                String classifierModel,
                String promptVersion,
                Integer classifierConfigVersion,
                Double classifierThreshold,
                Integer classifierHttpStatus,
                int ruleDurationMs,
                Integer classifierDurationMs,
                int totalDurationMs) {
            this(ruleStatus, ruleReasons, rulePolicy, classifierStatus, classifierModel, promptVersion,
                    classifierConfigVersion, classifierThreshold, null, classifierHttpStatus,
                    ruleDurationMs, classifierDurationMs, totalDurationMs);
        }
    }
    record DetailedResult(Result result, TraceDetails trace) { }
}

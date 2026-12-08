package com.simulatedbank.banking.fraud.domain;

import java.time.Duration;
import java.util.OptionalDouble;

/**
 * One external scoring signal for the advisory.
 *
 * <p>Implementations must honour {@code remaining} (the time left in the advisory budget), must
 * never throw, and must return {@link OptionalDouble#empty()} when no score was actually obtained.
 * An empty result is "no signal", never a zero score.
 */
@FunctionalInterface
public interface AdvisoryClassifier {
    OptionalDouble score(PreTransferAdvisoryService.Features features, Duration remaining);

    default OptionalDouble score(PreTransferAdvisoryService.Features features, PreTransferRuleScorer.Result rule,
                                 Duration remaining) {
        return score(features, remaining);
    }

    default ClassifierOutcome scoreWithOutcome(PreTransferAdvisoryService.Features features,
                                               PreTransferRuleScorer.Result rule, Duration remaining) {
        OptionalDouble value = score(features, rule, remaining);
        if (value.isPresent()) {
            return new ClassifierOutcome(ClassifierStatus.SUCCESS, value, null, null, 200);
        }
        return new ClassifierOutcome(ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(), null, null, null);
    }

    default ClassifierOutcome scoreWithOutcome(PreTransferAdvisoryService.Features features,
                                               PreTransferRuleScorer.Result rule, ScenarioContext scenario,
                                               Duration remaining) {
        return scoreWithOutcome(features, rule, remaining);
    }

    record ScenarioContext(String policyVersion, String caseCode, Integer pairRecentCount,
                           java.math.BigDecimal pairRecentSum, Long pairLatestAgeSeconds,
                           java.math.BigDecimal pairLatestAmount, Integer pairBaselineCount,
                           Integer pairBaselineDays, java.math.BigDecimal pairBaselineMedian,
                           Long pairBaselineMedianGapSeconds, Integer pairBurstPriorCount,
                           java.math.BigDecimal pairBurstPriorSum, Boolean pairComplete, Boolean incomingComplete,
                           Integer incomingMatchingCount, Boolean incomingDistinctCounterparty, Boolean incomingSenderSameCustomer) { }

    static AdvisoryClassifier disabled() {
        return new AdvisoryClassifier() {
            @Override
            public OptionalDouble score(PreTransferAdvisoryService.Features features, Duration remaining) {
                return OptionalDouble.empty();
            }

            @Override
            public ClassifierOutcome scoreWithOutcome(PreTransferAdvisoryService.Features features,
                                                      PreTransferRuleScorer.Result rule, Duration remaining) {
                return new ClassifierOutcome(ClassifierStatus.DISABLED, OptionalDouble.empty(), null, null, null);
            }
        };
    }

    enum ClassifierStatus { DISABLED, SKIPPED, SUCCESS, TIMEOUT, HTTP_ERROR, INVALID_RESPONSE }

    record ClassifierOutcome(ClassifierStatus status, OptionalDouble score, String model,
                             String promptVersion, Integer httpStatus) {
        public ClassifierOutcome {
            java.util.Objects.requireNonNull(status);
            java.util.Objects.requireNonNull(score);
            if (status == ClassifierStatus.SUCCESS && score.isEmpty()) {
                throw new IllegalArgumentException("SUCCESS outcome requires a score");
            }
            if (status != ClassifierStatus.SUCCESS && score.isPresent()) {
                score = OptionalDouble.empty();
            }
        }
    }
}

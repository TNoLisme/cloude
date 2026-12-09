package com.simulatedbank.banking.fraud.domain;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.OptionalDouble;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class PreTransferAdvisoryServiceTest {
    private final PreTransferRuleScorer rules = new PreTransferRuleScorer(new BigDecimal("3"), 5);

    @Test
    void configurationLookupCannotRenewTheClassifierBudget() {
        for (boolean scenario : new boolean[]{false, true}) {
            var calls = new java.util.concurrent.atomic.AtomicInteger();
            AdvisoryClassifier classifier = (features, remaining) -> {
                calls.incrementAndGet();
                return OptionalDouble.of(0.9);
            };
            var service = new PreTransferAdvisoryService(rules, classifier, () -> {
                java.util.concurrent.locks.LockSupport.parkNanos(Duration.ofMillis(120).toNanos());
                return 0.4;
            });
            var features = new PreTransferAdvisoryService.Features(new BigDecimal("900"), new BigDecimal("200"), 6, 0);
            var result = scenario
                    ? service.crossCheck(features, PreTransferAdvisoryService.Status.WARNING, Duration.ofMillis(80))
                    : service.assessDetailed(features, Duration.ofMillis(80), true);
            assertThat(calls.get()).isZero();
            assertThat(result.result().status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
            assertThat(result.trace().classifierStatus()).isEqualTo(com.simulatedbank.banking.fraud.api.PreTransferAdvisory.ClassifierStatus.SKIPPED);
        }
    }

    private PreTransferAdvisoryService service(AdvisoryClassifier classifier) {
        return new PreTransferAdvisoryService(rules, classifier, 0.6);
    }

    private static AdvisoryClassifier fixed(double score) {
        return (features, remaining) -> OptionalDouble.of(score);
    }

    @Test
    void ruleWarningNeedsNoExternalScore() {
        var result = service((features, remaining) -> OptionalDouble.empty())
                .assess(new PreTransferAdvisoryService.Features(
                        new BigDecimal("900"), new BigDecimal("200"), 6, 0));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
        assertThat(result.sources()).containsExactly("RULE");
        assertThat(result.systemOneScore()).isEmpty();
        assertThat(result.reasons()).containsExactly(
                PreTransferAdvisory.Reason.NEW_RECIPIENT,
                PreTransferAdvisory.Reason.AMOUNT_ABOVE_BASELINE);
    }

    @Test
    void externalScoreAtThresholdWarnsEvenWhenRuleIsSilent() {
        var result = service(fixed(0.6))
                .assess(new PreTransferAdvisoryService.Features(
                        new BigDecimal("200"), new BigDecimal("200"), 6, 2));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
        assertThat(result.sources()).containsExactly("RULE", "SYSTEMONE");
        assertThat(result.reasons()).isEmpty();
    }

    @Test
    void externalScoreBelowThresholdKeepsNoWarning() {
        var result = service(fixed(0.59))
                .assess(new PreTransferAdvisoryService.Features(
                        new BigDecimal("200"), new BigDecimal("200"), 6, 2));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.NO_WARNING);
        assertThat(result.systemOneScore()).hasValue(0.59);
    }

    @Test
    void insufficientHistoryIsNeverOverriddenByExternalScore() {
        var result = service(fixed(0.99))
                .assess(new PreTransferAdvisoryService.Features(
                        new BigDecimal("900"), null, 0, 0));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.INSUFFICIENT_HISTORY);
        assertThat(result.sources()).isEmpty();
        assertThat(result.systemOneScore()).isEmpty();
        assertThat(result.reasons()).containsExactly(PreTransferAdvisory.Reason.NEW_RECIPIENT);
    }

    @Test
    void failingClassifierDegradesToRuleOnlyInsteadOfUnavailable() {
        var result = service((features, remaining) -> {
            throw new IllegalStateException("unavailable");
        }).assess(new PreTransferAdvisoryService.Features(
                new BigDecimal("200"), new BigDecimal("200"), 6, 2));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.NO_WARNING);
        assertThat(result.systemOneScore()).isEmpty();
        assertThat(result.sources()).containsExactly("RULE");
    }

    @Test
    void outOfRangeScoreIsTreatedAsAbsentRatherThanZeroOrOne() {
        for (double invalid : new double[] {Double.NaN, -0.1, 1.1}) {
            var result = service(fixed(invalid))
                    .assess(new PreTransferAdvisoryService.Features(
                            new BigDecimal("200"), new BigDecimal("200"), 6, 2));

            assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.NO_WARNING);
            assertThat(result.systemOneScore()).isEmpty();
            assertThat(result.sources()).containsExactly("RULE");
        }
    }

    @Test
    void classifierReceivesOnlyTheTimeLeftInTheBudgetAndIsSkippedWhenNoneIsLeft() {
        var seen = new AtomicReference<Duration>();
        var service = service((features, remaining) -> {
            seen.set(remaining);
            return OptionalDouble.of(0.9);
        });

        service.assess(new PreTransferAdvisoryService.Features(
                new BigDecimal("200"), new BigDecimal("200"), 6, 2), Duration.ofMillis(120));
        assertThat(seen.get()).isGreaterThan(Duration.ZERO).isLessThanOrEqualTo(Duration.ofMillis(120));

        seen.set(null);
        var expired = service.assess(new PreTransferAdvisoryService.Features(
                new BigDecimal("200"), new BigDecimal("200"), 6, 2), Duration.ZERO);
        assertThat(seen.get()).isNull();
        assertThat(expired.status()).isEqualTo(PreTransferAdvisoryService.Status.NO_WARNING);
        assertThat(expired.sources()).containsExactly("RULE");
    }

    @Test
    void ruleOnlyFactoryAnswersWithoutAClassifier() {
        var result = PreTransferAdvisoryService.ruleOnly(rules)
                .assess(new PreTransferAdvisoryService.Features(
                        new BigDecimal("900"), new BigDecimal("200"), 6, 0));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
        assertThat(result.sources()).containsExactly("RULE");
    }

    @Test
    void rejectsThresholdOutsideUnitInterval() {
        assertThatThrownBy(() -> new PreTransferAdvisoryService(rules, fixed(0.5), 1.1))
                .isInstanceOf(IllegalArgumentException.class);
    }

    /**
     * A missing or unusable configuration row must disable the classifier, not default it to zero.
     * With a zero threshold every transfer would be flagged, which is worse than rule-only.
     */
    @Test
    void noActiveThresholdDisablesTheClassifierInsteadOfWarningOnEverything() {
        var called = new java.util.concurrent.atomic.AtomicBoolean();
        var service = new PreTransferAdvisoryService(rules, (features, remaining) -> {
            called.set(true);
            return OptionalDouble.of(0.99);
        }, () -> Double.NaN);

        var result = service.assess(new PreTransferAdvisoryService.Features(
                new BigDecimal("200"), new BigDecimal("200"), 6, 2));

        assertThat(called).isFalse();
        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.NO_WARNING);
        assertThat(result.sources()).containsExactly("RULE");
        assertThat(result.systemOneScore()).isEmpty();
    }

    /** A rule warning must survive a disabled classifier: the supplier is never consulted for it. */
    @Test
    void ruleWarningStillFiresWhenNoThresholdIsConfigured() {
        var service = new PreTransferAdvisoryService(rules,
                (features, remaining) -> OptionalDouble.empty(), () -> Double.NaN);

        var result = service.assess(new PreTransferAdvisoryService.Features(
                new BigDecimal("900"), new BigDecimal("200"), 6, 0));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
    }

    /** The threshold is re-read per assessment so a versioned row takes effect without a restart. */
    @Test
    void thresholdIsResolvedPerAssessment() {
        var threshold = new java.util.concurrent.atomic.AtomicReference<>(0.6);
        var service = new PreTransferAdvisoryService(rules, fixed(0.5), threshold::get);
        var features = new PreTransferAdvisoryService.Features(
                new BigDecimal("200"), new BigDecimal("200"), 6, 2);

        assertThat(service.assess(features).status())
                .isEqualTo(PreTransferAdvisoryService.Status.NO_WARNING);
        threshold.set(0.4);
        assertThat(service.assess(features).status())
                .isEqualTo(PreTransferAdvisoryService.Status.WARNING);
    }

    @Test
    void crossCheckDualScoresEvenWhenRuleIsNoWarning() {
        var called = new java.util.concurrent.atomic.AtomicBoolean();
        AdvisoryClassifier classifier = (features, remaining) -> {
            called.set(true);
            return OptionalDouble.of(0.82);
        };
        var service = new PreTransferAdvisoryService(
                rules,
                classifier,
                java.util.Optional::empty,
                () -> java.util.Optional.of(new com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig(2, 0.70, 0.90)));
        var features = new PreTransferAdvisoryService.Features(new BigDecimal("200"), new BigDecimal("200"), 6, 2);

        var outcome = service.crossCheckDual(
                features,
                PreTransferAdvisory.Status.NO_WARNING,
                java.util.List.of(),
                null,
                Duration.ofSeconds(4));

        assertThat(called).isTrue();
        assertThat(outcome.trace().classifierStatus()).isEqualTo(PreTransferAdvisory.ClassifierStatus.SUCCESS);
        assertThat(outcome.result().systemOneScore()).hasValue(0.82);
        assertThat(outcome.trace().classifierThreshold()).isEqualTo(0.70);
        assertThat(outcome.trace().classifierRedThreshold()).isEqualTo(0.90);
    }

    @Test
    void crossCheckDualSkipsWhenMedianIsMissingOrDualConfigIsEmpty() {
        var calls = new java.util.concurrent.atomic.AtomicInteger();
        AdvisoryClassifier classifier = (features, remaining) -> {
            calls.incrementAndGet();
            return OptionalDouble.of(0.95);
        };
        var serviceWithoutConfig = new PreTransferAdvisoryService(
                rules, classifier, java.util.Optional::empty, java.util.Optional::empty);
        var featuresWithMedian = new PreTransferAdvisoryService.Features(new BigDecimal("200"), new BigDecimal("200"), 6, 2);
        var missingConfigOutcome = serviceWithoutConfig.crossCheckDual(
                featuresWithMedian,
                PreTransferAdvisory.Status.WARNING,
                java.util.List.of(),
                null,
                Duration.ofSeconds(4));
        assertThat(missingConfigOutcome.trace().classifierStatus()).isEqualTo(PreTransferAdvisory.ClassifierStatus.DISABLED);

        var serviceWithConfig = new PreTransferAdvisoryService(
                rules,
                classifier,
                java.util.Optional::empty,
                () -> java.util.Optional.of(new com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig(2, 0.70, 0.90)));
        var noMedianFeatures = new PreTransferAdvisoryService.Features(new BigDecimal("200"), null, 0, 0);
        var noMedianOutcome = serviceWithConfig.crossCheckDual(
                noMedianFeatures,
                PreTransferAdvisory.Status.INSUFFICIENT_HISTORY,
                java.util.List.of(),
                null,
                Duration.ofSeconds(4));
        assertThat(noMedianOutcome.trace().classifierStatus()).isEqualTo(PreTransferAdvisory.ClassifierStatus.SKIPPED);
        assertThat(calls.get()).isZero();
    }
}

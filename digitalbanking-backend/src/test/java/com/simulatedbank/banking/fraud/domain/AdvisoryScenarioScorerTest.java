package com.simulatedbank.banking.fraud.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.data.Offset.offset;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.OptionalDouble;
import org.junit.jupiter.api.Test;

class AdvisoryScenarioScorerTest {
    private static AdvisoryScenarioScorer.PriorTransfer prior(String amount, Duration age) {
        return new AdvisoryScenarioScorer.PriorTransfer(new BigDecimal(amount), age);
    }

    @Test
    void nearerTransfersCarryMoreWeightWhileTheRealSumStaysUnchanged() {
        var near = AdvisoryScenarioScorer.recent(List.of(prior("1000000", Duration.ofMinutes(5))), Duration.ofHours(2));
        var far = AdvisoryScenarioScorer.recent(List.of(prior("1000000", Duration.ofHours(11))), Duration.ofHours(2));
        assertThat(near.weightedPriorCount()).isCloseTo(0.9715, offset(0.001));
        assertThat(far.weightedPriorCount()).isCloseTo(0.0221, offset(0.001));
        assertThat(near.weightedPriorAmount()).isGreaterThan(far.weightedPriorAmount());
        assertThat(near.priorAmount()).isEqualByComparingTo(far.priorAmount());
    }

    @Test
    void includesTwentyFourHourBoundaryButExcludesOlderAndDraft() {
        var activity = AdvisoryScenarioScorer.recent(List.of(
                prior("10", Duration.ofHours(24)), prior("20", Duration.ofHours(24).plusSeconds(1))), Duration.ofHours(2));
        assertThat(activity.priorCount()).isEqualTo(1);
        assertThat(activity.priorAmount()).isEqualByComparingTo("10");
        assertThatThrownBy(() -> prior("10", Duration.ZERO)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void selectsMostRecentRegardlessOfInputOrder() {
        var activity = AdvisoryScenarioScorer.recent(List.of(
                prior("10", Duration.ofHours(3)), prior("20", Duration.ofMinutes(4)),
                prior("30", Duration.ofHours(1))), Duration.ofHours(2));
        assertThat(activity.latestAmount()).isEqualByComparingTo("20");
        assertThat(activity.latestAge()).isEqualTo(Duration.ofMinutes(4));
    }

    @Test
    void combinesTwoPartialScenariosWithoutUnboundedSum() {
        assertThat(AdvisoryScenarioScorer.combine(0.6, 0.5, 0.5)).isCloseTo(0.75, offset(0.00001));
        assertThat(AdvisoryScenarioScorer.combine(1, 1, 1)).isEqualTo(1);
        assertThat(AdvisoryScenarioScorer.combine(0.6, 0, 0.5)).isEqualTo(0.6);
    }

    @Test
    void missingFactsAndClassifierRemainUnknown() {
        assertThat(AdvisoryScenarioScorer.scenario(OptionalDouble.of(0.8), OptionalDouble.empty(),
                OptionalDouble.of(0.9))).isEmpty();
        assertThat(AdvisoryScenarioScorer.fuse(OptionalDouble.of(0.6), OptionalDouble.empty(), 0.3)).isEmpty();
        var fused = AdvisoryScenarioScorer.fuse(OptionalDouble.of(0.6), OptionalDouble.of(0.8), 0.3);
        assertThat(fused).isPresent();
        assertThat(fused.getAsDouble()).isCloseTo(0.66, offset(0.00001));
    }

    @Test
    void evaluatesNewAndFamiliarPairsWithoutPretendingToKnowTheirIntent() {
        var fast = AdvisoryScenarioScorer.scorePair(new BigDecimal("1800000"), 1, 0, 0, null,
                300L, new BigDecimal("100000"), false);
        var slow = AdvisoryScenarioScorer.scorePair(new BigDecimal("1800000"), 1, 0, 0, null,
                39600L, new BigDecimal("100000"), false);
        assertThat(fast.newPairJump().getAsDouble()).isGreaterThan(slow.newPairJump().getAsDouble());
        assertThat(fast.familiarPairDeviation()).isEmpty();
        var familiar = AdvisoryScenarioScorer.scorePair(new BigDecimal("1200000"), 0, 3, 3,
                new BigDecimal("70000"), null, null, false);
        assertThat(familiar.familiarPairDeviation()).isPresent();
        assertThat(familiar.interaction()).isEmpty();
        var own = AdvisoryScenarioScorer.scorePair(new BigDecimal("1800000"), 1, 0, 0, null,
                300L, new BigDecimal("100000"), true);
        assertThat(own.newPairJump()).isEmpty();
    }

    @Test
    void shadowFusionDoesNotInventMissingScoresOrCountOverlaps() {
        var scenario = AdvisoryScenarioScorer.scorePair(new BigDecimal("1800000"), 1, 0, 0, null,
                300L, new BigDecimal("100000"), false);
        var absent = AdvisoryShadowDecision.evaluate(scenario, OptionalDouble.empty(), 0.3);
        assertThat(absent.ruleScore()).isPresent();
        assertThat(absent.fusedScore()).isEmpty();
        var present = AdvisoryShadowDecision.evaluate(scenario, OptionalDouble.of(0.8), 0.3);
        assertThat(present.fusedScore()).isPresent();
    }

    @Test
    void rejectsInvalidInputs() {
        assertThatThrownBy(() -> AdvisoryScenarioScorer.combine(Double.NaN, 0.5, 0.5))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> AdvisoryScenarioScorer.recent(List.of(), Duration.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> AdvisoryScenarioScorer.fuse(OptionalDouble.of(1.1), OptionalDouble.of(0.2), 0.3))
                .isInstanceOf(IllegalArgumentException.class);
    }
}

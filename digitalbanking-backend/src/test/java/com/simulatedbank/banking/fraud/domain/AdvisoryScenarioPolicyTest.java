package com.simulatedbank.banking.fraud.domain;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class AdvisoryScenarioPolicyTest {
    private static BigDecimal n(String value) { return new BigDecimal(value); }
    private final AdvisoryScenarioPolicy policy = new AdvisoryScenarioPolicy(new AdvisoryScenarioPolicy.Config(
            5, n("3"), n("100"), n("3"), n("100"), Duration.ofHours(2),
            3, n("500"), Duration.ofMinutes(30), 3, 3, n("3"), n("2")));

    private AdvisoryScenarioPolicy.Facts facts(AdvisoryScenarioPolicy.Pair pair,
                                                AdvisoryScenarioPolicy.Incoming incoming) {
        return new AdvisoryScenarioPolicy.Facts(n("400"), n("100"), 5, 0, false, pair, incoming);
    }

    @Test void c1RequiresKnownDifferentOwnerAndThreshold() {
        var same = new AdvisoryScenarioPolicy.Facts(n("400"), n("100"), 5, 0, true, null, null);
        var unknown = new AdvisoryScenarioPolicy.Facts(n("400"), n("100"), 5, 0, null, null, null);
        assertTrue(policy.evaluate(same).isEmpty());
        assertTrue(policy.evaluate(unknown).isEmpty());
        assertEquals(AdvisoryScenarioPolicy.Scenario.C1, policy.evaluate(facts(null, null)).orElseThrow().scenario());
    }

    @Test void c2AtBoundaryAndOutsideWindow() {
        var at = new AdvisoryScenarioPolicy.Pair(true, 1, n("100"), Duration.ofHours(2), n("100"),
                0, 0, null, null, 0, BigDecimal.ZERO);
        assertEquals(AdvisoryScenarioPolicy.Scenario.C2, policy.evaluate(facts(at, null)).orElseThrow().scenario());
        var late = new AdvisoryScenarioPolicy.Pair(true, 1, n("100"), Duration.ofHours(2).plusSeconds(1), n("100"),
                0, 0, null, null, 0, BigDecimal.ZERO);
        assertEquals(AdvisoryScenarioPolicy.Scenario.C1, policy.evaluate(facts(late, null)).orElseThrow().scenario());
    }

    @Test void questionPriorityAndFailSafeArePerScenario() {
        var pair = new AdvisoryScenarioPolicy.Pair(true, 1, n("100"), Duration.ofMinutes(10), n("100"),
                0, 0, null, null, 1, n("100"));
        var incoming = new AdvisoryScenarioPolicy.Incoming(true, 1, true, false, false);
        assertEquals(AdvisoryScenarioPolicy.Scenario.C5, policy.evaluate(facts(pair, incoming)).orElseThrow().scenario());
        var ambiguous = new AdvisoryScenarioPolicy.Incoming(true, 2, true, false, false);
        var result = policy.evaluate(facts(pair, ambiguous)).orElseThrow();
        assertEquals(AdvisoryScenarioPolicy.Scenario.C2, result.scenario());
        assertEquals(AdvisoryScenarioPolicy.Question.SECOND_TRANSFER_ESCALATION, result.question());
    }

    @Test void truncatedPairNeverEstablishesC2() {
        var pair = new AdvisoryScenarioPolicy.Pair(false, 1, n("100"), Duration.ofMinutes(10), n("100"),
                0, 0, null, null, 1, n("100"));
        assertEquals(AdvisoryScenarioPolicy.Scenario.C1, policy.evaluate(facts(pair, null)).orElseThrow().scenario());
    }

    @Test void familiarPairRequiresBothAmountAndRhythmDeviation() {
        var pair = new AdvisoryScenarioPolicy.Pair(true, 1, n("50"), Duration.ofMinutes(10), n("50"),
                3, 3, n("100"), Duration.ofHours(2), 1, n("50"));
        assertEquals(AdvisoryScenarioPolicy.Scenario.C4, policy.evaluate(facts(pair, null)).orElseThrow().scenario());
        var noRhythm = new AdvisoryScenarioPolicy.Pair(true, 1, n("50"), Duration.ofMinutes(10), n("50"),
                3, 3, n("100"), null, 1, n("50"));
        assertEquals(AdvisoryScenarioPolicy.Scenario.C1, policy.evaluate(facts(noRhythm, null)).orElseThrow().scenario());
    }

    @Test void c3DoesNotCountOlderTransfersOutsideBurstWindow() {
        var pair = new AdvisoryScenarioPolicy.Pair(true, 2, n("100"), Duration.ofMinutes(10), n("50"),
                3, 3, n("200"), Duration.ofHours(2), 1, n("50"));
        assertEquals(AdvisoryScenarioPolicy.Scenario.C1, policy.evaluate(facts(pair, null)).orElseThrow().scenario());
    }

    @Test void c5RequiresCompleteUniqueKnownDistinctCounterparty() {
        assertEquals(AdvisoryScenarioPolicy.Scenario.C5, policy.evaluate(facts(null,
                new AdvisoryScenarioPolicy.Incoming(true, 1, true, false, false))).orElseThrow().scenario());
        for (var incoming : new AdvisoryScenarioPolicy.Incoming[] {
                new AdvisoryScenarioPolicy.Incoming(false, 1, true, false, false),
                new AdvisoryScenarioPolicy.Incoming(true, 2, true, false, false),
                new AdvisoryScenarioPolicy.Incoming(true, 1, null, false, false),
                new AdvisoryScenarioPolicy.Incoming(true, 1, false, false, false),
                new AdvisoryScenarioPolicy.Incoming(true, 1, true, true, false),
                new AdvisoryScenarioPolicy.Incoming(true, 1, true, false, true) }) {
            assertEquals(AdvisoryScenarioPolicy.Scenario.C1, policy.evaluate(facts(null, incoming)).orElseThrow().scenario());
        }
    }

    @Test void c3RequiresBaselineAndC5RequiresKnownDistinctOwners() {
        var pair = new AdvisoryScenarioPolicy.Pair(true, 2, n("100"), Duration.ofMinutes(10), n("50"),
                3, 3, n("200"), Duration.ofHours(2), 2, n("100"));
        var unknown = new AdvisoryScenarioPolicy.Incoming(true, 1, null, false, false);
        assertEquals(AdvisoryScenarioPolicy.Scenario.C3, policy.evaluate(facts(pair, unknown)).orElseThrow().scenario());
    }
}

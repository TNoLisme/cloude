package com.simulatedbank.banking.fraud.domain;

import java.util.OptionalDouble;

/** Experimental score combination with explicit overlap control; never a payment decision. */
public final class AdvisoryShadowDecision {
    private AdvisoryShadowDecision() { }

    public record Result(OptionalDouble ruleScore, OptionalDouble fusedScore) { }

    public static Result evaluate(AdvisoryScenarioScorer.ShadowScores scenarios,
            OptionalDouble classifier, double classifierWeight) {
        java.util.Objects.requireNonNull(scenarios);
        java.util.Objects.requireNonNull(classifier);
        OptionalDouble a = scenarios.newPairJump();
        OptionalDouble b = scenarios.familiarPairDeviation();
        OptionalDouble rule = a.isPresent() ? a : b;
        if (a.isPresent() && b.isPresent()) throw new IllegalArgumentException("Overlapping pair scenarios");
        if (rule.isPresent() && scenarios.interaction().isPresent()) {
            rule = OptionalDouble.of(Math.max(rule.getAsDouble(), scenarios.interaction().getAsDouble()));
        }
        return new Result(rule, AdvisoryScenarioScorer.fuse(rule, classifier, classifierWeight));
    }
}

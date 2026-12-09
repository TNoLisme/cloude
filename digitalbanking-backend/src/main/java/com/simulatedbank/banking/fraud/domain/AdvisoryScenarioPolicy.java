package com.simulatedbank.banking.fraud.domain;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.Objects;
import java.util.Optional;

/** Closed, deterministic scenario policy. Configuration values are evaluation candidates, not calibrated thresholds. */
public final class AdvisoryScenarioPolicy {
    public static final String POLICY_VERSION = "scenarios-qa-v1";
    public enum Scenario { C1, C2, C3, C4, C5 }
    public enum Question { SECOND_TRANSFER_ESCALATION, RECENT_INCOMING_FORWARD }
    public record Decision(Scenario scenario, Question question) { }

    /** Null input facts represent unknown; each scenario fails independently. */
    public record Facts(BigDecimal amount, BigDecimal sourceMedian, Integer sourceCount,
                        Integer recipientSampleCount, Boolean sameCustomer, Pair pair, Incoming incoming) { }
    public record Pair(boolean complete, int recentCount, BigDecimal recentSum, Duration latestAge,
                       BigDecimal latestAmount, int baselineCount, int baselineDays,
                       BigDecimal baselineMedian, Duration baselineMedianGap,
                       Integer burstPriorCount, BigDecimal burstPriorSum) { }
    public record Incoming(boolean complete, int matchingCount, Boolean distinctCounterparty,
                           Boolean senderSameCustomer, Boolean destinationSameCustomer) { }
    public record Config(int minimumSourceCount, BigDecimal sourceMultiplier, BigDecimal minimumAmount,
                         BigDecimal jumpMultiplier, BigDecimal minimumJump, Duration recentWindow,
                         int burstCount, BigDecimal burstSum, Duration burstWindow,
                         int baselineCount, int baselineDays, BigDecimal pairMultiplier,
                         BigDecimal rhythmMultiplier) {
        public Config {
            if (minimumSourceCount < 1 || burstCount < 2 || baselineCount < 2 || baselineDays < 1
                    || !greaterThanOne(sourceMultiplier) || !positive(minimumAmount) || !greaterThanOne(jumpMultiplier)
                    || !positive(minimumJump) || !positive(burstSum) || !greaterThanOne(pairMultiplier)
                    || !greaterThanOne(rhythmMultiplier) || recentWindow == null || recentWindow.isZero()
                    || recentWindow.isNegative() || burstWindow == null || burstWindow.isZero()
                    || burstWindow.isNegative()) throw new IllegalArgumentException("Invalid scenario policy");
        }
    }

    private final Config config;
    public AdvisoryScenarioPolicy(Config config) { this.config = Objects.requireNonNull(config); }

    public Optional<Decision> evaluate(Facts f) {
        Objects.requireNonNull(f);
        if (!positive(f.amount()) || f.amount().compareTo(config.minimumAmount()) < 0) return Optional.empty();
        Incoming in = f.incoming();
        if (in != null && in.complete() && in.matchingCount() == 1
                && Boolean.TRUE.equals(in.distinctCounterparty())
                && Boolean.FALSE.equals(in.senderSameCustomer())
                && Boolean.FALSE.equals(in.destinationSameCustomer())) {
            return Optional.of(new Decision(Scenario.C5, Question.RECENT_INCOMING_FORWARD));
        }
        Pair p = f.pair();
        if (p != null && p.complete()) {
            boolean recent = within(p.latestAge(), config.recentWindow());
            if (Boolean.FALSE.equals(f.sameCustomer()) && p.recentCount() == 1 && p.baselineCount() == 0
                    && recent && positive(p.latestAmount())
                    && f.amount().compareTo(p.latestAmount().multiply(config.jumpMultiplier())) >= 0
                    && f.amount().subtract(p.latestAmount()).compareTo(config.minimumJump()) >= 0) {
                return Optional.of(new Decision(Scenario.C2, Question.SECOND_TRANSFER_ESCALATION));
            }
            boolean enoughBaseline = p.baselineCount() >= config.baselineCount()
                    && p.baselineDays() >= config.baselineDays() && positive(p.baselineMedian())
                    && p.baselineMedianGap() != null && !p.baselineMedianGap().isZero()
                    && !p.baselineMedianGap().isNegative();
            boolean fast = enoughBaseline && p.latestAge() != null && !p.latestAge().isNegative()
                    && BigDecimal.valueOf(p.latestAge().toMillis()).multiply(config.rhythmMultiplier())
                    .compareTo(BigDecimal.valueOf(p.baselineMedianGap().toMillis())) <= 0;
            if (p.burstPriorCount() != null && p.burstPriorCount() + 1 >= config.burstCount()
                    && positive(p.burstPriorSum())
                    && p.burstPriorSum().add(f.amount()).compareTo(config.burstSum()) >= 0
                    && within(p.latestAge(), config.burstWindow()) && fast) {
                return Optional.of(new Decision(Scenario.C3, null));
            }
            if (enoughBaseline && fast && f.amount().compareTo(p.baselineMedian().multiply(config.pairMultiplier())) >= 0) {
                return Optional.of(new Decision(Scenario.C4, null));
            }
        }
        if (Boolean.FALSE.equals(f.sameCustomer()) && f.sourceCount() != null
                && f.sourceCount() >= config.minimumSourceCount() && positive(f.sourceMedian())
                && Integer.valueOf(0).equals(f.recipientSampleCount())
                && f.amount().compareTo(f.sourceMedian().multiply(config.sourceMultiplier())) >= 0) {
            return Optional.of(new Decision(Scenario.C1, null));
        }
        return Optional.empty();
    }

    private static boolean greaterThanOne(BigDecimal value) { return value != null && value.compareTo(BigDecimal.ONE) > 0; }
    private static boolean positive(BigDecimal value) { return value != null && value.signum() > 0; }
    private static boolean within(Duration age, Duration window) {
        return age != null && !age.isZero() && !age.isNegative() && age.compareTo(window) <= 0;
    }
}

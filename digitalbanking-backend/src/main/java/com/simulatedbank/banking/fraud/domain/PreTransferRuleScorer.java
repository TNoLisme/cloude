package com.simulatedbank.banking.fraud.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.RulePolicy;

/** Evaluates pre-transfer signals using thresholds supplied by the caller. */
public final class PreTransferRuleScorer {
    private final java.util.function.Supplier<RulePolicy> policy;

    public PreTransferRuleScorer(BigDecimal amountMultiplier, int minimumHistory) {
        if (amountMultiplier == null || amountMultiplier.compareTo(BigDecimal.ONE) <= 0 || minimumHistory <= 0) {
            throw new IllegalArgumentException("Invalid advisory rule configuration");
        }
        this.policy = () -> new RulePolicy(1, amountMultiplier, minimumHistory, 6, 2);
    }

    public PreTransferRuleScorer(java.util.function.Supplier<RulePolicy> policy) {
        this.policy = Objects.requireNonNull(policy);
    }

    public Result evaluate(BigDecimal amount, BigDecimal medianAmount, int historyCount, int recipientCount) {
        return evaluate(amount, medianAmount, historyCount, recipientCount, policy.get());
    }

    private Result evaluate(BigDecimal amount, BigDecimal medianAmount, int historyCount, int recipientCount,
                             RulePolicy settings) {
        Objects.requireNonNull(amount, "amount");
        if (amount.signum() <= 0 || historyCount < 0 || recipientCount < 0 || recipientCount > historyCount
                || (medianAmount != null && medianAmount.signum() <= 0)) {
            throw new IllegalArgumentException("Invalid advisory features");
        }
        var reasons = new ArrayList<Reason>();
        if (recipientCount == 0) reasons.add(Reason.NEW_RECIPIENT);
        if (historyCount < settings.minimumHistory() || medianAmount == null) {
            return new Result(Status.INSUFFICIENT_HISTORY, List.copyOf(reasons));
        }
        if (amount.compareTo(medianAmount.multiply(settings.amountMultiplier())) >= 0) {
            reasons.add(Reason.AMOUNT_ABOVE_BASELINE);
        }
        Status status = reasons.size() == 2 ? Status.WARNING : Status.NO_WARNING;
        return new Result(status, List.copyOf(reasons));
    }

    public Result evaluate(PreTransferAdvisoryService.Features features) {
        return evaluateDetailed(features).result();
    }

    public DetailedResult evaluateDetailed(PreTransferAdvisoryService.Features features) {
        var settings = policy.get();
        var base = evaluate(features.amount(), features.medianAmount(), features.historyCount(),
                features.recipientTransferCount(), settings);
        var context = features.context();
        var reasons = new ArrayList<>(base.reasons());
        if (Boolean.TRUE.equals(context.sameCustomer())) reasons.remove(Reason.NEW_RECIPIENT);
        if (base.status() == Status.INSUFFICIENT_HISTORY) {
            return new DetailedResult(new Result(base.status(), List.copyOf(reasons)), settings);
        }
        boolean warning = reasons.contains(Reason.NEW_RECIPIENT) && reasons.contains(Reason.AMOUNT_ABOVE_BASELINE);
        var cumulativeThreshold = features.medianAmount().multiply(settings.amountMultiplier());
        if (context.transfersToRecipient24h() != null && context.transfersToRecipient24h() > 0
                && context.amountToRecipient24h().add(features.amount()).compareTo(cumulativeThreshold) >= 0) {
            reasons.add(Reason.RECIPIENT_CUMULATIVE_AMOUNT);
            warning = true;
        }
        if (context.transfersToRecipient24h() != null && context.transfersToRecipient24h() + 1 >= settings.recipientCountThreshold()) {
            reasons.add(Reason.RECIPIENT_HIGH_FREQUENCY);
            warning = true;
        }
        if (context.customerCount10m() != null && context.customerCount10m() + 1 >= settings.burstMinimumCount()
                && context.historicalMaxCount10m() > 0
                && context.customerCount10m() + 1 > context.historicalMaxCount10m()
                && context.customerAmount10m().add(features.amount()).compareTo(cumulativeThreshold) >= 0) {
            reasons.add(Reason.UNUSUAL_TRANSFER_BURST);
            warning = true;
        }
        return new DetailedResult(new Result(warning ? Status.WARNING : Status.NO_WARNING, List.copyOf(reasons)), settings);
    }

    public enum Status { WARNING, NO_WARNING, INSUFFICIENT_HISTORY }
    public enum Reason { NEW_RECIPIENT, AMOUNT_ABOVE_BASELINE, RECIPIENT_CUMULATIVE_AMOUNT,
        RECIPIENT_HIGH_FREQUENCY, UNUSUAL_TRANSFER_BURST }
    public record Result(Status status, List<Reason> reasons) { }
    public record DetailedResult(Result result, RulePolicy policy) { }
}

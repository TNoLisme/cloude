package com.simulatedbank.banking.fraud.api;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientActivity;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientBaselineStatus;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Pure arithmetic summarizer for recipient 24h activity and 30-window rolling baseline.
 * Uses {@link BigDecimal} throughout so money and count medians/ratios never suffer float drift.
 */
public final class RecipientActivityMetrics {
    public static final int MINIMUM_BASELINE_WINDOWS = 7;
    public static final int RATIO_SCALE = 6;
    private static final BigDecimal TWO = BigDecimal.valueOf(2);

    private RecipientActivityMetrics() {
    }

    public record CurrentSample(
            int externalIncomingCount24h,
            BigDecimal externalIncomingAmount24h,
            int externalDistinctSenders24h,
            int externalOutgoingCount24h,
            BigDecimal externalOutgoingAmount24h,
            int externalDistinctRecipients24h,
            int sameOwnerIncomingCount24h,
            int sameOwnerOutgoingCount24h) {
    }

    public record BaselineSample(
            int windowIndex,
            int externalIncomingCount,
            BigDecimal externalIncomingAmount,
            int externalOutgoingCount,
            BigDecimal externalOutgoingAmount) {
    }

    public static RecipientActivity summarize(
            boolean currentWindowComplete,
            CurrentSample current,
            boolean baselineQueryComplete,
            boolean openedAtKnown,
            List<BaselineSample> baselineSamples) {
        boolean hasCurrent = currentWindowComplete && current != null;
        Integer extInCount = hasCurrent ? current.externalIncomingCount24h() : null;
        BigDecimal extInAmount = hasCurrent ? current.externalIncomingAmount24h() : null;
        Integer extInSenders = hasCurrent ? current.externalDistinctSenders24h() : null;
        Integer extOutCount = hasCurrent ? current.externalOutgoingCount24h() : null;
        BigDecimal extOutAmount = hasCurrent ? current.externalOutgoingAmount24h() : null;
        Integer extOutRecipients = hasCurrent ? current.externalDistinctRecipients24h() : null;
        Integer sameInCount = hasCurrent ? current.sameOwnerIncomingCount24h() : null;
        Integer sameOutCount = hasCurrent ? current.sameOwnerOutgoingCount24h() : null;

        if (!baselineQueryComplete) {
            return new RecipientActivity(
                    PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION,
                    hasCurrent,
                    RecipientBaselineStatus.UNAVAILABLE,
                    null,
                    extInCount, extInAmount, extInSenders,
                    extOutCount, extOutAmount, extOutRecipients,
                    sameInCount, sameOutCount,
                    null, null,
                    null, null, null, null,
                    null, null, null, null);
        }

        if (!openedAtKnown) {
            return new RecipientActivity(
                    PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION,
                    hasCurrent,
                    RecipientBaselineStatus.INSUFFICIENT_HISTORY,
                    0,
                    extInCount, extInAmount, extInSenders,
                    extOutCount, extOutAmount, extOutRecipients,
                    sameInCount, sameOutCount,
                    null, null,
                    null, null, null, null,
                    null, null, null, null);
        }

        List<BaselineSample> samples = baselineSamples == null ? List.of() : baselineSamples;
        int available = samples.size();
        int inActive = 0;
        int outActive = 0;
        for (BaselineSample sample : samples) {
            if (sample.externalIncomingCount() > 0) {
                inActive++;
            }
            if (sample.externalOutgoingCount() > 0) {
                outActive++;
            }
        }

        if (available < MINIMUM_BASELINE_WINDOWS) {
            return new RecipientActivity(
                    PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION,
                    hasCurrent,
                    RecipientBaselineStatus.INSUFFICIENT_HISTORY,
                    available,
                    extInCount, extInAmount, extInSenders,
                    extOutCount, extOutAmount, extOutRecipients,
                    sameInCount, sameOutCount,
                    inActive, outActive,
                    null, null, null, null,
                    null, null, null, null);
        }

        List<BigDecimal> inCounts = new ArrayList<>(available);
        List<BigDecimal> inAmounts = new ArrayList<>(available);
        List<BigDecimal> outCounts = new ArrayList<>(available);
        List<BigDecimal> outAmounts = new ArrayList<>(available);
        for (BaselineSample sample : samples) {
            inCounts.add(BigDecimal.valueOf(sample.externalIncomingCount()));
            inAmounts.add(sample.externalIncomingAmount());
            outCounts.add(BigDecimal.valueOf(sample.externalOutgoingCount()));
            outAmounts.add(sample.externalOutgoingAmount());
        }

        BigDecimal inCountMedian = median(inCounts);
        BigDecimal inAmountMedian = median(inAmounts);
        BigDecimal outCountMedian = median(outCounts);
        BigDecimal outAmountMedian = median(outAmounts);

        BigDecimal inCountRatio = hasCurrent ? ratio(BigDecimal.valueOf(extInCount), inCountMedian) : null;
        BigDecimal inAmountRatio = hasCurrent ? ratio(extInAmount, inAmountMedian) : null;
        BigDecimal outCountRatio = hasCurrent ? ratio(BigDecimal.valueOf(extOutCount), outCountMedian) : null;
        BigDecimal outAmountRatio = hasCurrent ? ratio(extOutAmount, outAmountMedian) : null;

        return new RecipientActivity(
                PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION,
                hasCurrent,
                RecipientBaselineStatus.AVAILABLE,
                available,
                extInCount, extInAmount, extInSenders,
                extOutCount, extOutAmount, extOutRecipients,
                sameInCount, sameOutCount,
                inActive, outActive,
                inCountMedian, inAmountMedian, outCountMedian, outAmountMedian,
                inCountRatio, inAmountRatio, outCountRatio, outAmountRatio);
    }

    public static BigDecimal median(List<BigDecimal> values) {
        if (values == null || values.isEmpty()) {
            return null;
        }
        List<BigDecimal> sorted = new ArrayList<>(values);
        sorted.sort(Comparator.naturalOrder());
        int n = sorted.size();
        if (n % 2 == 1) {
            return sorted.get(n / 2);
        }
        return sorted.get(n / 2 - 1).add(sorted.get(n / 2)).divide(TWO);
    }

    public static BigDecimal ratio(BigDecimal current, BigDecimal median) {
        if (current == null || median == null || median.signum() <= 0) {
            return null;
        }
        return current.divide(median, RATIO_SCALE, RoundingMode.HALF_UP);
    }
}

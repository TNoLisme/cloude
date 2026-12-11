package com.simulatedbank.banking.fraud.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientBaselineStatus;
import com.simulatedbank.banking.fraud.api.RecipientActivityMetrics.BaselineSample;
import com.simulatedbank.banking.fraud.api.RecipientActivityMetrics.CurrentSample;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class RecipientActivityMetricsTest {

    @Test
    void computesExactOddAndEvenMediansWithZerosAndBigDecimalPrecision() {
        assertThat(RecipientActivityMetrics.median(List.of(
                BigDecimal.ZERO, new BigDecimal("100.25"), new BigDecimal("200.75"),
                BigDecimal.ZERO, new BigDecimal("300.50"), BigDecimal.ZERO, new BigDecimal("50.00"))))
                .isEqualByComparingTo("50.00");

        // Even sample: 4 zeros and 4 ones -> count median = 0.5
        assertThat(RecipientActivityMetrics.median(List.of(
                BigDecimal.ZERO, BigDecimal.ONE, BigDecimal.ZERO, BigDecimal.ONE,
                BigDecimal.ZERO, BigDecimal.ONE, BigDecimal.ZERO, BigDecimal.ONE)))
                .isEqualByComparingTo("0.5");

        // Even money sample: middle two are 100.25 and 200.75 -> 150.50
        assertThat(RecipientActivityMetrics.median(List.of(
                BigDecimal.ZERO, new BigDecimal("100.25"), new BigDecimal("200.75"), new BigDecimal("500.00"))))
                .isEqualByComparingTo("150.50");
    }

    @Test
    void roundsRatiosHalfUpToSixDecimalsAndReturnsNullOnZeroDenominator() {
        assertThat(RecipientActivityMetrics.ratio(BigDecimal.ONE, new BigDecimal("3")))
                .isEqualByComparingTo("0.333333");
        assertThat(RecipientActivityMetrics.ratio(new BigDecimal("2"), new BigDecimal("3")))
                .isEqualByComparingTo("0.666667");
        assertThat(RecipientActivityMetrics.ratio(new BigDecimal("5"), BigDecimal.ZERO)).isNull();
        assertThat(RecipientActivityMetrics.ratio(null, BigDecimal.ONE)).isNull();
    }

    @Test
    void marksInsufficientHistoryUnderSevenFullWindowsWithoutZeroingMedians() {
        var current = new CurrentSample(
                2, new BigDecimal("200000.00"), 2,
                1, new BigDecimal("100000.00"), 1,
                1, 0);
        var sixWindows = new ArrayList<BaselineSample>();
        for (int i = 1; i <= 6; i++) {
            sixWindows.add(new BaselineSample(i, 1, new BigDecimal("100000.00"), 0, BigDecimal.ZERO));
        }

        var activity = RecipientActivityMetrics.summarize(true, current, true, true, sixWindows);

        assertThat(activity.activityVersion()).isEqualTo("recipient-activity-v1");
        assertThat(activity.currentWindowComplete()).isTrue();
        assertThat(activity.baselineStatus()).isEqualTo(RecipientBaselineStatus.INSUFFICIENT_HISTORY);
        assertThat(activity.baselineAvailableWindows()).isEqualTo(6);
        assertThat(activity.baselineIncomingActiveWindows()).isEqualTo(6);
        assertThat(activity.baselineOutgoingActiveWindows()).isEqualTo(0);
        assertThat(activity.baselineIncomingCountMedian()).isNull();
        assertThat(activity.baselineIncomingAmountMedian()).isNull();
        assertThat(activity.baselineOutgoingCountMedian()).isNull();
        assertThat(activity.baselineOutgoingAmountMedian()).isNull();
        assertThat(activity.incomingCountRatio()).isNull();
        assertThat(activity.incomingAmountRatio()).isNull();
        assertThat(activity.outgoingCountRatio()).isNull();
        assertThat(activity.outgoingAmountRatio()).isNull();
    }

    @Test
    void keepsZeroMedianWhenBaselineIsSufficientAndAllZeros() {
        var current = new CurrentSample(
                3, new BigDecimal("900000.00"), 2,
                0, BigDecimal.ZERO, 0,
                0, 0);
        var sevenZeros = new ArrayList<BaselineSample>();
        for (int i = 1; i <= 7; i++) {
            sevenZeros.add(new BaselineSample(i, 0, BigDecimal.ZERO, 0, BigDecimal.ZERO));
        }

        var activity = RecipientActivityMetrics.summarize(true, current, true, true, sevenZeros);

        assertThat(activity.baselineStatus()).isEqualTo(RecipientBaselineStatus.AVAILABLE);
        assertThat(activity.baselineAvailableWindows()).isEqualTo(7);
        assertThat(activity.baselineIncomingActiveWindows()).isEqualTo(0);
        assertThat(activity.baselineIncomingCountMedian()).isEqualByComparingTo("0");
        assertThat(activity.baselineIncomingAmountMedian()).isEqualByComparingTo("0");
        assertThat(activity.incomingCountRatio()).isNull();
        assertThat(activity.incomingAmountRatio()).isNull();
    }

    @Test
    void preservesNullsWhenCurrentOrBaselineQueryFailsOrOpenedAtUnknown() {
        var unavailable = RecipientActivityMetrics.summarize(false, null, false, true, List.of());
        assertThat(unavailable.currentWindowComplete()).isFalse();
        assertThat(unavailable.baselineStatus()).isEqualTo(RecipientBaselineStatus.UNAVAILABLE);
        assertThat(unavailable.externalIncomingCount24h()).isNull();
        assertThat(unavailable.baselineAvailableWindows()).isNull();

        var unknownOpened = RecipientActivityMetrics.summarize(
                true,
                new CurrentSample(1, BigDecimal.TEN, 1, 0, BigDecimal.ZERO, 0, 0, 0),
                true,
                false,
                List.of());
        assertThat(unknownOpened.currentWindowComplete()).isTrue();
        assertThat(unknownOpened.baselineStatus()).isEqualTo(RecipientBaselineStatus.INSUFFICIENT_HISTORY);
        assertThat(unknownOpened.baselineAvailableWindows()).isEqualTo(0);
        assertThat(unknownOpened.baselineIncomingCountMedian()).isNull();
        assertThat(unknownOpened.incomingCountRatio()).isNull();
    }
}

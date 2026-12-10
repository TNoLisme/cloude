package com.simulatedbank.banking.fraud.domain;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PreTransferRuleScorerTest {
    private final PreTransferRuleScorer scorer = new PreTransferRuleScorer(new BigDecimal("3"), 5);

    @Test
    void catchesSmallFirstTransferThenLargerTransferToDifferentRecipient() {
        var context = new PreTransferAdvisoryService.Context(false, 20L, 0, BigDecimal.ZERO,
                0, 0, BigDecimal.ZERO, 1, new BigDecimal("20000"), 1, 1);
        var result = scorer.evaluate(new PreTransferAdvisoryService.Features(new BigDecimal("280000"),
                new BigDecimal("100000"), 5, 0, context, "INVOICE"));
        assertThat(result.status()).isEqualTo(PreTransferRuleScorer.Status.WARNING);
        assertThat(result.reasons()).contains(PreTransferAdvisory.Reason.UNUSUAL_TRANSFER_BURST)
                .doesNotContain(PreTransferAdvisory.Reason.AMOUNT_ABOVE_BASELINE);
        var usual = new PreTransferAdvisoryService.Context(false, 20L, 0, BigDecimal.ZERO,
                0, 0, BigDecimal.ZERO, 1, new BigDecimal("20000"), 1, 2);
        assertThat(scorer.evaluate(new PreTransferAdvisoryService.Features(new BigDecimal("280000"),
                new BigDecimal("100000"), 5, 0, usual, "INVOICE")).status())
                .isEqualTo(PreTransferRuleScorer.Status.NO_WARNING);
    }

    @Test
    void verifiesOwnAccountIndependentlyOfDeclaredPurpose() {
        var own = new PreTransferAdvisoryService.Context(true, 20L, 0, BigDecimal.ZERO,
                0, 0, BigDecimal.ZERO, 0, BigDecimal.ZERO, 0, 1);
        assertThat(scorer.evaluate(new PreTransferAdvisoryService.Features(new BigDecimal("350000"),
                new BigDecimal("100000"), 5, 0, own, "UNKNOWN")).status())
                .isEqualTo(PreTransferRuleScorer.Status.NO_WARNING);
        assertThat(scorer.evaluate(new PreTransferAdvisoryService.Features(new BigDecimal("350000"),
                new BigDecimal("100000"), 5, 0, PreTransferAdvisoryService.Context.unknown(), "TRANSFER_OWN")).status())
                .isEqualTo(PreTransferRuleScorer.Status.WARNING);
    }

    @Test
    void reportsNewRecipientAndAnomalousAmount() {
        var result = scorer.evaluate(new BigDecimal("900.00"), new BigDecimal("200.00"), 6, 0);
        assertThat(result.status()).isEqualTo(PreTransferRuleScorer.Status.WARNING);
        assertThat(result.reasons()).containsExactly(
                PreTransferAdvisory.Reason.NEW_RECIPIENT, PreTransferAdvisory.Reason.AMOUNT_ABOVE_BASELINE);
    }

    @Test
    void missingHistoryIsNotReportedAsSafe() {
        var result = scorer.evaluate(new BigDecimal("900.00"), null, 0, 0);
        assertThat(result.status()).isEqualTo(PreTransferRuleScorer.Status.INSUFFICIENT_HISTORY);
        assertThat(result.reasons()).containsExactly(PreTransferAdvisory.Reason.NEW_RECIPIENT);
    }

    @Test
    void familiarRecipientAndUsualAmountAreNoWarning() {
        var result = scorer.evaluate(new BigDecimal("200.00"), new BigDecimal("200.00"), 6, 2);
        assertThat(result.status()).isEqualTo(PreTransferRuleScorer.Status.NO_WARNING);
    }

    @Test
    void rejectsBadValues() {
        assertThatThrownBy(() -> scorer.evaluate(BigDecimal.ZERO, BigDecimal.ONE, 5, 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> scorer.evaluate(BigDecimal.ONE, BigDecimal.ZERO, 5, 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new PreTransferRuleScorer(BigDecimal.ONE, 0))
                .isInstanceOf(IllegalArgumentException.class);
    }
}

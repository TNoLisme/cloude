package com.simulatedbank.transfercandidate.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import com.simulatedbank.banking.fraud.domain.PreTransferRuleScorer;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import com.simulatedbank.banking.transfer.application.TransferActor;
import java.math.BigDecimal;
import java.time.Clock;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.springframework.dao.QueryTimeoutException;
import org.junit.jupiter.api.Test;

class TransferRiskAssessmentTest {
    @Test
    void deniesWrongRoleBeforeReadingHistory() {
        var accounts = mock(AccountQuery.class);
        var history = mock(TransactionHistory.class);
        var advisory = advisory();
        var controller = new TransferRiskAssessment(accounts, history, Clock.systemUTC(), advisory);
        var actor = new TransferActor(1, 2L, Set.of("ROLE_ADMIN", "TRANSFER_CREATE"), "correlation", "request");
        assertThatThrownBy(() -> controller.assess(actor, "1", "2", new BigDecimal("100.00")))
                .isInstanceOf(BankingBusinessException.class);
        verifyNoInteractions(accounts, history);
    }

    @Test
    void deniesUnownedSourceBeforeReadingHistory() {
        var accounts = mock(AccountQuery.class);
        var history = mock(TransactionHistory.class);
        doThrow(new BankingBusinessException(com.simulatedbank.banking.common.error.ErrorCode.AUTH_FORBIDDEN))
                .when(accounts).assertOwnership(anyLong(), anyLong(), anyString());
        var controller = new TransferRiskAssessment(accounts, history, Clock.systemUTC(), advisory());
        var actor = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");
        assertThatThrownBy(() -> controller.assess(actor, "10", "20", new BigDecimal("100.00")))
                .isInstanceOf(BankingBusinessException.class);
        verifyNoInteractions(history);
    }

    @Test
    void rejectsInactiveDestinationBeforeReadingHistory() {
        var accounts = mock(AccountQuery.class);
        var history = mock(TransactionHistory.class);
        when(accounts.findAccount(20L)).thenReturn(Optional.of(new AccountQuery.AccountSnapshot(
                20L, 3L, AccountQuery.Status.LOCKED, "VND", "**** **** 1234", "1234")));
        var assessment = new TransferRiskAssessment(accounts, history, Clock.systemUTC(), advisory());
        var actor = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");

        assertThatThrownBy(() -> assessment.assess(actor, "10", "20", new BigDecimal("100.00")))
                .isInstanceOf(BankingBusinessException.class);
        verifyNoInteractions(history);
    }

    @Test
    void readsHistoryForOwnedSourceAndResolvedDestination() {
        var accounts = mock(AccountQuery.class);
        var history = mock(TransactionHistory.class);
        when(accounts.findAccount(20L)).thenReturn(Optional.of(new AccountQuery.AccountSnapshot(
                20L, 3L, AccountQuery.Status.ACTIVE, "VND", "**** **** 1234", "1234")));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("200"), 6, 0));
        var assessment = new TransferRiskAssessment(accounts, history, Clock.systemUTC(), advisory());
        var actor = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");

        var result = assessment.assess(actor, "10", "20", new BigDecimal("900.00"));

        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
        verify(history).advisory(eq(2L), eq(10L), eq(20L), any(), any(), any());
    }

    @Test
    void classifierReceivesLessThanTotalBudgetToLeaveTimeForRuleResponse() {
        var accounts = mock(AccountQuery.class);
        var history = mock(TransactionHistory.class);
        when(accounts.findAccount(20L)).thenReturn(Optional.of(new AccountQuery.AccountSnapshot(
                20L, 3L, AccountQuery.Status.ACTIVE, "VND", "**** **** 1234", "1234")));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("200"), 6, 0));
        var budget = new java.util.concurrent.atomic.AtomicReference<java.time.Duration>();
        var service = new PreTransferAdvisoryService(new PreTransferRuleScorer(new BigDecimal("3"), 5),
                (features, remaining) -> { budget.set(remaining); return OptionalDouble.empty(); }, 0.6);
        var assessment = new TransferRiskAssessment(accounts, history, Clock.systemUTC(), service);
        var actor = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");
        var result = assessment.assess(actor, "10", "20", new BigDecimal("900.00"));
        assertThat(budget.get()).isLessThanOrEqualTo(TransferRiskAssessment.DEFAULT_BUDGET);
        assertThat(result.status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
    }

    private static PreTransferAdvisoryService advisory() {
        return new PreTransferAdvisoryService(new PreTransferRuleScorer(new BigDecimal("3"), 5),
                (features, remaining) -> OptionalDouble.empty(), 0.6);
    }

    @Test
    void excessWorkReturnsUnavailableAndCapacityIsReleased() throws Exception {
        var accounts = mock(AccountQuery.class);
        var history = mock(TransactionHistory.class);
        var entered = new CountDownLatch(2);
        var finish = new CountDownLatch(1);
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(null, 0, 0));
        when(accounts.findAccount(20L)).thenAnswer(call -> {
            entered.countDown();
            assertThat(finish.await(5, TimeUnit.SECONDS)).isTrue();
            return Optional.of(new AccountQuery.AccountSnapshot(
                    20L, 3L, AccountQuery.Status.ACTIVE, "VND", "**** **** 1234", "1234"));
        });
        var assessment = new TransferRiskAssessment(accounts, history, Clock.systemUTC(), advisory());
        var actor = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");
        try (var workers = Executors.newFixedThreadPool(2)) {
            var first = workers.submit(() -> assessment.assess(actor, "10", "20", new BigDecimal("900.00")));
            var second = workers.submit(() -> assessment.assess(actor, "10", "20", new BigDecimal("900.00")));
            try {
                assertThat(entered.await(3, TimeUnit.SECONDS)).isTrue();
                assertThat(assessment.assess(actor, "10", "20", new BigDecimal("900.00")).status())
                        .isEqualTo(PreTransferAdvisoryService.Status.UNAVAILABLE);
                verifyNoInteractions(history);
            } finally {
                finish.countDown();
            }
            first.get(3, TimeUnit.SECONDS);
            second.get(3, TimeUnit.SECONDS);
        }
        assertThat(assessment.assess(actor, "10", "20", new BigDecimal("900.00")).status())
                .isEqualTo(PreTransferAdvisoryService.Status.INSUFFICIENT_HISTORY);
    }

    @Test
    void databaseTimeoutSurfacesAsUnavailableInsteadOfInsufficientHistory() {
        var accounts = mock(AccountQuery.class);
        var history = mock(TransactionHistory.class);
        when(accounts.findAccount(20L)).thenThrow(new QueryTimeoutException("test timeout"));
        var assessment = new TransferRiskAssessment(accounts, history, Clock.systemUTC(), advisory());
        var actor = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");
        assertThat(assessment.assess(actor, "10", "20", new BigDecimal("900.00")).status())
                .isEqualTo(PreTransferAdvisoryService.Status.UNAVAILABLE);
        verifyNoInteractions(history);
    }
}

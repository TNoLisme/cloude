package com.simulatedbank.transfercandidate.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import com.simulatedbank.banking.fraud.domain.PreTransferRuleScorer;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import com.simulatedbank.banking.transfer.application.TransferActor;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.Set;
import org.junit.jupiter.api.Test;

class TransferRiskAssessmentControllerTest {
    private static final int MAX_BODY = 4096;

    private final AccountQuery accounts = mock(AccountQuery.class);
    private final TransactionHistory history = mock(TransactionHistory.class);
    private final TransferActor customer =
            new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");
    private final TransferRiskAssessmentController controller = new TransferRiskAssessmentController(
            assessment(), MAX_BODY);

    @Test
    void deniesStaffBeforeTouchingAccountsOrHistory() {
        var staff = new TransferActor(9, null, Set.of("ROLE_ADMIN", "TRANSFER_CREATE"), "correlation", "request");

        assertThatThrownBy(() -> controller.assess(staff, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"100.00","currency":"VND"}
                """)))
                .isInstanceOfSatisfying(BankingBusinessException.class,
                        failure -> assertThat(failure.code()).isEqualTo(ErrorCode.AUTH_FORBIDDEN));
        verifyNoInteractions(accounts, history);
    }

    @Test
    void rejectsClientSuppliedCustomerIdAndScores() {
        for (String payload : new String[] {
                "{\"sourceAccountId\":\"10\",\"destination\":{\"accountId\":\"20\"},\"amount\":\"100.00\","
                        + "\"currency\":\"VND\",\"customerId\":3}",
                "{\"sourceAccountId\":\"10\",\"destination\":{\"accountId\":\"20\"},\"amount\":\"100.00\","
                        + "\"currency\":\"VND\",\"score\":0.9}",
                "{\"sourceAccountId\":\"10\",\"destination\":{\"accountId\":\"20\"},\"amount\":\"100.00\","
                        + "\"currency\":\"VND\",\"features\":{\"historyCount\":50}}"}) {
            assertThatThrownBy(() -> controller.assess(customer, body(payload)))
                    .isInstanceOfSatisfying(BankingBusinessException.class,
                            failure -> assertThat(failure.code()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        }
        verifyNoInteractions(accounts, history);
    }

    @Test
    void rejectsOversizedBodyBeforeParsingAnything() {
        var oversized = "{\"sourceAccountId\":\"10\",\"destination\":{\"accountId\":\"20\"},\"amount\":\"100.00\","
                + "\"currency\":\"VND\",\"pad\":\"" + "x".repeat(MAX_BODY) + "\"}";

        assertThatThrownBy(() -> controller.assess(customer, body(oversized)))
                .isInstanceOfSatisfying(BankingBusinessException.class,
                        failure -> assertThat(failure.code()).isEqualTo(ErrorCode.REQUEST_TOO_LARGE));
        verifyNoInteractions(accounts, history);
    }

    @Test
    void returnsAdvisoryCodesWithoutNumericScore() {
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("200"), 6, 0));

        var response = controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"900.00","currency":"VND"}
                """));

        assertThat(response.status()).isEqualTo("WARNING");
        assertThat(response.reasons()).containsExactly("NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE");
        assertThat(response.correlationId()).isEqualTo("correlation");
        verify(history).advisory(eq(2L), eq(10L), eq(20L), any(), any(), any());
    }

    @Test
    void reportsInsufficientHistoryInsteadOfSafe() {
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(null, 0, 0));

        var response = controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"900.00","currency":"VND"}
                """));

        assertThat(response.status()).isEqualTo("INSUFFICIENT_HISTORY");
        assertThat(response.reasons()).containsExactly("NEW_RECIPIENT");
    }

    private TransferRiskAssessment assessment() {
        var advisory = new PreTransferAdvisoryService(new PreTransferRuleScorer(new BigDecimal("3"), 5),
                (features, remaining) -> OptionalDouble.empty(), 0.6);
        return new TransferRiskAssessment(accounts, history, Clock.systemUTC(), advisory);
    }

    private static AccountQuery.AccountSnapshot snapshot(long id, AccountQuery.Status status) {
        return new AccountQuery.AccountSnapshot(id, 3L, status, "VND", "**** **** 1234", "1234");
    }

    private static byte[] body(String json) {
        return json.getBytes(StandardCharsets.UTF_8);
    }
}

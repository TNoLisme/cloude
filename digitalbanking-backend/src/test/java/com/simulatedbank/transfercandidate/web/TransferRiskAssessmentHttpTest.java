package com.simulatedbank.transfercandidate.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.fraud.config.FraudAdvisoryConfiguration;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * HTTP-level checks for the advisory endpoint: only a CUSTOMER holding TRANSFER_CREATE reaches the
 * use case, and the response carries advisory codes without any money side effect. The advisory
 * configuration is imported directly because the endpoint is off by default.
 */
@SpringBootTest(classes = com.simulatedbank.banking.BackendApplication.class, properties = {
        "app.identity.enabled=false",
        "app.customer.enabled=false",
        "app.account.enabled=false",
        "app.admin.enabled=false",
        "app.audit.enabled=false",
        "app.limit.enabled=false",
        "app.fraud.enabled=false",
        "app.notification.enabled=false",
        "app.transfer.advisory.enabled=true",
        "spring.autoconfigure.exclude=org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration,"
                + "org.springframework.boot.hibernate.autoconfigure.HibernateJpaAutoConfiguration,"
                + "org.springframework.boot.flyway.autoconfigure.FlywayAutoConfiguration"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TransferAdvisoryConfiguration.class, FraudAdvisoryConfiguration.class,
        TransferRiskAssessmentHttpTest.Fakes.class})
class TransferRiskAssessmentHttpTest {
    private static final String DRAFT = """
            {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"900.00","currency":"VND"}
            """;

    @Autowired MockMvc mvc;
    @Autowired Fakes fakes;

    @BeforeEach
    void resetFakes() {
        // Registered beans are shared across the class; only this test's calls may be observed.
        org.mockito.Mockito.clearInvocations(fakes.accounts, fakes.history);
        fakes.destinationStatus = AccountQuery.Status.ACTIVE;
    }

    @Test
    void customerWithTransferCreateGetsAdvisoryCodesAndNoStore() throws Exception {
        fakes.historyResult = new TransactionHistory.AdvisoryFeatures(new BigDecimal("200"), 6, 0);
        mvc.perform(post("/api/v1/transfer-risk-assessment").header("Authorization", "Bearer customer-a")
                        .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.status").value("WARNING"))
                .andExpect(jsonPath("$.reasons[0]").value("NEW_RECIPIENT"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty())
                .andExpect(jsonPath("$.score").doesNotExist());
        verify(fakes.accounts).assertOwnership(eq(10L), eq(11L), any());
        verify(fakes.history).advisory(eq(11L), eq(10L), eq(20L), any(), any(), any());
    }

    @Test
    void anonymousIsUnauthorized() throws Exception {
        mvc.perform(post("/api/v1/transfer-risk-assessment").contentType(MediaType.APPLICATION_JSON)
                        .content(DRAFT))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTH_SESSION_EXPIRED"));
    }

    @Test
    void staffAndCustomerWithoutTransferCreateAreForbiddenBeforeReadingHistory() throws Exception {
        for (String token : new String[] {"staff-read", "customer-no-transfer"}) {
            var result = mvc.perform(post("/api/v1/transfer-risk-assessment")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("AUTH_FORBIDDEN"))
                    .andReturn();
            assertThat(result.getResponse().getContentAsString()).doesNotContain("WARNING", "NO_WARNING");
        }
        org.mockito.Mockito.verifyNoInteractions(fakes.history);
    }

    @Test
    void foreignSourceOwnershipIsRejectedWithoutHistoryQuery() throws Exception {
        org.mockito.Mockito.doThrow(new com.simulatedbank.banking.common.error.BankingBusinessException(
                        com.simulatedbank.banking.common.error.ErrorCode.AUTH_FORBIDDEN))
                .when(fakes.accounts).assertOwnership(eq(10L), eq(12L), any());
        mvc.perform(post("/api/v1/transfer-risk-assessment").header("Authorization", "Bearer customer-b")
                        .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("AUTH_FORBIDDEN"));
        org.mockito.Mockito.verifyNoInteractions(fakes.history);
    }

    @Test
    void cookieSessionRequiresTheMatchingCsrfToken() throws Exception {
        fakes.historyResult = new TransactionHistory.AdvisoryFeatures(new BigDecimal("200"), 6, 0);
        mvc.perform(post("/api/v1/transfer-risk-assessment").cookie(new jakarta.servlet.http.Cookie("DB_SESSION", "customer-a"))
                        .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("AUTH_FORBIDDEN"));
        mvc.perform(post("/api/v1/transfer-risk-assessment").cookie(new jakarta.servlet.http.Cookie("DB_SESSION", "customer-a"))
                        .header("X-CSRF-Token", "csrf-b")
                        .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/transfer-risk-assessment").cookie(new jakarta.servlet.http.Cookie("DB_SESSION", "customer-a"))
                        .header("X-CSRF-Token", "csrf-a")
                        .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                .andExpect(status().isOk());
    }

    @Test
    void inactiveDestinationIsRejectedWithoutHistoryQuery() throws Exception {
        fakes.destinationStatus = AccountQuery.Status.CLOSED;
        mvc.perform(post("/api/v1/transfer-risk-assessment").header("Authorization", "Bearer customer-a")
                        .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ACCOUNT_INACTIVE"));
        org.mockito.Mockito.verifyNoInteractions(fakes.history);
    }

    @Test
    void unknownDestinationReturnsNotFoundSoTheUiCanReportUnavailable() throws Exception {
        fakes.destinationStatus = null;
        mvc.perform(post("/api/v1/transfer-risk-assessment").header("Authorization", "Bearer customer-a")
                        .contentType(MediaType.APPLICATION_JSON).content(DRAFT))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ACCOUNT_NOT_FOUND"));
        org.mockito.Mockito.verifyNoInteractions(fakes.history);
    }

    @TestConfiguration
    static class Fakes {
        @Bean com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery advisoryThresholds() {
            return new com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery() {
                public java.util.OptionalDouble activeThreshold(String code, java.time.Instant at) {
                    return java.util.OptionalDouble.empty();
                }
                public java.util.Optional<RulePolicy> activeRulePolicy(java.time.Instant at) {
                    return Optional.of(new RulePolicy(1, new BigDecimal("3"), 5, 6, 2));
                }
            };
        }

        final AccountQuery accounts = mock(AccountQuery.class);
        final TransactionHistory history = mock(TransactionHistory.class);
        volatile TransactionHistory.AdvisoryFeatures historyResult =
                new TransactionHistory.AdvisoryFeatures(null, 0, 0);
        volatile AccountQuery.Status destinationStatus = AccountQuery.Status.ACTIVE;

        @Bean AccountQuery advisoryAccounts() {
            when(accounts.findAccount(20L)).thenAnswer(invocation -> Optional.ofNullable(destinationStatus)
                    .map(status -> new AccountQuery.AccountSnapshot(20L, 99L, status, "VND",
                            "**** **** 6789", "6789")));
            return accounts;
        }

        @Bean TransactionHistory advisoryHistory() {
            when(history.advisory(any(Long.class), any(Long.class), any(Long.class), any(), any(), any()))
                    .thenAnswer(invocation -> historyResult);
            return history;
        }

        @Bean SessionAuthenticator sessionAuthenticator() {
            return token -> Optional.ofNullable(switch (token) {
                case "customer-a" -> session("1", "11", "csrf-a", "ROLE_CUSTOMER", "TRANSFER_CREATE");
                case "customer-b" -> session("2", "12", "csrf-b", "ROLE_CUSTOMER", "TRANSFER_CREATE");
                case "customer-no-transfer" -> session("3", "13", "csrf-c", "ROLE_CUSTOMER");
                case "staff-read" -> session("4", null, "csrf-d", "ROLE_OPERATIONS", "TRANSACTION_READ");
                default -> null;
            });
        }

        private static SessionAuthenticator.Session session(String user, String customer, String csrf,
                String... authorities) {
            return new SessionAuthenticator.Session(user, customer, Set.of(authorities), HmacService.sha256Hex(csrf));
        }
    }
}

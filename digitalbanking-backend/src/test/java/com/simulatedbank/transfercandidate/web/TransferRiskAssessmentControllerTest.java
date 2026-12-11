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
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.ClassifierStatus;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import com.simulatedbank.banking.fraud.domain.PreTransferRuleScorer;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import com.simulatedbank.banking.transfer.application.TransferActor;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.List;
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
    void capabilityOffReturnsUnavailableWithoutLegacyWarning() {
        var response = (TransferRiskAssessmentController.ScenarioResponse) controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"900.00","currency":"VND"}
                """), "scenarios-v1");
        assertThat(response.status()).isEqualTo("UNAVAILABLE");
        assertThat(response.caseCode()).isNull();
        assertThat(response.questionCode()).isNull();
        verifyNoInteractions(accounts, history);
    }

    @Test
    void deniesStaffWhenCapabilityDisabled() {
        var staff = new TransferActor(9, null, Set.of("ROLE_ADMIN", "TRANSFER_CREATE"), "correlation", "request");
        assertThatThrownBy(() -> controller.assess(staff, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"900.00","currency":"VND"}
                """), "scenarios-v1"))
                .isInstanceOfSatisfying(BankingBusinessException.class,
                        failure -> assertThat(failure.code()).isEqualTo(ErrorCode.AUTH_FORBIDDEN));
        verifyNoInteractions(accounts, history);
    }

    @Test
    void capabilityOnEmitsOnlyRuleOwnedQuestion() {
        controller.setScenarioEnabled(true);
        controller.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                3, 3, new BigDecimal("3"), new BigDecimal("2")));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(5, 1, new BigDecimal("100"), true,
                        1, new BigDecimal("100"), 600L, new BigDecimal("100"), 0, 0, null, null,
                        1, new BigDecimal("100"), true, 0, null, null)));
        var response = (TransferRiskAssessmentController.ScenarioResponse) controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","currency":"VND","includeClassifier":false}
                """), "scenarios-v1");
        assertThat(response.status()).isEqualTo("WARNING");
        assertThat(response.caseCode()).isEqualTo("C2");
        assertThat(response.questionCode()).isEqualTo("SECOND_TRANSFER_ESCALATION");
        verify(accounts).assertOwnership(10L, 2L, "correlation");
    }

    @Test
    void incompleteFactsDoNotBecomeNoWarning() {
        controller.setScenarioEnabled(true);
        controller.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                3, 3, new BigDecimal("3"), new BigDecimal("2")));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(5, 1, new BigDecimal("100"), false,
                        1, new BigDecimal("100"), 600L, new BigDecimal("100"), 0, 0, null, null,
                        1, new BigDecimal("100"), false, 0, null, null)));
        var response = (TransferRiskAssessmentController.ScenarioResponse) controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":false}
                """), "scenarios-v1");
        assertThat(response.status()).isEqualTo("UNAVAILABLE");
        assertThat(response.caseCode()).isNull();
    }

    @Test
    void scenarioTimeoutReturnsUnavailableWithoutLeakingFacts() {
        controller.setScenarioEnabled(true);
        controller.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                3, 3, new BigDecimal("3"), new BigDecimal("2")));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenThrow(new org.springframework.dao.QueryTimeoutException("timeout"));
        var response = (TransferRiskAssessmentController.ScenarioResponse) controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":false}
                """), "scenarios-v1");
        assertThat(response.status()).isEqualTo("UNAVAILABLE");
        assertThat(response.caseCode()).isNull();
        assertThat(response.questionCode()).isNull();
    }

    @Test
    void combinedHistoryTimeoutDoesNotExposeWarning() {
        controller.setScenarioEnabled(true);
        controller.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                3, 3, new BigDecimal("3"), new BigDecimal("2")));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenThrow(new org.springframework.dao.QueryTimeoutException("timeout"));
        var response = (TransferRiskAssessmentController.ScenarioResponse) controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":true}
                """), "scenarios-v1");
        assertThat(response.status()).isEqualTo("UNAVAILABLE");
        assertThat(response.caseCode()).isNull();
        assertThat(response.questionCode()).isNull();
    }

    @Test
    void classifierFailureAndAiOnlyResultNeverExposeCombinedWarning() {
        for (boolean fail : new boolean[] {false, true}) {
            var service = new PreTransferAdvisoryService(new PreTransferRuleScorer(new BigDecimal("3"), 5),
                    (features, remaining) -> {
                        if (fail) throw new IllegalStateException("provider failed");
                        return OptionalDouble.of(0.99);
                    }, 0.6);
            var local = new TransferRiskAssessmentController(
                    new TransferRiskAssessment(accounts, history, Clock.systemUTC(), service), MAX_BODY);
            local.setScenarioEnabled(true);
            local.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                    5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                    java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                    3, 3, new BigDecimal("3"), new BigDecimal("2")));
            when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
            when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                    .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("200"), 6, 2));
            var response = (TransferRiskAssessmentController.ScenarioResponse) local.assess(customer, body("""
                    {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":true}
                    """), "scenarios-v1");
            assertThat(response.status()).isEqualTo("UNAVAILABLE");
            assertThat(response.caseCode()).isNull();
            assertThat(response.questionCode()).isNull();
        }
    }

    @Test
    void distinctCustomerIdentityEnablesC5() {
        controller.setScenarioEnabled(true);
        controller.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                3, 3, new BigDecimal("3"), new BigDecimal("2")));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(5, 1, new BigDecimal("100"), true,
                        0, BigDecimal.ZERO, null, null, 0, 0, null, null, 0, BigDecimal.ZERO,
                        true, 1, false, true)));
        var response = (TransferRiskAssessmentController.ScenarioResponse) controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":false}
                """), "scenarios-v1");
        assertThat(response.status()).isEqualTo("WARNING");
        assertThat(response.caseCode()).isEqualTo("C5");
        assertThat(response.questionCode()).isEqualTo("RECENT_INCOMING_FORWARD");
    }

    @Test
    void combinedHttpProviderTimeoutIsTracedAndCannotReplaceTheRuleCase() throws Exception {
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        var executor = java.util.concurrent.Executors.newSingleThreadExecutor();
        var received = new java.util.concurrent.CountDownLatch(1);
        server.setExecutor(executor);
        server.createContext("/systemone", exchange -> {
            try {
                exchange.getRequestBody().readAllBytes();
                received.countDown();
                Thread.sleep(2000);
                exchange.sendResponseHeaders(200, -1);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            } finally {
                exchange.close();
            }
        });
        server.start();
        try {
            var classifier = new com.simulatedbank.banking.fraud.domain.SystemOneAdvisoryClient(
                    new com.fasterxml.jackson.databind.ObjectMapper(),
                    java.net.URI.create("http://127.0.0.1:" + server.getAddress().getPort()),
                    "synthetic-provider-key", "synthetic-model", java.time.Duration.ofMillis(500));
            var service = new PreTransferAdvisoryService(new PreTransferRuleScorer(new BigDecimal("3"), 5),
                    classifier, 0.6);
            var trace = mock(com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.class);
            var local = new TransferRiskAssessmentController(new TransferRiskAssessment(accounts, history,
                    Clock.systemUTC(), service, java.time.Duration.ofSeconds(3), trace), MAX_BODY);
            local.setScenarioEnabled(true);
            local.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                    5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                    java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                    3, 3, new BigDecimal("3"), new BigDecimal("2")));
            when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
            when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                    .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(5, 0, new BigDecimal("100"), true,
                            0, BigDecimal.ZERO, null, null, 0, 0, null, null, 0, BigDecimal.ZERO, true, 0, null, null)));
            when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                    .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("100"), 5, 0));
            var rule = (TransferRiskAssessmentController.ScenarioResponse) local.assess(customer, body("""
                    {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":false}
                    """), "scenarios-v1");
            assertThat(rule.status()).isEqualTo("WARNING");
            assertThat(rule.caseCode()).isEqualTo("C1");
            var combined = (TransferRiskAssessmentController.CombinedScenarioResponse) local.assess(customer, body("""
                    {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":true}
                    """), "scenarios-v2");
            assertThat(combined.status()).isEqualTo("WARNING");
            assertThat(combined.caseCode()).isEqualTo("C1");
            assertThat(combined.questionCode()).isNull();
            assertThat(combined.reviewRecommended()).isFalse();
            var records = org.mockito.ArgumentCaptor.forClass(
                    com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.TraceRecord.class);
            org.mockito.Mockito.verify(trace, org.mockito.Mockito.times(2)).recordAsync(records.capture());
            var combinedTrace = records.getAllValues().get(1);
            assertThat(combinedTrace.evaluationPhase()).isEqualTo("COMBINED");
            assertThat(combinedTrace.classifierStatus()).isEqualTo("TIMEOUT");
            assertThat(combinedTrace.classifierScore()).isNull();
            assertThat(combinedTrace.ruleStatus()).isEqualTo("WARNING");
            assertThat(received.await(2, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
            assertThat(rule.caseCode()).isEqualTo("C1");
        } finally {
            server.stop(0);
            executor.shutdownNow();
        }
    }

    @Test
    void v3CreatesCustomerWideBurstWithoutCaseAndV2RemainsUnchanged() {
        var config = new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("1000000"), new BigDecimal("3"), new BigDecimal("500000"),
                java.time.Duration.ofHours(24), 2, new BigDecimal("3000000"), java.time.Duration.ofMinutes(10),
                3, 3, new BigDecimal("3"), new BigDecimal("2"));
        var local = new TransferRiskAssessmentController(assessment(), MAX_BODY);
        local.setScenarioEnabled(true);
        local.setScenarioConfig(config);
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(6, 1, new BigDecimal("500000"),
                        true, 0, BigDecimal.ZERO, null, null, 0, 0, null, null,
                        0, BigDecimal.ZERO, true, 0, null, null)));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("500000"), 6, 1,
                        new TransactionHistory.AdvisoryActivity(0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO,
                                1, new BigDecimal("600000"), 1, 1)));

        var v3 = (TransferRiskAssessmentController.CombinedScenarioResponse) local.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"1000000.00","includeClassifier":false}
                """), "scenarios-v3");
        assertThat(v3.status()).isEqualTo("WARNING");
        assertThat(v3.reasons()).containsExactly("UNUSUAL_TRANSFER_BURST");
        assertThat(v3.caseCode()).isNull();
        assertThat(v3.questionCode()).isNull();
        assertThat(v3.reviewRecommended()).isFalse();

        var v2 = (TransferRiskAssessmentController.CombinedScenarioResponse) local.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"1000000.00","includeClassifier":false}
                """), "scenarios-v2");
        assertThat(v2.status()).isEqualTo("NO_WARNING");
        assertThat(v2.reasons()).isEmpty();
        assertThat(v2.caseCode()).isNull();
        assertThat(v2.questionCode()).isNull();

        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("500000"), 6, 1));
        var missing = (TransferRiskAssessmentController.CombinedScenarioResponse) local.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"1000000.00","includeClassifier":false}
                """), "scenarios-v3");
        assertThat(missing.status()).isEqualTo("UNAVAILABLE");
        assertThat(missing.reasons()).isEmpty();
        assertThat(missing.caseCode()).isNull();
    }

    @Test
    void v2UsesClassifierOnlyToStrengthenARuleOwnedWarningAndTracesTheDecision() {
        for (double score : new double[]{0.9, 0.2, Double.NaN}) {
            var classifier = mock(com.simulatedbank.banking.fraud.domain.AdvisoryClassifier.class);
            var outcome = new com.simulatedbank.banking.fraud.domain.AdvisoryClassifier.ClassifierOutcome(
                    ClassifierStatus.SUCCESS,
                    OptionalDouble.of(score), "synthetic-model", "fixture-prompt", 200);
            when(classifier.scoreWithOutcome(any(), any(), any(), any())).thenReturn(outcome);
            var service = new PreTransferAdvisoryService(new PreTransferRuleScorer(new BigDecimal("3"), 5), classifier, 0.6);
            var traces = mock(com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.class);
            var local = new TransferRiskAssessmentController(new TransferRiskAssessment(accounts, history,
                    Clock.systemUTC(), service, java.time.Duration.ofSeconds(2), traces), MAX_BODY);
            local.setScenarioEnabled(true);
            local.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                    5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                    java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                    3, 3, new BigDecimal("3"), new BigDecimal("2")));
            when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
            when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                    .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("100"), 5, 0));
            when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                    .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(5, 0, new BigDecimal("100"), true,
                            0, BigDecimal.ZERO, null, null, 0, 0, null, null, 0, BigDecimal.ZERO, true, 0, null, null)));
            var response = (TransferRiskAssessmentController.CombinedScenarioResponse) local.assess(customer, body("""
                    {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":true}
                    """), "scenarios-v2");
            assertThat(response.caseCode()).isEqualTo("C1");
            assertThat(response.status()).isEqualTo("WARNING");
            assertThat(response.reviewRecommended()).isEqualTo(score == 0.9);
            var record = org.mockito.ArgumentCaptor.forClass(com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.TraceRecord.class);
            verify(traces).recordAsync(record.capture());
            assertThat(record.getValue().evaluationPhase()).isEqualTo("COMBINED");
            assertThat(record.getValue().rulePolicySnapshot()).containsEntry("caseCode", "C1")
                    .containsEntry("reviewRecommended", score == 0.9);
            assertThat(record.getValue().classifierStatus()).isEqualTo(Double.isNaN(score) ? "INVALID_RESPONSE" : "SUCCESS");

            var negative = (TransferRiskAssessmentController.CombinedScenarioResponse) local.assess(customer, body("""
                    {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"200.00","includeClassifier":true}
                    """), "scenarios-v2");
            assertThat(negative.status()).isEqualTo("NO_WARNING");
            assertThat(negative.caseCode()).isNull();
            assertThat(negative.reviewRecommended()).isFalse();
        }
    }

    @Test
    void c5FailsClosedWhenCounterpartyIdentityMissing() {
        controller.setScenarioEnabled(true);
        controller.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("100"), new BigDecimal("3"), new BigDecimal("100"),
                java.time.Duration.ofHours(2), 3, new BigDecimal("500"), java.time.Duration.ofMinutes(30),
                3, 3, new BigDecimal("3"), new BigDecimal("2")));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(5, 1, new BigDecimal("100"), true,
                        0, BigDecimal.ZERO, null, null, 0, 0, null, null, 0, BigDecimal.ZERO,
                        true, 1, false, null)));
        var response = (TransferRiskAssessmentController.ScenarioResponse) controller.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"400.00","includeClassifier":false}
                """), "scenarios-v1");
        assertThat(response.status()).isEqualTo("UNAVAILABLE");
        assertThat(response.caseCode()).isNull();
    }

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

    @Test
    void scenariosV3TriggersUnusualTransferBurstWhileV2PreservesNoWarning() {
        var burstAdvisory = new PreTransferAdvisoryService(
                new PreTransferRuleScorer(new BigDecimal("3"), 5),
                new com.simulatedbank.banking.fraud.domain.AdvisoryClassifier() {
                    @Override
                    public OptionalDouble score(PreTransferAdvisoryService.Features features, java.time.Duration remaining) {
                        return OptionalDouble.of(0.85);
                    }

                    @Override
                    public ClassifierOutcome scoreWithOutcome(PreTransferAdvisoryService.Features features,
                            PreTransferRuleScorer.Result rule, ScenarioContext scenario, java.time.Duration remaining) {
                        return new ClassifierOutcome(ClassifierStatus.SUCCESS, OptionalDouble.of(0.85),
                                "clef-omni", "internal-advisory-v3", 200);
                    }
                },
                () -> Optional.of(new com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.ClassifierConfig(1, 0.400)),
                true);
        var burstController = new TransferRiskAssessmentController(
                new TransferRiskAssessment(accounts, history, Clock.systemUTC(), burstAdvisory), MAX_BODY);
        burstController.setScenarioEnabled(true);
        burstController.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("1000000"), new BigDecimal("3"), new BigDecimal("500000"),
                java.time.Duration.ofHours(24), 3, new BigDecimal("3000000"), java.time.Duration.ofMinutes(30),
                3, 2, new BigDecimal("3"), new BigDecimal("2")));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(6, 0, new BigDecimal("500000"),
                        true, 0, BigDecimal.ZERO, null, null, 0, 0, null, null,
                        0, BigDecimal.ZERO, true, 0, null, null)));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("500000"), 6, 0,
                        new TransactionHistory.AdvisoryActivity(0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO,
                                1, new BigDecimal("600000"), 1, 1)));

        var v2 = (TransferRiskAssessmentController.CombinedScenarioResponse) burstController.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"1000000.00","currency":"VND","includeClassifier":true}
                """), "scenarios-v2");
        assertThat(v2.status()).isEqualTo("NO_WARNING");
        assertThat(v2.reasons()).isEmpty();
        assertThat(v2.caseCode()).isNull();
        assertThat(v2.reviewRecommended()).isFalse();

        var v3 = (TransferRiskAssessmentController.CombinedScenarioResponse) burstController.assess(customer, body("""
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"1000000.00","currency":"VND","includeClassifier":true}
                """), "scenarios-v3");
        assertThat(v3.status()).isEqualTo("WARNING");
        assertThat(v3.reasons()).containsExactly("UNUSUAL_TRANSFER_BURST");
        assertThat(v3.caseCode()).isNull();
        assertThat(v3.questionCode()).isNull();
        assertThat(v3.reviewRecommended()).isTrue();
    }

    @Test
    void scenariosV4AppliesProviderLedThresholdsAndRuleFallbackMatrix() {
        var customer = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "correlation", "request");
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        var config = new PreTransferAdvisory.ScenarioConfig(
                5, new BigDecimal("3"), new BigDecimal("1000000"), new BigDecimal("3"), new BigDecimal("500000"),
                java.time.Duration.ofHours(24), 3, new BigDecimal("3000000"), java.time.Duration.ofMinutes(30),
                3, 2, new BigDecimal("3"), new BigDecimal("2"));
        String requestJson = """
                {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"1000000.00","currency":"VND","includeClassifier":true}
                """;
        var c1Facts = new TransactionHistory.ScenarioFacts(6, 0, new BigDecimal("100000"),
                true, 0, BigDecimal.ZERO, null, null, 0, 0, null, null,
                0, BigDecimal.ZERO, true, 0, null, null);
        var clearFacts = new TransactionHistory.ScenarioFacts(6, 2, new BigDecimal("500000"),
                true, 0, BigDecimal.ZERO, null, null, 2, 2, new BigDecimal("500000"), 86400L,
                0, BigDecimal.ZERO, true, 0, null, null);
        var activity = new TransactionHistory.AdvisoryFeatures(new BigDecimal("100000"), 6, 0,
                new TransactionHistory.AdvisoryActivity(0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO,
                        0, BigDecimal.ZERO, 0, 1));

        // Helper-like matrix over (ruleMatches, classifierStatus, score)
        record Case(boolean ruleWarn, ClassifierStatus status, double score, boolean dualConfigPresent,
                    String expectedStatus, String expectedLevel, String expectedCase, String expectedSource) {}
        var matrix = List.of(
                new Case(true, ClassifierStatus.SUCCESS, 0.699999, true, "NO_WARNING", "NONE", null, "PROVIDER"),
                new Case(false, ClassifierStatus.SUCCESS, 0.699999, true, "NO_WARNING", "NONE", null, "PROVIDER"),
                new Case(false, ClassifierStatus.SUCCESS, 0.70, true, "WARNING", "YELLOW", null, "PROVIDER"),
                new Case(false, ClassifierStatus.SUCCESS, 0.899999, true, "WARNING", "YELLOW", null, "PROVIDER"),
                new Case(false, ClassifierStatus.SUCCESS, 0.90, true, "WARNING", "RED", null, "PROVIDER"),
                new Case(true, ClassifierStatus.SUCCESS, 0.92, true, "WARNING", "RED", "C1", "PROVIDER"),
                new Case(true, ClassifierStatus.TIMEOUT, Double.NaN, true, "WARNING", "YELLOW", "C1", "RULE"),
                new Case(false, ClassifierStatus.HTTP_ERROR, Double.NaN, true, "NO_WARNING", "NONE", null, "RULE"),
                new Case(true, ClassifierStatus.INVALID_RESPONSE, Double.NaN, true, "WARNING", "YELLOW", "C1", "RULE"),
                new Case(true, ClassifierStatus.DISABLED, Double.NaN, false, "WARNING", "YELLOW", "C1", "RULE")
        );

        for (var entry : matrix) {
            when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                    .thenReturn(Optional.of(entry.ruleWarn() ? c1Facts : clearFacts));
            when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any())).thenReturn(activity);

            var traces = mock(com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.class);
            var classifier = mock(com.simulatedbank.banking.fraud.domain.AdvisoryClassifier.class);
            if (entry.dualConfigPresent()) {
                var outcome = new com.simulatedbank.banking.fraud.domain.AdvisoryClassifier.ClassifierOutcome(
                        entry.status(),
                        entry.status() == ClassifierStatus.SUCCESS ? OptionalDouble.of(entry.score()) : OptionalDouble.empty(),
                        "clef-omni", "internal-advisory-v4",
                        entry.status() == ClassifierStatus.SUCCESS ? 200 : null);
                when(classifier.scoreWithOutcome(any(), any(), any(), any())).thenReturn(outcome);
            }
            var service = new PreTransferAdvisoryService(
                    new PreTransferRuleScorer(new BigDecimal("3"), 5),
                    classifier,
                    () -> Optional.empty(),
                    () -> entry.dualConfigPresent()
                            ? Optional.of(new com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig(2, 0.70, 0.90))
                            : Optional.empty());
            var local = new TransferRiskAssessmentController(
                    new TransferRiskAssessment(accounts, history, Clock.systemUTC(), service,
                            java.time.Duration.ofSeconds(4), traces), MAX_BODY);
            local.setScenarioEnabled(true);
            local.setScenarioConfig(config);

            var response = (TransferRiskAssessmentController.ScenarioV4Response) local.assess(
                    customer, body(requestJson), "scenarios-v4");
            assertThat(response.status()).isEqualTo(entry.expectedStatus());
            assertThat(response.warningLevel()).isEqualTo(entry.expectedLevel());
            assertThat(response.caseCode()).isEqualTo(entry.expectedCase());

            var record = org.mockito.ArgumentCaptor.forClass(
                    com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.TraceRecord.class);
            verify(traces).recordAsync(record.capture());
            assertThat(record.getValue().warningLevel()).isEqualTo(entry.expectedLevel());
            assertThat(record.getValue().decisionSource()).isEqualTo(entry.expectedSource());
            if (entry.dualConfigPresent()) {
                assertThat(record.getValue().classifierThreshold()).isEqualTo(0.70);
                assertThat(record.getValue().classifierRedThreshold()).isEqualTo(0.90);
            } else {
                assertThat(record.getValue().classifierRedThreshold()).isNull();
            }
        }
    }

    @Test
    void scenariosV4RecordsRecipientActivityInTraceAndKeepsRuleFallbackWhenProjectionFails() {
        var requestJson = "{\"sourceAccountId\":\"10\",\"destination\":{\"accountId\":\"20\"},\"amount\":\"450000.00\",\"currency\":\"VND\",\"includeClassifier\":true}";
        var config = new PreTransferAdvisory.ScenarioConfig(
                3, new BigDecimal("3"), new BigDecimal("300000"), new BigDecimal("5"), new BigDecimal("500000"),
                java.time.Duration.ofHours(24), 3, new BigDecimal("500000"), java.time.Duration.ofMinutes(10),
                2, 7, new BigDecimal("2"), new BigDecimal("2"));
        when(accounts.findAccount(20L)).thenReturn(Optional.of(snapshot(20L, AccountQuery.Status.ACTIVE)));
        when(accounts.findAccountOpenedAt(20L)).thenReturn(Optional.of(java.time.Instant.now().minus(java.time.Duration.ofDays(20))));
        var c1Facts = new TransactionHistory.ScenarioFacts(
                5, 0, new BigDecimal("100000"),
                true, 0, BigDecimal.ZERO, null, null, 0, 0, null, null,
                0, BigDecimal.ZERO, true, 0, null, null);
        when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Optional.of(c1Facts));
        when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("100000"), 6, 0,
                        new TransactionHistory.AdvisoryActivity(0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO,
                                0, BigDecimal.ZERO, 0, 1)));
        when(history.advisoryRecipientActivity(eq(20L), eq(3L), any(), any(), any()))
                .thenThrow(new IllegalStateException("projection timeout"));

        var traces = mock(com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.class);
        var classifier = mock(com.simulatedbank.banking.fraud.domain.AdvisoryClassifier.class);
        when(classifier.scoreWithOutcome(any(), any(), any(), any())).thenReturn(
                new com.simulatedbank.banking.fraud.domain.AdvisoryClassifier.ClassifierOutcome(
                        ClassifierStatus.TIMEOUT, OptionalDouble.empty(), "clef-omni", "internal-advisory-v5", null));

        var service = new PreTransferAdvisoryService(
                new PreTransferRuleScorer(new BigDecimal("3"), 5),
                classifier,
                Optional::empty,
                () -> Optional.of(new com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.DualClassifierConfig(2, 0.70, 0.90)));
        var local = new TransferRiskAssessmentController(
                new TransferRiskAssessment(accounts, history, Clock.systemUTC(), service,
                        java.time.Duration.ofSeconds(4), traces), MAX_BODY);
        local.setScenarioEnabled(true);
        local.setScenarioConfig(config);

        var response = (TransferRiskAssessmentController.ScenarioV4Response) local.assess(
                customer, body(requestJson), "scenarios-v4");

        assertThat(response.status()).isEqualTo("WARNING");
        assertThat(response.warningLevel()).isEqualTo("YELLOW");
        assertThat(response.caseCode()).isEqualTo("C1");

        var record = org.mockito.ArgumentCaptor.forClass(
                com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.TraceRecord.class);
        verify(traces).recordAsync(record.capture());
        @SuppressWarnings("unchecked")
        var raSnapshot = (java.util.Map<String, Object>) record.getValue().featureSnapshot().get("recipientActivity");
        assertThat(raSnapshot).isNotNull();
        assertThat(raSnapshot.get("version")).isEqualTo("recipient-activity-v1");
        assertThat(raSnapshot.get("currentWindowComplete")).isEqualTo(false);
        assertThat(raSnapshot.get("baselineStatus")).isEqualTo("UNAVAILABLE");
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

package com.simulatedbank.transfercandidate.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort;
import com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import com.simulatedbank.banking.fraud.domain.PreTransferRuleScorer;
import com.simulatedbank.banking.fraud.domain.SystemOneAdvisoryClient;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import com.simulatedbank.banking.transfer.application.TransferActor;
import com.sun.net.httpserver.HttpServer;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

/** Real HTTP adapter -> Fraud -> Transfer controller/JSON/trace, with synthetic read ports. No bank E2E. */
class SystemOneAdvisoryWiringTest {
    record Reply(int http, String body, boolean slow, String level, String outcome) { }

    @Test
    void providerBoundariesAndHttpFailuresFlowThroughTheActualAdapter() throws Exception {
        var reply = new AtomicReference<Reply>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var executor = Executors.newCachedThreadPool();
        server.setExecutor(executor);
        var requests = new ArrayList<String>();
        server.createContext("/systemone", exchange -> {
            var response = reply.get();
            synchronized (requests) { requests.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8)); }
            try {
                if (response.slow()) Thread.sleep(900);
                byte[] bytes = response.body().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(response.http(), bytes.length);
                exchange.getResponseBody().write(bytes);
            } catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); }
            finally { exchange.close(); }
        });
        server.start();
        try {
            var mapper = new ObjectMapper();
            var accounts = mock(AccountQuery.class);
            var history = mock(TransactionHistory.class);
            when(accounts.findAccount(20L)).thenReturn(Optional.of(
                    new AccountQuery.AccountSnapshot(20, 3, AccountQuery.Status.ACTIVE, "VND", "**** **** 0020", "0020")));
            var traces = new ArrayList<AdvisoryAssessmentTracePort.TraceRecord>();
            var actor = new TransferActor(1, 2L, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "synthetic", "synthetic");
            for (boolean ruleWarning : List.of(true, false)) {
                when(history.advisoryScenarioFacts(eq(2L), eq(10L), eq(20L), any(), any(), any(), any(), any(), any(), any()))
                        .thenReturn(Optional.of(new TransactionHistory.ScenarioFacts(6, ruleWarning ? 0 : 2,
                                new BigDecimal("100000"), true, 0, BigDecimal.ZERO, null, null,
                                0, 0, null, null, 0, BigDecimal.ZERO, true, 0, null, null)));
                when(history.advisory(eq(2L), eq(10L), eq(20L), any(), any(), any()))
                        .thenReturn(new TransactionHistory.AdvisoryFeatures(new BigDecimal("100000"), 6, 0,
                                new TransactionHistory.AdvisoryActivity(0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO,
                                        0, BigDecimal.ZERO, 0, 1)));
                for (var response : List.of(
                        success("0.6999", "NONE"), success("0.7000", "YELLOW"),
                        success("0.8999", "YELLOW"), success("0.9000", "RED"),
                        new Reply(503, "{}", false, null, "HTTP_ERROR"),
                        new Reply(200, "{\"answers\":{}}", false, null, "INVALID_RESPONSE"),
                        new Reply(200, "{}", true, null, "TIMEOUT"))) {
                    reply.set(response);
                    var client = new SystemOneAdvisoryClient(mapper,
                            URI.create("http://127.0.0.1:" + server.getAddress().getPort()), "synthetic-key", "synthetic-model",
                            response.slow() ? Duration.ofMillis(300) : Duration.ofSeconds(2));
                    var service = new PreTransferAdvisoryService(new PreTransferRuleScorer(new BigDecimal("3"), 5),
                            client, Optional::empty,
                            () -> Optional.of(new AdvisoryThresholdQuery.DualClassifierConfig(2, 0.7, 0.9)));
                    var controller = new TransferRiskAssessmentController(new TransferRiskAssessment(
                            accounts, history, Clock.systemUTC(), service, Duration.ofMillis(4500), traces::add), 4096);
                    controller.setScenarioEnabled(true);
                    controller.setScenarioConfig(new PreTransferAdvisory.ScenarioConfig(5, new BigDecimal("3"),
                            new BigDecimal("1000000"), new BigDecimal("3"), new BigDecimal("500000"), Duration.ofHours(2),
                            3, new BigDecimal("3000000"), Duration.ofMinutes(30), 3, 3, new BigDecimal("3"), new BigDecimal("2")));
                    var result = controller.assess(actor, """
                            {"sourceAccountId":"10","destination":{"accountId":"20"},"amount":"1000000.00",
                             "currency":"VND","includeClassifier":true,"draftId":"wiring-test"}
                            """.getBytes(StandardCharsets.UTF_8), "scenarios-v4");
                    var json = mapper.readTree(mapper.writeValueAsBytes(result));
                    var trace = traces.getLast();
                    String level = response.level() != null ? response.level() : ruleWarning ? "YELLOW" : "NONE";
                    assertThat(json.size()).isEqualTo(6);
                    assertThat(json.get("warningLevel").asText()).isEqualTo(level);
                    assertThat(json.get("status").asText()).isEqualTo(level.equals("NONE") ? "NO_WARNING" : "WARNING");
                    assertThat(json.get("caseCode").isNull()).isEqualTo(!ruleWarning || level.equals("NONE"));
                    assertThat(json.get("questionCode").isNull()).isTrue();
                    assertThat(trace.classifierStatus()).isEqualTo(response.outcome());
                    assertThat(trace.decisionSource()).isEqualTo(response.level() == null ? "RULE" : "PROVIDER");
                    assertThat(trace.warningLevel()).isEqualTo(level);
                    assertThat(json.has("classifierScore")).isFalse();
                }
            }
            assertThat(requests).hasSize(14);
            assertThat(requests).allSatisfy(body -> {
                assertThat(body).contains("scenario_facts");
                assertThat(body).doesNotContain("sourceAccountId", "destinationAccountId", "synthetic-key");
            });
        } finally { server.stop(0); executor.shutdownNow(); }
    }

    private static Reply success(String score, String level) {
        return new Reply(200, "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":" + score + "}}}",
                false, level, "SUCCESS");
    }
}

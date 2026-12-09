package com.simulatedbank.banking.fraud.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.ClassifierStatus;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.Reason;
import com.sun.net.httpserver.HttpServer;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

class SystemOneAdvisoryClientTest {
    @Test
    void serializationDoesNotRenewTheHttpDeadline() throws Exception {
        var requests = new java.util.concurrent.atomic.AtomicInteger();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            requests.incrementAndGet();
            exchange.sendResponseHeaders(500, -1);
            exchange.close();
        });
        server.start();
        try {
            var slowMapper = new ObjectMapper() {
                @Override
                public String writeValueAsString(Object value) throws com.fasterxml.jackson.core.JsonProcessingException {
                    java.util.concurrent.locks.LockSupport.parkNanos(Duration.ofMillis(160).toNanos());
                    return super.writeValueAsString(value);
                }
            };
            var client = new SystemOneAdvisoryClient(slowMapper,
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort()), "synthetic-key",
                    "test-model", Duration.ofSeconds(1));
            var outcome = client.scoreWithOutcome(FEATURES, null, Duration.ofMillis(80));
            assertThat(outcome.status()).isEqualTo(ClassifierStatus.TIMEOUT);
            assertThat(requests.get()).isZero();
        } finally {
            server.stop(0);
        }
    }

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final PreTransferAdvisoryService.Features FEATURES =
            new PreTransferAdvisoryService.Features(new BigDecimal("350000"), new BigDecimal("100000"), 6, 0);

    private static SystemOneAdvisoryClient client(HttpServer server, String key, Duration timeout) {
        return new SystemOneAdvisoryClient(MAPPER,
                URI.create("http://127.0.0.1:" + server.getAddress().getPort()), key, "test-model", timeout);
    }

    private static HttpServer server(int status, String body) throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            byte[] payload = body.getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, payload.length);
            try {
                exchange.getResponseBody().write(payload);
            } finally {
                exchange.close();
            }
        });
        server.start();
        return server;
    }

    @Test
    void sendsBothAuthHeadersAndOnlyMinimizedFeatures() throws Exception {
        var body = new AtomicReference<String>();
        var authorization = new AtomicReference<String>();
        var apiKeyHeader = new AtomicReference<String>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            apiKeyHeader.set(exchange.getRequestHeaders().getFirst("x-api-key"));
            byte[] payload = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.82}}}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, payload.length);
            exchange.getResponseBody().write(payload);
            exchange.close();
        });
        server.start();
        try {
            var enriched = new PreTransferAdvisoryService.Features(new BigDecimal("350000"), new BigDecimal("100000"),
                    5, 0, new PreTransferAdvisoryService.Context(false, 2L, 1, new BigDecimal("20000"),
                    3, 2, new BigDecimal("150000"), 1, new BigDecimal("20000"), 1, 1), "INVOICE");
            var rule = new PreTransferRuleScorer(new BigDecimal("3"), 5).evaluate(enriched);
            assertThat(client(server, "unit-test-key", Duration.ofSeconds(3)).score(enriched, rule, Duration.ofSeconds(3)))
                    .hasValue(0.82);
            assertThat(authorization.get()).isEqualTo("Bearer unit-test-key");
            assertThat(apiKeyHeader.get()).isEqualTo("unit-test-key");
            assertThat(body.get())
                    .contains("MINIMIZED_TRANSFER_FEATURES", "recipient_is_new", "history_median_amount")
                    .doesNotContain("unit-test-key", "accountNumber", "account_name", "0011000013");
            var tree = MAPPER.readTree(body.get()).path("questions").path("suspicious_transfer");
            assertThat(tree.path("type").asText()).isEqualTo("noul");
            assertThat(tree.path("instructions").asText()).isNotBlank();
            var state = MAPPER.readTree(body.get()).path("state");
            assertThat(state.path("feature_version").asText()).isEqualTo("internal-advisory-v4");
            assertThat(state.path("prompt_version").asText()).isEqualTo("internal-advisory-v5");
            assertThat(state.path("destination_is_same_customer").booleanValue()).isFalse();
            assertThat(state.path("recipient_distinct_senders_24h").intValue()).isEqualTo(2);
            assertThat(state.path("purpose_category").asText()).isEqualTo("INVOICE");
            assertThat(state.path("rule_status").asText()).isEqualTo("WARNING");
            assertThat(state.path("rule_reasons").isArray()).isTrue();
            var scenarioClient = client(server, "unit-test-key", Duration.ofSeconds(3));
            var scenario = new AdvisoryClassifier.ScenarioContext("scenarios-qa-v1", "C5", 1,
                    new BigDecimal("100000"), 120L, new BigDecimal("100000"), 3, 3,
                    new BigDecimal("100000"), 86400L, 0, BigDecimal.ZERO,
                    false, true, 1, true, false);
            var noRuleReason = new PreTransferRuleScorer.Result(PreTransferRuleScorer.Status.WARNING, java.util.List.of());
            assertThat(scenarioClient.scoreWithOutcome(enriched, noRuleReason, scenario, Duration.ofSeconds(3)).score())
                    .hasValue(0.82);
            var scenarioState = MAPPER.readTree(body.get()).path("state");
            assertThat(scenarioState.path("selected_case").asText()).isEqualTo("C5");
            assertThat(scenarioState.path("rule_policy_version").asText()).isEqualTo("scenarios-qa-v1");
            assertThat(scenarioState.path("scenario_facts_version").asText()).isEqualTo("scenario-facts-v2");
            assertThat(scenarioState.path("rule_reasons").isEmpty()).isTrue();
            assertThat(scenarioState.path("scenario_facts").path("pair_complete").booleanValue()).isFalse();
            assertThat(scenarioState.path("scenario_facts").path("incoming_complete").booleanValue()).isTrue();
            assertThat(scenarioState.path("scenario_facts").path("incoming_matching_count").intValue()).isEqualTo(1);
            assertThat(body.get()).doesNotContain("customerId", "accountNumber", "description", "otp");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void nonSuccessStatusIsUnavailable() throws Exception {
        var server = server(500, "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.9}}}");
        try {
            assertThat(client(server, "unit-test-key", Duration.ofSeconds(3)).score(FEATURES, Duration.ofSeconds(3))).isEmpty();
        } finally {
            server.stop(0);
        }
    }

    @Test
    void malformedResponseIsUnavailable() throws Exception {
        var server = server(200, "{}");
        try {
            assertThat(client(server, "unit-test-key", Duration.ofSeconds(3)).score(FEATURES, Duration.ofSeconds(3))).isEmpty();
        } finally {
            server.stop(0);
        }
    }

    @Test
    void outOfRangeScoreIsUnavailable() throws Exception {
        var server = server(200, "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":1.42}}}");
        try {
            assertThat(client(server, "unit-test-key", Duration.ofSeconds(3)).score(FEATURES, Duration.ofSeconds(3))).isEmpty();
        } finally {
            server.stop(0);
        }
    }

    @Test
    void oversizedResponseIsUnavailable() throws Exception {
        var server = server(200, "x".repeat(9000));
        try {
            assertThat(client(server, "unit-test-key", Duration.ofSeconds(3)).score(FEATURES, Duration.ofSeconds(3))).isEmpty();
        } finally {
            server.stop(0);
        }
    }

    @Test
    void slowResponseIsBoundedByTimeout() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            exchange.sendResponseHeaders(200, 78);
            exchange.getResponseBody().write("{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\""
                    .getBytes(StandardCharsets.UTF_8));
            exchange.getResponseBody().flush();
            try {
                Thread.sleep(2500);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            }
            exchange.getResponseBody().write(",\"noul\":0.9}}}".getBytes(StandardCharsets.UTF_8));
            exchange.close();
        });
        server.start();
        try {
            long startedAt = System.nanoTime();
            assertThat(client(server, "unit-test-key", Duration.ofSeconds(1)).score(FEATURES, Duration.ofSeconds(3))).isEmpty();
            assertThat(Duration.ofNanos(System.nanoTime() - startedAt)).isLessThan(Duration.ofMillis(2200));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void absentMedianMeansNoBaselineAndNoRequest() {
        var features = new PreTransferAdvisoryService.Features(new BigDecimal("350000"), null, 0, 0);
        assertThat(new SystemOneAdvisoryClient(MAPPER, URI.create("http://127.0.0.1:1"),
                "unit-test-key", "test-model", Duration.ofSeconds(1)).score(features, Duration.ofSeconds(1))).isEmpty();
    }

    @Test
    void rejectsInsecureEndpointAndBlankCredentials() {
        assertThatThrownBy(() -> new SystemOneAdvisoryClient(MAPPER, URI.create("http://example.com"),
                "unit-test-key", "test-model", Duration.ofSeconds(1)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SystemOneAdvisoryClient(MAPPER, URI.create("https://example.com"),
                " ", "test-model", Duration.ofSeconds(1)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SystemOneAdvisoryClient(MAPPER, URI.create("https://example.com"),
                "unit-test-key", "test-model", Duration.ofSeconds(30)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void fallsBackToTheNextModelWhenThePrimaryFails() throws Exception {
        var requested = new java.util.concurrent.CopyOnWriteArrayList<String>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            var body = MAPPER.readTree(exchange.getRequestBody().readAllBytes());
            String model = body.path("model").asText();
            requested.add(model);
            boolean primary = "primary-model".equals(model);
            byte[] payload = (primary
                    ? "{\"answers\":{}}"
                    : "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.91}}}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, payload.length);
            exchange.getResponseBody().write(payload);
            exchange.close();
        });
        server.start();
        try {
            var client = new SystemOneAdvisoryClient(MAPPER,
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort()),
                    "unit-test-key", java.util.List.of("primary-model", "fallback-model"), Duration.ofSeconds(3));
            assertThat(client.score(FEATURES, Duration.ofSeconds(3))).hasValue(0.91);
            assertThat(requested).containsExactly("primary-model", "fallback-model");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void sendsScenarioContextWithoutPiiAndUsesV3Version() throws Exception {
        var body = new AtomicReference<String>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] payload = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.65}}}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, payload.length);
            exchange.getResponseBody().write(payload);
            exchange.close();
        });
        server.start();
        try {
            var scenario = new AdvisoryClassifier.ScenarioContext(
                    "scenarios-qa-v1", "C5", 0, BigDecimal.ZERO, null, null, 0, 0, null, null, 0, BigDecimal.ZERO,
                    false, true, 1, Boolean.TRUE, Boolean.FALSE);
            var rule = new PreTransferRuleScorer.Result(PreTransferRuleScorer.Status.WARNING,
                    java.util.List.of(Reason.UNUSUAL_TRANSFER_BURST));
            var client = new SystemOneAdvisoryClient(MAPPER,
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort()), "unit-test-key",
                    "test-model", Duration.ofSeconds(3));
            var outcome = client.scoreWithOutcome(FEATURES, rule, scenario, Duration.ofSeconds(3));
            assertThat(outcome.status()).isEqualTo(ClassifierStatus.SUCCESS);
            var state = MAPPER.readTree(body.get()).path("state");
            assertThat(state.path("rule_policy_version").asText()).isEqualTo("scenarios-qa-v1");
            assertThat(state.path("selected_case").asText()).isEqualTo("C5");
            assertThat(state.path("scenario_facts_version").asText()).isEqualTo("scenario-facts-v2");
            assertThat(state.path("scenario_facts").path("incoming_matching_count").intValue()).isEqualTo(1);
            assertThat(state.path("scenario_facts").path("incoming_distinct_counterparty").booleanValue()).isTrue();
            assertThat(state.path("rule_reasons").get(0).asText()).isEqualTo("UNUSUAL_TRANSFER_BURST");
            assertThat(state.path("prompt_version").asText()).isEqualTo("internal-advisory-v5");
            assertThat(state.path("feature_version").asText()).isEqualTo("internal-advisory-v4");
            assertThat(state.path("recipient_activity").path("version").asText()).isEqualTo("recipient-activity-v1");
            assertThat(state.path("recipient_activity").path("baseline_status").asText()).isEqualTo("UNAVAILABLE");
            assertThat(state.path("recipient_activity").path("current_window_complete").booleanValue()).isFalse();
            assertThat(state.path("recipient_activity").path("external_incoming_count_24h").isNull()).isTrue();
            assertThat(body.get()).doesNotContain("accountNumber", "customerId", "accountId", "unit-test-key", "description");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void stopsAtTheFirstModelThatAnswers() throws Exception {
        var requested = new java.util.concurrent.CopyOnWriteArrayList<String>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            requested.add(MAPPER.readTree(exchange.getRequestBody().readAllBytes()).path("model").asText());
            byte[] payload = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.75}}}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, payload.length);
            exchange.getResponseBody().write(payload);
            exchange.close();
        });
        server.start();
        try {
            var client = new SystemOneAdvisoryClient(MAPPER,
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort()),
                    "unit-test-key", java.util.List.of("primary-model", "fallback-model"), Duration.ofSeconds(3));
            assertThat(client.score(FEATURES, Duration.ofSeconds(3))).hasValue(0.75);
            assertThat(requested).containsExactly("primary-model");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void toStringRedactsApiKey() {
        assertThat(new SystemOneAdvisoryClient(MAPPER, URI.create("https://example.com"),
                "super-secret", "test-model", Duration.ofSeconds(1)).toString())
                .doesNotContain("super-secret");
    }

    @Test
    void sharedBudgetIsNotRenewedAcrossFallbackModels() throws Exception {
        var requested = new java.util.concurrent.CopyOnWriteArrayList<String>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            var model = MAPPER.readTree(exchange.getRequestBody().readAllBytes()).path("model").asText();
            requested.add(model);
            // Primary model consumes ~300ms; total budget is 350ms, leaving < 200ms FALLBACK_RESERVE.
            java.util.concurrent.locks.LockSupport.parkNanos(Duration.ofMillis(300).toNanos());
            byte[] payload = "{\"answers\":{}}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, payload.length);
            exchange.getResponseBody().write(payload);
            exchange.close();
        });
        server.start();
        try {
            var client = new SystemOneAdvisoryClient(
                    MAPPER,
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort()),
                    "unit-test-key",
                    java.util.List.of("primary-model", "fallback-model"),
                    Duration.ofSeconds(4));
            long started = System.nanoTime();
            var outcome = client.scoreWithOutcome(FEATURES, null, Duration.ofMillis(350));
            long elapsedMs = Duration.ofNanos(System.nanoTime() - started).toMillis();
            assertThat(outcome.status()).isEqualTo(ClassifierStatus.TIMEOUT);
            assertThat(requested).startsWith("primary-model");
            assertThat(elapsedMs).isLessThan(900L);
        } finally {
            server.stop(0);
        }
    }

    @Test
    void sendsRecipientActivityAggregateWithNullsPreservedAndNoIdentifiers() throws Exception {
        var body = new AtomicReference<String>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] payload = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.42}}}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, payload.length);
            exchange.getResponseBody().write(payload);
            exchange.close();
        });
        server.start();
        try {
            var recipientActivity = new com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientActivity(
                    "recipient-activity-v1",
                    true,
                    com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientBaselineStatus.AVAILABLE,
                    14,
                    4, new BigDecimal("1200000.00"), 3,
                    1, new BigDecimal("300000.00"), 1,
                    2, 1,
                    5, 0,
                    BigDecimal.ZERO, BigDecimal.ZERO,
                    BigDecimal.ZERO, BigDecimal.ZERO,
                    null, null,
                    null, null);
            var context = new PreTransferAdvisoryService.Context(
                    false, 20L, 0, BigDecimal.ZERO, 6, 3, new BigDecimal("1200000.00"),
                    0, BigDecimal.ZERO, 0, 0, recipientActivity);
            var features = new PreTransferAdvisoryService.Features(
                    new BigDecimal("350000"), new BigDecimal("100000"), 6, 0, context, "UNKNOWN");
            var client = new SystemOneAdvisoryClient(MAPPER,
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort()), "unit-test-key",
                    "test-model", Duration.ofSeconds(4));

            var outcome = client.scoreWithOutcome(features, null, Duration.ofSeconds(4));

            assertThat(outcome.status()).isEqualTo(ClassifierStatus.SUCCESS);
            assertThat(outcome.promptVersion()).isEqualTo("internal-advisory-v5");
            var root = MAPPER.readTree(body.get());
            var ra = root.path("state").path("recipient_activity");
            assertThat(ra.path("version").asText()).isEqualTo("recipient-activity-v1");
            assertThat(ra.path("current_window_complete").booleanValue()).isTrue();
            assertThat(ra.path("baseline_status").asText()).isEqualTo("AVAILABLE");
            assertThat(ra.path("baseline_available_windows").intValue()).isEqualTo(14);
            assertThat(ra.path("external_incoming_count_24h").intValue()).isEqualTo(4);
            assertThat(ra.path("external_distinct_senders_24h").intValue()).isEqualTo(3);
            assertThat(ra.path("same_owner_incoming_count_24h").intValue()).isEqualTo(2);
            assertThat(ra.path("baseline_incoming_count_median").decimalValue()).isEqualByComparingTo("0");
            assertThat(ra.path("incoming_count_ratio").isNull()).isTrue();
            assertThat(ra.path("incoming_amount_ratio").isNull()).isTrue();
            assertThat(ra.path("outgoing_count_ratio").isNull()).isTrue();
            assertThat(ra.path("outgoing_amount_ratio").isNull()).isTrue();
            assertThat(body.get()).doesNotContain("accountNumber", "customerId", "accountId", "unit-test-key", "description");
        } finally {
            server.stop(0);
        }
    }
}

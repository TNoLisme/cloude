package com.simulatedbank.banking.fraud.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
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
    @EnabledIfEnvironmentVariable(named = "RUN_ADVISORY_HOSTED_QA", matches = "1")
    void hostedSystemOneAcceptsEnrichedSyntheticContext() {
        var client = new SystemOneAdvisoryClient(MAPPER,
                URI.create(System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL")),
                System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY"),
                System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL"), Duration.ofSeconds(5));
        for (String purpose : java.util.List.of("UNKNOWN", "INVOICE")) {
            var context = new PreTransferAdvisoryService.Context(false, 2L, 0, BigDecimal.ZERO,
                    4, 3, new BigDecimal("200000"), 1, new BigDecimal("20000"), 1, 1);
            var features = new PreTransferAdvisoryService.Features(new BigDecimal("280000"),
                    new BigDecimal("100000"), 5, 0, context, purpose);
            var rule = new PreTransferRuleScorer(new BigDecimal("3"), 5).evaluate(features);
            long started = System.nanoTime();
            var score = client.score(features, rule, Duration.ofSeconds(5));
            assertThat(score).as("Hosted score for synthetic %s case", purpose).isPresent();
            System.out.printf("[SystemOne synthetic] purpose=%s score=%.4f elapsed_ms=%d%n", purpose,
                    score.getAsDouble(), Duration.ofNanos(System.nanoTime() - started).toMillis());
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
            assertThat(state.path("destination_is_same_customer").booleanValue()).isFalse();
            assertThat(state.path("recipient_distinct_senders_24h").intValue()).isEqualTo(2);
            assertThat(state.path("purpose_category").asText()).isEqualTo("INVOICE");
            assertThat(state.path("rule_status").asText()).isEqualTo("WARNING");
            assertThat(state.path("rule_reasons").isArray()).isTrue();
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
}

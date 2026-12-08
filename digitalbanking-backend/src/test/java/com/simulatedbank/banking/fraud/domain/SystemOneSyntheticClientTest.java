package com.simulatedbank.banking.fraud.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

class SystemOneSyntheticClientTest {
    @Test
    @EnabledIfEnvironmentVariable(named = "RUN_SYSTEM_ONE_QA", matches = "1")
    void hostedSystemOneScoresFixedSyntheticScenarios() {
        String apiKey = System.getenv("SYSTEM_ONE_API_KEY");
        String model = System.getenv("SYSTEM_ONE_MODEL");
        assertThat(apiKey != null && !apiKey.isBlank()).as("SYSTEM_ONE_API_KEY is configured").isTrue();
        assertThat(model != null && !model.isBlank()).as("SYSTEM_ONE_MODEL is configured").isTrue();
        var client = new SystemOneSyntheticClient(new ObjectMapper(), URI.create("https://system-one.dev/v1/systemone"),
                apiKey, model, Duration.ofSeconds(5));
        for (var scenario : SystemOneSyntheticContract.Scenario.values()) {
            assertThat(client.score(scenario)).as("Hosted SystemOne score for %s", scenario).isPresent();
        }
    }

    @Test
    void exposesOnlyFixedScenarioScoring() {
        assertThat(java.util.Arrays.stream(SystemOneSyntheticClient.class.getDeclaredMethods())
                .filter(method -> method.getName().equals("score"))
                .map(method -> method.getParameterTypes()[0]))
                .containsExactly(SystemOneSyntheticContract.Scenario.class);
    }

    @Test
    void boundsSlowResponseBodyReading() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            byte[] result = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.82}}}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, result.length);
            exchange.getResponseBody().write(result, 0, 8);
            exchange.getResponseBody().flush();
            try {
                Thread.sleep(2500);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            }
            exchange.getResponseBody().write(result, 8, result.length - 8);
            exchange.close();
        });
        server.start();
        try {
            var client = new SystemOneSyntheticClient(new ObjectMapper(),
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/systemone"),
                    "unit-test-key", "test-model", Duration.ofSeconds(1));
            long startedAt = System.nanoTime();
            assertThat(client.score(SystemOneSyntheticContract.Scenario.FAMILIAR_RECIPIENT_USUAL_AMOUNT))
                    .isEmpty();
            assertThat(Duration.ofNanos(System.nanoTime() - startedAt)).isLessThan(Duration.ofMillis(2000));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void rejectsOversizedResponse() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            byte[] result = new byte[9000];
            exchange.sendResponseHeaders(200, result.length);
            try {
                exchange.getResponseBody().write(result);
            } finally {
                exchange.close();
            }
        });
        server.start();
        try {
            var client = new SystemOneSyntheticClient(new ObjectMapper(),
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/systemone"),
                    "unit-test-key", "test-model", Duration.ofSeconds(3));
            assertThat(client.score(SystemOneSyntheticContract.Scenario.NEW_RECIPIENT_HIGH_AMOUNT)).isEmpty();
        } finally {
            server.stop(0);
        }
    }

    @Test
    void sendsFixedFixtureAndParsesNativeScore() throws Exception {
        var requestBody = new AtomicReference<String>();
        var usesBearerOnly = new AtomicReference<Boolean>();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            var headers = exchange.getRequestHeaders();
            usesBearerOnly.set("Bearer unit-test-key".equals(headers.getFirst("Authorization"))
                    && !headers.containsKey("x-api-key"));
            byte[] result = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.82}}}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, result.length);
            exchange.getResponseBody().write(result);
            exchange.close();
        });
        server.start();
        try {
            var client = new SystemOneSyntheticClient(new ObjectMapper(),
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/systemone"),
                    "unit-test-key", "test-model", Duration.ofSeconds(3));
            assertThat(client.score(SystemOneSyntheticContract.Scenario.NEW_RECIPIENT_HIGH_AMOUNT))
                    .hasValue(0.82);
            assertThat(usesBearerOnly.get()).isTrue();
            assertThat(requestBody.get()).contains("SYNTHETIC_FIXED_FIXTURE", "recipient_is_new")
                    .doesNotContain("unit-test-key", "accountNumber", "name");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void invalidResponseReturnsUnavailable() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            byte[] result = "{}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, result.length);
            exchange.getResponseBody().write(result);
            exchange.close();
        });
        server.start();
        try {
            var client = new SystemOneSyntheticClient(new ObjectMapper(),
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/systemone"),
                    "unit-test-key", "test-model", Duration.ofSeconds(3));
            assertThat(client.score(SystemOneSyntheticContract.Scenario.FAMILIAR_RECIPIENT_USUAL_AMOUNT)).isEmpty();
        } finally {
            server.stop(0);
        }
    }
}

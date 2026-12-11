package com.simulatedbank.banking.fraud.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.sun.net.httpserver.HttpServer;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

class SystemOneDiagnosticsTest {
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String VALID = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.82}}}";

    static PreTransferAdvisoryService.Features fixture() {
        // Fourteen zero-activity baseline windows: all medians zero, all ratios unknown.
        var activity = new PreTransferAdvisory.RecipientActivity("recipient-activity-v1", true,
                PreTransferAdvisory.RecipientBaselineStatus.AVAILABLE, 14,
                0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO, 0, 0, 0, 0, 0,
                BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, null, null, null, null);
        var context = new PreTransferAdvisoryService.Context(false, 20L, 0, BigDecimal.ZERO,
                0, 0, BigDecimal.ZERO, 0, BigDecimal.ZERO, 0, 0, activity);
        return new PreTransferAdvisoryService.Features(new BigDecimal("280000"), new BigDecimal("100000"),
                5, 0, context, "UNKNOWN");
    }

    static AdvisoryClassifier.ScenarioContext scenario() {
        return new AdvisoryClassifier.ScenarioContext("scenarios-qa-v1", null, 0, BigDecimal.ZERO,
                null, null, 0, 0, null, null, 0, BigDecimal.ZERO, true, true, 0, false, false);
    }

    private static AdvisoryClassifier.ClassifierOutcome call(SystemOneAdvisoryClient client, Duration budget) {
        return client.scoreWithOutcome(fixture(),
                new PreTransferRuleScorer.Result(PreTransferRuleScorer.Status.NO_WARNING, List.of()), scenario(), budget);
    }

    @Test
    void statusesAndInvalidContractsAreDistinguishable() throws Exception {
        for (int status : List.of(200, 401, 403, 429, 500, 503)) {
            check(status, VALID, status == 200 ? PreTransferAdvisory.ClassifierStatus.SUCCESS
                    : PreTransferAdvisory.ClassifierStatus.HTTP_ERROR, status == 200 ? "complete" : "http_status");
        }
        for (String body : List.of("<html>synthetic</html>", "plain text", "", "NaN", "Infinity")) {
            check(200, body, PreTransferAdvisory.ClassifierStatus.INVALID_RESPONSE, "parsing_json");
        }
        for (String body : List.of("{}", "{\"answers\":{}}", "{\"answers\":{\"suspicious_transfer\":null}}",
                "{\"answers\":{\"suspicious_transfer\":\"secret-body-marker\"}}")) {
            check(200, body, PreTransferAdvisory.ClassifierStatus.INVALID_RESPONSE, "locating_answer");
        }
        check(200, "{\"answers\":{\"suspicious_transfer\":{\"type\":\"other\",\"noul\":0.82}}}",
                PreTransferAdvisory.ClassifierStatus.INVALID_RESPONSE, "validating_score");
        for (String value : List.of("null", "\"0.82\"", "-0.1", "1.1", "1e400")) {
            check(200, "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":" + value + "}}}",
                    PreTransferAdvisory.ClassifierStatus.INVALID_RESPONSE, "validating_score");
        }
        check(200, "x".repeat(9000), PreTransferAdvisory.ClassifierStatus.INVALID_RESPONSE, "reading_body");
    }

    private static void check(int status, String body, PreTransferAdvisory.ClassifierStatus expected, String stage) throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/systemone", exchange -> {
            exchange.getRequestBody().readAllBytes();
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        try {
            var client = new SystemOneAdvisoryClient(MAPPER,
                    URI.create("http://127.0.0.1:" + server.getAddress().getPort()), "secret-key-marker", "test-model", Duration.ofSeconds(2));
            var diagnostics = new CopyOnWriteArrayList<SystemOneAdvisoryClient.AttemptDiagnostic>();
            client.observeAttempts(diagnostics::add);
            var outcome = call(client, Duration.ofSeconds(2));
            assertThat(outcome.status()).isEqualTo(expected);
            assertThat(outcome.httpStatus()).isEqualTo(status);
            assertThat(diagnostics).hasSize(1);
            assertThat(diagnostics.getFirst().stage()).isEqualTo(stage);
            assertThat(diagnostics.toString()).doesNotContain("secret-key-marker", "secret-body-marker", body.length() > 100 ? body : "unused-marker");
            if (expected == PreTransferAdvisory.ClassifierStatus.SUCCESS) assertThat(outcome.score()).hasValue(0.82);
            else assertThat(outcome.score()).isEmpty();
        } finally { server.stop(0); }
    }

    @Test
    void delaysBeforeHeadersAndDuringBodyHaveDifferentStages() throws Exception {
        for (boolean headersFirst : List.of(false, true)) {
            var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            var executor = java.util.concurrent.Executors.newCachedThreadPool();
            server.setExecutor(executor);
            server.createContext("/systemone", exchange -> {
                try {
                    exchange.getRequestBody().readAllBytes();
                    if (headersFirst) {
                        exchange.sendResponseHeaders(200, VALID.length());
                        exchange.getResponseBody().write('{');
                        exchange.getResponseBody().flush();
                    }
                    Thread.sleep(700);
                    if (!headersFirst) exchange.sendResponseHeaders(200, VALID.length());
                    exchange.getResponseBody().write((headersFirst ? VALID.substring(1) : VALID).getBytes(StandardCharsets.UTF_8));
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                finally { exchange.close(); }
            });
            server.start();
            try {
                var client = new SystemOneAdvisoryClient(MAPPER, URI.create("http://127.0.0.1:" + server.getAddress().getPort()),
                        "synthetic-key", "test-model", Duration.ofSeconds(1));
                var diagnostics = new CopyOnWriteArrayList<SystemOneAdvisoryClient.AttemptDiagnostic>();
                client.observeAttempts(diagnostics::add);
                var outcome = call(client, Duration.ofMillis(300));
                assertThat(outcome.status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.TIMEOUT);
                assertThat(outcome.score()).isEmpty();
                assertThat(diagnostics.getFirst().stage()).isEqualTo(headersFirst ? "reading_body" : "waiting_headers");
                assertThat(diagnostics.getFirst().httpStatus()).isEqualTo(headersFirst ? 200 : null);
            } finally { server.stop(0); executor.shutdownNow(); }
        }
    }

    @Test
    void fallbackDiagnosticsPreserveAttemptsAndStopForAuthOrRateLimit() throws Exception {
        for (int primaryStatus : List.of(401, 403, 429, 200)) {
            var requested = new java.util.concurrent.atomic.AtomicInteger();
            var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/systemone", exchange -> {
                exchange.getRequestBody().readAllBytes();
                int number = requested.incrementAndGet();
                byte[] body = (number == 1 ? "{\"answers\":{}}" : VALID).getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(number == 1 ? primaryStatus : 200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            try {
                var client = new SystemOneAdvisoryClient(MAPPER,
                        URI.create("http://127.0.0.1:" + server.getAddress().getPort()), "synthetic-key",
                        List.of("primary", "fallback"), Duration.ofSeconds(2));
                var attempts = new CopyOnWriteArrayList<SystemOneAdvisoryClient.AttemptDiagnostic>();
                client.observeAttempts(attempts::add);
                var outcome = call(client, Duration.ofSeconds(2));
                assertThat(attempts).hasSize(primaryStatus == 200 ? 2 : 1);
                assertThat(requested.get()).isEqualTo(attempts.size());
                assertThat(attempts.getFirst().model()).isEqualTo("primary");
                if (primaryStatus == 200) {
                    assertThat(attempts.getFirst().outcome()).isEqualTo(PreTransferAdvisory.ClassifierStatus.INVALID_RESPONSE);
                    assertThat(attempts.getLast().model()).isEqualTo("fallback");
                    assertThat(outcome.score()).hasValue(0.82);
                } else {
                    assertThat(outcome.status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.HTTP_ERROR);
                    assertThat(outcome.httpStatus()).isEqualTo(primaryStatus);
                    assertThat(outcome.score()).isEmpty();
                }
            } finally { server.stop(0); }
        }
    }

    @Test
    void skippedAndDisabledAreNotProviderFailures() {
        var client = new SystemOneAdvisoryClient(MAPPER, URI.create("http://127.0.0.1:1"), "synthetic-key", "test-model", Duration.ofSeconds(4));
        var attempts = new CopyOnWriteArrayList<SystemOneAdvisoryClient.AttemptDiagnostic>();
        client.observeAttempts(attempts::add);
        assertThat(call(client, Duration.ZERO).status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.SKIPPED);
        var absentBaseline = new PreTransferAdvisoryService.Features(new BigDecimal("100000"), null, 0, 0);
        assertThat(client.scoreWithOutcome(absentBaseline, null, Duration.ofSeconds(4)).status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.SKIPPED);
        assertThat(attempts).isEmpty();
        assertThat(AdvisoryClassifier.disabled().scoreWithOutcome(fixture(), null, scenario(), Duration.ofSeconds(4)).status())
                .isEqualTo(PreTransferAdvisory.ClassifierStatus.DISABLED);
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "RUN_ADVISORY_HOSTED_QA", matches = "1")
    void hostedConfiguredFallbackChainUsesSharedBudget() {
        int seconds = Integer.parseInt(System.getenv().getOrDefault("APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS", "4"));
        var base = URI.create(System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL"));
        assertThat(base.getScheme()).isEqualTo("https");
        assertThat(base.getHost()).isEqualTo("sys1-proxy.uaiymygf.workers.dev");
        var models = new java.util.ArrayList<String>();
        models.add(System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL"));
        for (String model : System.getenv().getOrDefault("APP_TRANSFER_ADVISORY_SYSTEM_ONE_FALLBACK_MODELS", "").split(",")) {
            if (!model.isBlank()) models.add(model.trim());
        }
        assertThat(models).hasSizeLessThanOrEqualTo(3);
        var client = new SystemOneAdvisoryClient(MAPPER, base,
                System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY"), models, Duration.ofSeconds(seconds));
        var attempts = new CopyOnWriteArrayList<SystemOneAdvisoryClient.AttemptDiagnostic>();
        client.observeAttempts(attempts::add);
        long budgetMillis = Long.parseLong(System.getenv().getOrDefault("APP_TRANSFER_ADVISORY_BUDGET_MILLIS", "4500"));
        var outcome = call(client, Duration.ofMillis(budgetMillis));
        for (int i = 0; i < attempts.size(); i++) System.out.println("[SystemOne chain attempt " + (i + 1) + "] " + attempts.get(i));
        System.out.println("[SystemOne chain outcome] status=" + outcome.status() + " score="
                + (outcome.score().isPresent() ? outcome.score().getAsDouble() : "absent")
                + " model=" + outcome.model() + " timeout_s=" + seconds + " assessment_budget_ms=" + budgetMillis);
        assertThat(attempts).isNotEmpty().hasSizeLessThanOrEqualTo(models.size());
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "RUN_ADVISORY_HOSTED_QA", matches = "1")
    void hostedPrimaryDetailedOutcome() {
        // One assessment, exactly one configured model. No hidden retries or fallback.
        int seconds = Integer.parseInt(System.getenv().getOrDefault("ADVISORY_DIAGNOSTIC_SECONDS",
                System.getenv().getOrDefault("APP_TRANSFER_ADVISORY_SYSTEM_ONE_TIMEOUT_SECONDS", "4")));
        var base = URI.create(System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_BASE_URL"));
        assertThat(base.getScheme()).isEqualTo("https");
        assertThat(base.getHost()).isEqualTo("sys1-proxy.uaiymygf.workers.dev");
        var client = new SystemOneAdvisoryClient(MAPPER, base, System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_API_KEY"),
                System.getenv("APP_TRANSFER_ADVISORY_SYSTEM_ONE_MODEL"), Duration.ofSeconds(seconds));
        var attempts = new CopyOnWriteArrayList<SystemOneAdvisoryClient.AttemptDiagnostic>();
        client.observeAttempts(attempts::add);
        var outcome = call(client, Duration.ofSeconds(seconds));
        for (var attempt : attempts) System.out.println("[SystemOne diagnostic] " + attempt);
        System.out.println("[SystemOne outcome] status=" + outcome.status() + " score="
                + (outcome.score().isPresent() ? outcome.score().getAsDouble() : "absent")
                + " feature=" + SystemOneAdvisoryClient.FEATURE_VERSION + " prompt=" + SystemOneAdvisoryClient.PROMPT_VERSION
                + " recipient_activity=recipient-activity-v1");
        assertThat(attempts).hasSize(1);
        assertThat(outcome.status()).as("Hosted contract; inspect sanitized attempt diagnostics").isEqualTo(PreTransferAdvisory.ClassifierStatus.SUCCESS);
    }
}

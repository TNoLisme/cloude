package com.simulatedbank.banking.fraud.domain;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.ClassifierStatus;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.fraud.adapter.out.JdbcAdvisoryAssessmentRepository;
import com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort;
import com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery;
import com.sun.net.httpserver.HttpServer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalDouble;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;

class AdvisoryAssessmentTraceUnitTest {

    private static PreTransferRuleScorer defaultRules() {
        return new PreTransferRuleScorer(() -> new AdvisoryThresholdQuery.RulePolicy(
                1, new BigDecimal("3.000"), 5, 6, 2));
    }

    private static PreTransferAdvisoryService.Features warningFeatures() {
        var context = new PreTransferAdvisoryService.Context(
                false, 3L, 0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO, 0, BigDecimal.ZERO, 0, 1);
        return new PreTransferAdvisoryService.Features(
                new BigDecimal("8000000.00"), new BigDecimal("100000.00"), 10, 0, context, "UNKNOWN");
    }

    private static PreTransferAdvisoryService.Features benignFeatures() {
        var context = new PreTransferAdvisoryService.Context(
                false, 365L, 0, BigDecimal.ZERO, 0, 0, BigDecimal.ZERO, 0, BigDecimal.ZERO, 0, 1);
        return new PreTransferAdvisoryService.Features(
                new BigDecimal("100000.00"), new BigDecimal("100000.00"), 10, 2, context, "RENT");
    }

    @Test
    void capturesRuleOnlySkippedAndDisabledAndClassifierFailureStates() {
        var configSupplier = (java.util.function.Supplier<Optional<AdvisoryThresholdQuery.ClassifierConfig>>)
                () -> Optional.of(new AdvisoryThresholdQuery.ClassifierConfig(2, 0.400));

        // Pass 1: includeClassifier = false -> SKIPPED, rule warning preserved
        var service = new PreTransferAdvisoryService(defaultRules(), AdvisoryClassifier.disabled(), configSupplier, true);
        var pass1 = service.assessDetailed(warningFeatures(), Duration.ofSeconds(2), false);
        assertThat(pass1.result().status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
        assertThat(pass1.trace().classifierStatus()).isEqualTo(PreTransferAdvisory.ClassifierStatus.SKIPPED);
        assertThat(pass1.result().systemOneScore()).isEmpty();
        assertThat(pass1.trace().rulePolicy().version()).isEqualTo(1);
        assertThat(pass1.trace().classifierConfigVersion()).isEqualTo(2);
        assertThat(pass1.trace().classifierThreshold()).isEqualTo(0.400);

        // Disabled classifier (no active config in DB)
        var disabledService = new PreTransferAdvisoryService(defaultRules(), AdvisoryClassifier.disabled(),
                Optional::empty, true);
        var disabled = disabledService.assessDetailed(benignFeatures(), Duration.ofSeconds(2), true);
        assertThat(disabled.result().status()).isEqualTo(PreTransferAdvisoryService.Status.NO_WARNING);
        assertThat(disabled.trace().classifierStatus()).isEqualTo(PreTransferAdvisory.ClassifierStatus.DISABLED);

        // Classifier timeout preserves rule warning and returns empty score (never 0)
        AdvisoryClassifier timeoutClassifier = new AdvisoryClassifier() {
            @Override public OptionalDouble score(PreTransferAdvisoryService.Features f, Duration r) { return OptionalDouble.empty(); }
            @Override public ClassifierOutcome scoreWithOutcome(PreTransferAdvisoryService.Features f, PreTransferRuleScorer.Result r, Duration d) {
                return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(), "clef-omni", "internal-advisory-v2", null);
            }
        };
        var timeoutService = new PreTransferAdvisoryService(defaultRules(), timeoutClassifier, configSupplier, true);
        var timeoutRes = timeoutService.assessDetailed(warningFeatures(), Duration.ofSeconds(2), true);
        assertThat(timeoutRes.result().status()).isEqualTo(PreTransferAdvisoryService.Status.WARNING);
        assertThat(timeoutRes.result().systemOneScore()).isEmpty();
        assertThat(timeoutRes.trace().classifierStatus()).isEqualTo(PreTransferAdvisory.ClassifierStatus.TIMEOUT);
    }

    @Test
    void systemOneClientDistinguishesSuccessHttpErrorInvalidAndTimeout() throws Exception {
        var mapper = new ObjectMapper();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/ok/systemone", exchange -> {
                byte[] body = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.8123}}}".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.createContext("/err/systemone", exchange -> {
                byte[] body = "bad gateway".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(502, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.createContext("/invalid/systemone", exchange -> {
                byte[] body = "{\"answers\":{\"suspicious_transfer\":{\"noul\":1.75}}}".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.createContext("/slow/systemone", exchange -> {
                try { Thread.sleep(350); } catch (InterruptedException ignored) {}
                byte[] body = "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.1}}}".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            int port = server.getAddress().getPort();
            var rule = new PreTransferRuleScorer.Result(PreTransferRuleScorer.Status.NO_WARNING, List.of());

            var okClient = new SystemOneAdvisoryClient(mapper, URI.create("http://127.0.0.1:" + port + "/ok"),
                    "key", "clef-omni", Duration.ofSeconds(2));
            var ok = okClient.scoreWithOutcome(benignFeatures(), rule, Duration.ofSeconds(2));
            assertThat(ok.status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.SUCCESS);
            assertThat(ok.score()).hasValue(0.8123);

            var errClient = new SystemOneAdvisoryClient(mapper, URI.create("http://127.0.0.1:" + port + "/err"),
                    "key", "clef-omni", Duration.ofSeconds(2));
            var err = errClient.scoreWithOutcome(benignFeatures(), rule, Duration.ofSeconds(2));
            assertThat(err.status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.HTTP_ERROR);
            assertThat(err.httpStatus()).isEqualTo(502);
            assertThat(err.score()).isEmpty();

            var invalidClient = new SystemOneAdvisoryClient(mapper, URI.create("http://127.0.0.1:" + port + "/invalid"),
                    "key", "clef-omni", Duration.ofSeconds(2));
            var invalid = invalidClient.scoreWithOutcome(benignFeatures(), rule, Duration.ofSeconds(2));
            assertThat(invalid.status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.INVALID_RESPONSE);
            assertThat(invalid.score()).isEmpty();

            var slowClient = new SystemOneAdvisoryClient(mapper, URI.create("http://127.0.0.1:" + port + "/slow"),
                    "key", "clef-omni", Duration.ofMillis(100));
            var slow = slowClient.scoreWithOutcome(benignFeatures(), rule, Duration.ofMillis(100));
            assertThat(slow.status()).isEqualTo(PreTransferAdvisory.ClassifierStatus.TIMEOUT);
            assertThat(slow.score()).isEmpty();
        } finally {
            server.stop(0);
        }
    }

    @Test
    void asyncWriterDropsOnOverloadAndIgnoresSqlFailuresFailOpen() throws Exception {
        var jdbc = mock(NamedParameterJdbcTemplate.class);
        var blocker = new CountDownLatch(1);
        var started = new CountDownLatch(1);
        when(jdbc.update(anyString(), any(SqlParameterSource.class))).thenAnswer(inv -> {
            started.countDown();
            blocker.await(2, TimeUnit.SECONDS);
            throw new RuntimeException("simulated db down");
        });
        var meters = new SimpleMeterRegistry();
        var repo = new JdbcAdvisoryAssessmentRepository(jdbc, new ObjectMapper(), meters, 1, 1);
        try {
            var sample = sampleTrace("draft-1");
            repo.recordAsync(sample);
            assertThat(started.await(1, TimeUnit.SECONDS)).isTrue();
            // Queue capacity is 1, worker is blocked -> 2nd fits in queue, 3rd+ must drop fail-open
            repo.recordAsync(sampleTrace("draft-2"));
            repo.recordAsync(sampleTrace("draft-3"));
            repo.recordAsync(sampleTrace("draft-4"));
            assertThat(repo.droppedCount()).isGreaterThanOrEqualTo(2.0);
            blocker.countDown();
            assertThat(repo.awaitIdle(Duration.ofSeconds(2))).isTrue();
            assertThat(repo.failedCount()).isGreaterThanOrEqualTo(1.0);
        } finally {
            repo.destroy();
        }
    }

    private static AdvisoryAssessmentTracePort.TraceRecord sampleTrace(String draftId) {
        return new AdvisoryAssessmentTracePort.TraceRecord(
                draftId, "RULE_ONLY", 10L, 20L, 30L, 40L, false,
                new BigDecimal("100000.00"), "VND", "UNKNOWN", "internal-advisory-v2",
                Map.of("historyCount", 10), "NO_WARNING", List.of(), 1, Map.of("amountMultiplier", 3),
                "SKIPPED", null, null, 1, 0.4, null, null, 2, null, 5,
                "NO_WARNING", List.of("RULE"), "corr-1", "req-1", Instant.now());
    }
}

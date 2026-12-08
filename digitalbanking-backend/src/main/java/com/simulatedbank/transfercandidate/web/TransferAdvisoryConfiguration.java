package com.simulatedbank.transfercandidate.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.config.AppProperties;
import com.simulatedbank.banking.fraud.domain.AdvisoryClassifier;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import com.simulatedbank.banking.fraud.domain.PreTransferRuleScorer;
import com.simulatedbank.banking.fraud.domain.SystemOneAdvisoryClient;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import java.math.BigDecimal;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.util.OptionalDouble;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Advisory-only registration, off by default.
 *
 * <p>Enabling this adds one read-only endpoint. It changes nothing in {@code POST /transfers}: that
 * path keeps its own ownership, limit, step-up, fraud and ledger handling and never reads the
 * advisory answer. The answer is a monotone OR of the deterministic rule and one external
 * classifier; there is no weighted score and no calibrated probability.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.transfer.advisory.enabled", havingValue = "true")
public class TransferAdvisoryConfiguration {

    /**
     * Thresholds are deliberately conservative advisory defaults, not calibrated policy: a small
     * sender history is treated as baseline, and a warning needs both a new recipient and an amount
     * of at least three times the sender's median completed transfer.
     */
    @Bean
    PreTransferRuleScorer preTransferRuleScorer(
            com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery thresholds, Clock clock) {
        return new PreTransferRuleScorer(() -> thresholds.activeRulePolicy(clock.instant())
                .orElseThrow(() -> new IllegalStateException("Advisory rule policy unavailable")));
    }

    @Bean
    PreTransferAdvisoryService preTransferAdvisoryService(PreTransferRuleScorer rules,
            AppProperties properties, ObjectMapper mapper,
            com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery thresholds, Clock clock) {
        var advisory = properties.transfer().advisory();
        return new PreTransferAdvisoryService(rules, systemOne(advisory.systemOne(), mapper),
                () -> {
                    try {
                        return thresholds.activeClassifierConfig("SYSTEM_ONE_NOUL", clock.instant());
                    } catch (RuntimeException unavailable) {
                        return java.util.Optional.empty();
                    }
                }, true);
    }

    /** Only an active database row enables classifier scoring. */
    static java.util.function.DoubleSupplier threshold(
            com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery thresholds) {
        return () -> {
            try {
                return thresholds.activeThreshold("SYSTEM_ONE_NOUL", java.time.Instant.now())
                        .orElse(Double.NaN);
            } catch (RuntimeException unavailable) {
                return Double.NaN;
            }
        };
    }

    /**
     * Disabled means "rule only": the classifier contributes nothing. A partially configured but
     * enabled classifier fails startup instead of silently degrading to rule-only, so an operator
     * cannot believe SystemOne is guarding transfers when it is not.
     */
    private static AdvisoryClassifier systemOne(
            AppProperties.Transfer.Advisory.SystemOne config, ObjectMapper mapper) {
        if (!config.enabled()) return AdvisoryClassifier.disabled();
        if (config.baseUrl().isBlank() || config.apiKey().isBlank() || config.model().isBlank()) {
            throw new IllegalStateException(
                    "app.transfer.advisory.system-one is enabled but base-url, api-key or model is blank");
        }
        return new SystemOneAdvisoryClient(mapper, URI.create(config.baseUrl().trim()),
                config.apiKey(), models(config), Duration.ofSeconds(config.timeoutSeconds()));
    }

    /** Primary model first, then the configured fallbacks; duplicates and blanks are dropped. */
    private static java.util.List<String> models(AppProperties.Transfer.Advisory.SystemOne config) {
        var models = new java.util.ArrayList<String>();
        models.add(config.model().trim());
        for (String fallback : config.fallbackModels()) {
            if (fallback != null && !fallback.isBlank()) models.add(fallback.trim());
        }
        return models;
    }

    @Bean
    TransferRiskAssessment transferRiskAssessment(AccountQuery accounts, TransactionHistory history,
            Clock clock, PreTransferAdvisoryService advisory, AppProperties properties,
            org.springframework.beans.factory.ObjectProvider<com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort> tracePort) {
        long budgetMillis = properties.transfer().advisory().budgetMillis();
        if (budgetMillis < 50 || budgetMillis > 5000) {
            throw new IllegalStateException("app.transfer.advisory.budget-millis must be between 50 and 5000");
        }
        return new TransferRiskAssessment(accounts, history, clock, advisory,
                Duration.ofMillis(budgetMillis),
                tracePort.getIfAvailable(() -> com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort.NO_OP));
    }

    @Bean
    TransferRiskAssessmentController transferRiskAssessmentController(TransferRiskAssessment assessment,
            AppProperties properties,
            @org.springframework.beans.factory.annotation.Value("${app.transfer.advisory.scenarios.enabled:false}") boolean enabled,
            @org.springframework.beans.factory.annotation.Value("${app.transfer.advisory.scenarios.minimum-amount:1000000}") BigDecimal floor,
            @org.springframework.beans.factory.annotation.Value("${app.transfer.advisory.scenarios.minimum-jump:500000}") BigDecimal jump,
            @org.springframework.beans.factory.annotation.Value("${app.transfer.advisory.scenarios.burst-sum:3000000}") BigDecimal burstSum) {
        var controller = new TransferRiskAssessmentController(assessment,
                properties.security().http().maxRequestBodyBytes());
        controller.setScenarioEnabled(enabled);
        if (enabled) controller.setScenarioConfig(new com.simulatedbank.banking.fraud.domain.AdvisoryScenarioPolicy.Config(
                5, new BigDecimal("3"), floor, new BigDecimal("3"),
                jump, Duration.ofHours(2), 3, burstSum,
                Duration.ofMinutes(30), 3, 3, new BigDecimal("3"), new BigDecimal("2")));
        return controller;
    }
}

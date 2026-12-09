package com.simulatedbank.banking.fraud.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.config.AppProperties;
import com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.simulatedbank.banking.fraud.domain.AdvisoryClassifier;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import com.simulatedbank.banking.fraud.domain.PreTransferRuleScorer;
import com.simulatedbank.banking.fraud.domain.SystemOneAdvisoryClient;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;

/** Fraud-side assembly, imported by the application composition. */
@ConditionalOnProperty(name = "app.transfer.advisory.enabled", havingValue = "true")
public class FraudAdvisoryConfiguration {

    /**
     * Thresholds are deliberately conservative advisory defaults, not calibrated policy: a small
     * sender history is treated as baseline, and a warning needs both a new recipient and an amount
     * of at least three times the sender's median completed transfer.
     */
    @Bean
    PreTransferRuleScorer preTransferRuleScorer(
            AdvisoryThresholdQuery thresholds, Clock clock) {
        return new PreTransferRuleScorer(() -> thresholds.activeRulePolicy(clock.instant())
                .orElseThrow(() -> new IllegalStateException("Advisory rule policy unavailable")));
    }

    @Bean
    PreTransferAdvisory preTransferAdvisory(PreTransferRuleScorer rules,
            AppProperties properties, ObjectMapper mapper,
            AdvisoryThresholdQuery thresholds, Clock clock) {
        var advisory = properties.transfer().advisory();
        return new PreTransferAdvisoryService(rules, systemOne(advisory.systemOne(), mapper),
                () -> {
                    try {
                        return thresholds.activeClassifierConfig("SYSTEM_ONE_NOUL", clock.instant());
                    } catch (RuntimeException unavailable) {
                        return java.util.Optional.empty();
                    }
                },
                () -> {
                    try {
                        return thresholds.activeDualClassifierConfig("SYSTEM_ONE_NOUL", clock.instant());
                    } catch (RuntimeException unavailable) {
                        return java.util.Optional.empty();
                    }
                });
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
}

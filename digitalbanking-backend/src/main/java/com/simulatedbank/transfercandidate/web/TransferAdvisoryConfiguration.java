package com.simulatedbank.transfercandidate.web;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.config.AppProperties;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import java.time.Clock;
import java.time.Duration;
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

    @Bean
    TransferRiskAssessment transferRiskAssessment(AccountQuery accounts, TransactionHistory history,
            Clock clock, PreTransferAdvisory advisory, AppProperties properties,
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
            AppProperties properties) {
        return new TransferRiskAssessmentController(assessment,
                properties.security().http().maxRequestBodyBytes());
    }
}

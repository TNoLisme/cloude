package com.simulatedbank.transfercandidate.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.config.AppProperties;
import com.simulatedbank.banking.fraud.config.FraudAdvisoryConfiguration;
import com.simulatedbank.banking.fraud.domain.PreTransferRuleScorer;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

/** Proves the advisory bean graph exists only when the feature flag is explicitly enabled. */
class TransferAdvisoryConfigurationTest {
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(Properties.class, TransferAdvisoryConfiguration.class, FraudAdvisoryConfiguration.class)
            .withBean(AccountQuery.class, () -> mock(AccountQuery.class))
            .withBean(TransactionHistory.class, () -> mock(TransactionHistory.class))
            .withBean(ObjectMapper.class, ObjectMapper::new)
            .withBean(Clock.class, Clock::systemUTC)
            // No active row: the advisory must still start and fall back to rule-only.
            .withBean(com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery.class,
                    () -> (code, at) -> java.util.OptionalDouble.empty());

    @Test
    void missingOrUnavailableThresholdDisablesClassifierEvenWithLegacyProperty() {
        runner.withPropertyValues("app.transfer.advisory.enabled=true",
                "app.transfer.advisory.system-one-threshold=0.6").run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(TransferAdvisoryConfiguration.threshold((code, at) -> java.util.OptionalDouble.empty())
                    .getAsDouble()).isNaN();
            assertThat(TransferAdvisoryConfiguration.threshold((code, at) -> {
                throw new IllegalStateException("database unavailable");
            }).getAsDouble()).isNaN();
            assertThat(TransferAdvisoryConfiguration.threshold((code, at) -> java.util.OptionalDouble.of(0.4))
                    .getAsDouble()).isEqualTo(0.4);
        });
    }

    @Test
    void registersNothingWhenTheFlagIsAbsent() {
        runner.run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context).doesNotHaveBean(TransferRiskAssessmentController.class);
            assertThat(context).doesNotHaveBean(TransferRiskAssessment.class);
        });
    }

    @Test
    void registersNothingWhenTheFlagIsFalse() {
        runner.withPropertyValues("app.transfer.advisory.enabled=false").run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context).doesNotHaveBean(TransferRiskAssessmentController.class);
        });
    }

    @Test
    void registersTheReadOnlyControllerWhenEnabled() {
        runner.withPropertyValues("app.transfer.advisory.enabled=true").run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context).hasSingleBean(TransferRiskAssessmentController.class);
            assertThat(context).hasSingleBean(TransferRiskAssessment.class);
            assertThat(context).hasSingleBean(PreTransferRuleScorer.class);
        });
    }

    @Test
    void failsStartupWhenSystemOneIsEnabledButNotConfigured() {
        runner.withPropertyValues("app.transfer.advisory.enabled=true",
                "app.transfer.advisory.system-one.enabled=true").run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure())
                    .hasRootCauseMessage(
                            "app.transfer.advisory.system-one is enabled but base-url, api-key or model is blank");
        });
    }

    /**
     * The fallback list must bind from the comma-separated property, not only be constructible in
     * code: a typo in the key would otherwise silently leave a single model in production.
     */
    @Test
    void bindsTheFallbackModelListFromACommaSeparatedProperty() {
        runner.withPropertyValues("app.transfer.advisory.enabled=true",
                "app.transfer.advisory.system-one.enabled=true",
                "app.transfer.advisory.system-one.base-url=http://127.0.0.1:28090/v1",
                "app.transfer.advisory.system-one.api-key=test-key",
                "app.transfer.advisory.system-one.model=cf/@cf/cloudflare/clef-omni",
                "app.transfer.advisory.system-one.fallback-models=cf/@cf/cloudflare/clef-flash,cf/@cf/cloudflare/clef")
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    var systemOne = context.getBean(AppProperties.class).transfer().advisory()
                            .systemOne();
                    assertThat(systemOne.model()).isEqualTo("cf/@cf/cloudflare/clef-omni");
                    assertThat(systemOne.fallbackModels()).containsExactly(
                            "cf/@cf/cloudflare/clef-flash", "cf/@cf/cloudflare/clef");
                    assertThat(context).hasSingleBean(TransferRiskAssessmentController.class);
                    assertThat(systemOne.toString()).doesNotContain("test-key");
                });
    }

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties(AppProperties.class)
    static class Properties {
    }
}

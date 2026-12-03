package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.simulatedbank.banking.bootstrap.TransferCompositionConfiguration;
import com.simulatedbank.banking.ledger.api.LedgerPosting;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import com.simulatedbank.banking.transfer.application.TransferOrchestrator;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.ApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.IllegalTransactionStateException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Actual application bootstrap must wire the restricted Ledger provider with its T2 proxy. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.transfer.enabled=true")
@ActiveProfiles("test")
@Testcontainers
class TransferCompositionPostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withInitScript("limit/init-roles.sql");

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", postgres::getJdbcUrl);
        properties.add("spring.datasource.username", () -> "banking_app");
        properties.add("spring.datasource.password", () -> "test_app");
        properties.add("spring.flyway.url", postgres::getJdbcUrl);
        properties.add("spring.flyway.user", () -> "banking_migrator");
        properties.add("spring.flyway.password", () -> "test_migrator");
    }

    @Autowired ApplicationContext context;
    @Autowired DataSource source;
    @Autowired LedgerPosting ledger;

    @Test
    void enabledApplicationWiresOneLedgerProviderAndRetainsMandatoryTransaction() {
        PostgreSqlIntegrationTestSupport.assertContainerDataSource(source, postgres);
        assertThat(new JdbcTemplate(source).queryForObject("SELECT current_user", String.class)).isEqualTo("banking_app");
        assertThat(context.getBeansOfType(LedgerPosting.class)).containsOnlyKeys("ledgerPosting");
        assertThat(context.getBeansOfType(TransferOrchestrator.class)).hasSize(1);
        assertThat(AopUtils.isAopProxy(ledger)).isTrue();
        assertThatThrownBy(() -> ledger.findEvidence(1L)).isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void disabledCompositionDoesNotActivateTransferOrLedger() {
        new ApplicationContextRunner().withUserConfiguration(TransferCompositionConfiguration.class)
                .withPropertyValues("app.transfer.enabled=false")
                .run(disabled -> assertThat(disabled).hasNotFailed()
                        .doesNotHaveBean(TransferOrchestrator.class).doesNotHaveBean(LedgerPosting.class));
    }
}

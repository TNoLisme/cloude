package com.simulatedbank.banking.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.simulatedbank.banking.testsupport.CanonicalMigrationAssertions;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import java.sql.DriverManager;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.exception.FlywayValidateException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Reject incomplete/falsified history instead of accepting any nonempty migration chain. */
@Testcontainers
class CanonicalMigrationChainPostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> postgres = PostgreSqlIntegrationTestSupport.newContainer("canonical_chain");
    private Flyway latest;

    @BeforeEach
    void isolatedSchema() {
        latest = PostgreSqlIntegrationTestSupport.flyway(postgres);
        // This class owns the whole disposable container; no QA/shared database is used.
        latest.clean();
    }

    @Test
    void v25IsIncompleteUntilTheRemainingCanonicalMigrationsAreApplied() {
        var v25 = Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .schemas("banking").defaultSchema("banking").locations("classpath:db/migration")
                .target("25").load();
        assertThat(v25.migrate().migrationsExecuted).isEqualTo(25);
        assertThatThrownBy(() -> CanonicalMigrationAssertions.assertCurrent(latest))
                .isInstanceOf(AssertionError.class).hasMessageContaining("26");

        assertThat(latest.migrate().migrationsExecuted).isEqualTo(CanonicalMigrationAssertions.versions().size() - 25);
        CanonicalMigrationAssertions.assertCurrent(latest);
        assertThat(latest.migrate().migrationsExecuted).isZero();
    }

    @Test
    void matchingVersionNumbersDoNotHideAChecksumMismatch() throws Exception {
        latest.migrate();
        try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             var sql = connection.createStatement()) {
            sql.executeUpdate("UPDATE banking.flyway_schema_history SET checksum=checksum+1 WHERE version='26'");
            assertThatThrownBy(() -> CanonicalMigrationAssertions.assertCurrent(latest))
                    .isInstanceOf(FlywayValidateException.class).hasMessageContaining("checksum mismatch");
        }
    }

    @Test
    void anUnknownFutureHistoryRowCannotPassTheDefaultFlywayIgnorePattern() throws Exception {
        latest.migrate();
        try (var connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             var sql = connection.createStatement()) {
            sql.executeUpdate("""
                    INSERT INTO banking.flyway_schema_history
                      (installed_rank, version, description, type, script, checksum, installed_by, execution_time, success)
                    SELECT max(installed_rank)+1, '999999', 'synthetic unknown', 'SQL',
                      'V999999__unknown.sql', 1, current_user, 0, true FROM banking.flyway_schema_history
                    """);
            assertThatThrownBy(() -> CanonicalMigrationAssertions.assertCurrent(latest))
                    .isInstanceOf(AssertionError.class).hasMessageContaining("999999");
        }
    }
}

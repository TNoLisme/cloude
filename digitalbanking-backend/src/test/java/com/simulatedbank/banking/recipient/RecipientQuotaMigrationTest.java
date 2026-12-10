package com.simulatedbank.banking.recipient;

import static org.assertj.core.api.Assertions.assertThat;

import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import java.sql.DriverManager;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Upgrade/grant verification uses a separate disposable DB and the restricted application role. */
@Testcontainers
class RecipientQuotaMigrationTest {
    @Container static final PostgreSQLContainer<?> postgres =
            PostgreSqlIntegrationTestSupport.newContainer("recipient_upgrade");
    @Test void v25UpgradeGrantsOnlyQuotaCrudAndPreservesBusinessData() throws Exception {
        String password = UUID.randomUUID().toString().replace("-", "");
        try (var admin = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             var statement = admin.createStatement()) {
            statement.execute("CREATE ROLE banking_app LOGIN PASSWORD '" + password + "'");
        }
        Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .schemas("banking").defaultSchema("banking").locations("classpath:db/migration")
                .target("25").load().migrate();
        try (var admin = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             var statement = admin.createStatement();
             var rows = statement.executeQuery("SELECT count(*) FROM banking.permission")) {
            rows.next();
            int permissions = rows.getInt(1);
            // Isolate the V26 quota delta, then separately verify the V28 permission addition.
            Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                    .schemas("banking").defaultSchema("banking").locations("classpath:db/migration")
                    .target("26").load().migrate();
            try (var after = admin.createStatement(); var values = after.executeQuery("SELECT count(*) FROM banking.permission")) {
                values.next(); assertThat(values.getInt(1)).isEqualTo(permissions);
            }
        }
        PostgreSqlIntegrationTestSupport.flyway(postgres).migrate();
        try (var admin = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             var statement = admin.createStatement();var rows=statement.executeQuery("SELECT r.role_code FROM banking.role_permission rp JOIN banking.role r USING(role_id) JOIN banking.permission p USING(permission_id) WHERE p.permission_code='CUSTOMER_MANAGE'")) {
            assertThat(rows.next()).isTrue();assertThat(rows.getString(1)).isEqualTo("ADMIN");assertThat(rows.next()).isFalse();
        }
        try (var app = DriverManager.getConnection(postgres.getJdbcUrl(), "banking_app", password);
             var statement = app.createStatement()) {
            String hash = "a".repeat(64);
            statement.execute("INSERT INTO banking.recipient_lookup_quota VALUES ('" + hash + "', now(), 1)");
            assertThat(statement.executeUpdate("UPDATE banking.recipient_lookup_quota SET used=2 WHERE subject_hash='" + hash + "'")).isEqualTo(1);
            try (var rows = statement.executeQuery("SELECT used FROM banking.recipient_lookup_quota")) {
                rows.next(); assertThat(rows.getInt(1)).isEqualTo(2);
            }
            assertThat(statement.executeUpdate("DELETE FROM banking.recipient_lookup_quota")).isEqualTo(1);
            try (var rows = statement.executeQuery("SELECT has_table_privilege(current_user, 'banking.ledger_entry', 'UPDATE')")) {
                rows.next(); assertThat(rows.getBoolean(1)).isFalse();
            }
        }
    }
}

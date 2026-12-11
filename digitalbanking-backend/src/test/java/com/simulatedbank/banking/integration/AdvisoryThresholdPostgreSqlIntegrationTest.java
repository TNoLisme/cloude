package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.simulatedbank.banking.fraud.adapter.out.JdbcAdvisoryThresholdQuery;
import com.simulatedbank.banking.fraud.adapter.out.persistence.AdvisoryConfigJpaRepository;
import com.simulatedbank.banking.fraud.api.AdvisoryThresholdQuery;
import com.simulatedbank.banking.testsupport.CanonicalMigrationAssertions;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Proves the advisory threshold really is versioned in PostgreSQL, not just in Java.
 *
 * <p>Runs against a real PostgreSQL with the canonical migrations, so it also proves V34 applies
 * cleanly and that the partial unique index enforces "at most one open-ended enabled version".
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
@Import(JdbcAdvisoryThresholdQuery.class)
class AdvisoryThresholdPostgreSqlIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withInitScript("limit/init-roles.sql");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "banking_app");
        registry.add("spring.datasource.password", () -> "test_app");
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", () -> "banking_migrator");
        registry.add("spring.flyway.password", () -> "test_migrator");
        registry.add("app.admin.ops.enabled", () -> false);
        registry.add("app.identity.otp-expiry-sweep-delay", () -> "PT24H");
    }

    @Autowired AdvisoryThresholdQuery thresholds;
    @Autowired AdvisoryConfigJpaRepository configurations;
    @Autowired Flyway flyway;

    private JdbcTemplate db;

    @BeforeEach
    void fixture() {
        db = new JdbcTemplate(new DriverManagerDataSource(POSTGRES.getJdbcUrl(),
                POSTGRES.getUsername(), POSTGRES.getPassword()));
        CanonicalMigrationAssertions.assertCurrent(flyway);
        // The container is shared by all methods, and the versioning test writes a third row.
        // Restore the canonical seeded state (V34 v1 retired at 2026-12-08, V40 v2 active 0.700/0.900).
        db.update("DELETE FROM banking.advisory_config"
                + " WHERE config_code = 'SYSTEM_ONE_NOUL' AND version NOT IN (1, 2)");
        db.update("UPDATE banking.advisory_config SET enabled = true, effective_to = TIMESTAMPTZ '2026-12-08 00:00:00+00'"
                + " WHERE config_code = 'SYSTEM_ONE_NOUL' AND version = 1");
        db.update("UPDATE banking.advisory_config SET enabled = true, effective_to = NULL"
                + " WHERE config_code = 'SYSTEM_ONE_NOUL' AND version = 2");
    }

    @Test
    void migrationSeedsOneActiveThreshold() {
        var rows = db.queryForList(
                "SELECT version, score_threshold, red_score_threshold, enabled, effective_to FROM banking.advisory_config"
                        + " WHERE config_code = 'SYSTEM_ONE_NOUL' ORDER BY version ASC");
        assertThat(rows).hasSize(2);
        assertThat(rows.get(0).get("version")).isEqualTo(1);
        assertThat(((java.math.BigDecimal) rows.get(0).get("score_threshold")))
                .isEqualByComparingTo("0.400");
        assertThat(rows.get(0).get("effective_to")).isNotNull();

        assertThat(rows.get(1).get("version")).isEqualTo(2);
        assertThat(((java.math.BigDecimal) rows.get(1).get("score_threshold")))
                .isEqualByComparingTo("0.700");
        assertThat(((java.math.BigDecimal) rows.get(1).get("red_score_threshold")))
                .isEqualByComparingTo("0.900");
        assertThat(rows.get(1).get("enabled")).isEqualTo(true);
        assertThat(rows.get(1).get("effective_to")).isNull();
    }

    @Test
    void readsTheSeededThresholdThroughTheContract() {
        var threshold = thresholds.activeThreshold("SYSTEM_ONE_NOUL", Instant.now());
        assertThat(threshold).isPresent();
        assertThat(threshold.getAsDouble()).isEqualTo(0.7);
        var dual = thresholds.activeDualClassifierConfig("SYSTEM_ONE_NOUL", Instant.now());
        assertThat(dual).isPresent();
        assertThat(dual.get().version()).isEqualTo(2);
        assertThat(dual.get().yellowThreshold()).isEqualTo(0.7);
        assertThat(dual.get().redThreshold()).isEqualTo(0.9);
    }

    @Test
    void unknownCodeAndNullInputReturnEmptyInsteadOfZero() {
        assertThat(thresholds.activeThreshold("NO_SUCH_CODE", Instant.now())).isEmpty();
        assertThat(thresholds.activeThreshold(null, Instant.now())).isEmpty();
        assertThat(thresholds.activeThreshold("SYSTEM_ONE_NOUL", null)).isEmpty();
        assertThat(thresholds.activeDualClassifierConfig("NO_SUCH_CODE", Instant.now())).isEmpty();
        assertThat(thresholds.activeDualClassifierConfig("SYSTEM_ONE_NOUL", null)).isEmpty();
    }

    @Test
    void aRetiredVersionIsIgnoredAndTheNewVersionWins() {
        var now = Instant.now();
        var actor = db.queryForObject(
                "SELECT created_by FROM banking.advisory_config WHERE config_code = 'SYSTEM_ONE_NOUL' AND version = 2",
                Long.class);
        // Superseding a version closes its interval; `enabled` is a separate kill switch, so leaving
        // it true keeps the historical value readable.
        db.update("UPDATE banking.advisory_config SET effective_to = ?"
                + " WHERE config_code = 'SYSTEM_ONE_NOUL' AND version = 2", java.sql.Timestamp.from(now));
        db.update("INSERT INTO banking.advisory_config"
                        + " (config_code, version, score_threshold, red_score_threshold, effective_from, created_by)"
                        + " VALUES ('SYSTEM_ONE_NOUL', 3, 0.250, 0.850, ?, ?)",
                java.sql.Timestamp.from(now), actor);

        var current = thresholds.activeDualClassifierConfig("SYSTEM_ONE_NOUL", now.plus(Duration.ofMinutes(1)));
        assertThat(current).isPresent();
        assertThat(current.get().yellowThreshold()).isEqualTo(0.25);
        assertThat(current.get().redThreshold()).isEqualTo(0.85);
        // The historical value is still readable at its own point in time.
        var historical = thresholds.activeDualClassifierConfig("SYSTEM_ONE_NOUL", now.minus(Duration.ofMinutes(1)));
        assertThat(historical).isPresent();
        assertThat(historical.get().yellowThreshold()).isEqualTo(0.7);
        assertThat(historical.get().redThreshold()).isEqualTo(0.9);
    }

    /** A second open-ended enabled version or invalid red<=yellow threshold is rejected by PostgreSQL. */
    @Test
    void theDatabaseRejectsTwoOpenEndedEnabledVersions() {
        var actor = db.queryForObject(
                "SELECT created_by FROM banking.advisory_config WHERE config_code = 'SYSTEM_ONE_NOUL' AND version = 2",
                Long.class);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> db.update(
                        "INSERT INTO banking.advisory_config"
                                + " (config_code, version, score_threshold, red_score_threshold, effective_from, created_by)"
                                + " VALUES ('SYSTEM_ONE_NOUL', 9, 0.100, 0.500, now(), ?)", actor))
                .hasMessageContaining("uq_advisory_config_active");

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> db.update(
                        "INSERT INTO banking.advisory_config"
                                + " (config_code, version, score_threshold, red_score_threshold, enabled, effective_from, created_by)"
                                + " VALUES ('SYSTEM_ONE_NOUL', 10, 0.800, 0.800, false, now(), ?)", actor))
                .hasMessageContaining("ck_advisory_dual_threshold_range");
    }
}

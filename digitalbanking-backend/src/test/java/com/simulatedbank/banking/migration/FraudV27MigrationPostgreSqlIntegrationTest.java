package com.simulatedbank.banking.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.simulatedbank.banking.testsupport.CanonicalMigrationAssertions;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import java.time.OffsetDateTime;
import java.util.Arrays;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
class FraudV27MigrationPostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> postgres = PostgreSqlIntegrationTestSupport.newContainer("fraud_v27");
    private Flyway flyway;
    private JdbcTemplate db;

    @BeforeEach
    void reset() {
        flyway = PostgreSqlIntegrationTestSupport.flyway(postgres);
        flyway.clean();
        db = new JdbcTemplate(new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()));
    }

    @Test
    void freshInstallHasExactlyOneDefaultAndDoesNotChangeFrequency() {
        flyway.migrate();
        CanonicalMigrationAssertions.assertCurrent(flyway);
        assertDefaultWindowsMeet();
        assertThat(db.queryForList("""
                SELECT version || ':' || threshold_count || ':' || window_seconds || ':' || severity || ':' || auto_block
                FROM banking.fraud_rule_config WHERE rule_code='HIGH_FREQUENCY_TRANSFER'
                """, String.class)).containsExactly("1:5:600:MEDIUM:false");
        assertThat(flyway.migrate().migrationsExecuted).isZero();
    }

    @Test
    void upgradeKeepsEarlierChecksumsAndV1ForeignKey() {
        var v26 = previous();
        var before = Arrays.stream(v26.info().applied()).map(migration -> migration.getChecksum()).toList();
        Long user = db.queryForObject("""
                INSERT INTO banking.app_user(username,password_hash,user_type)
                VALUES ('vp16-history-fixture','synthetic','CUSTOMER') RETURNING user_id
                """, Long.class);
        Long customer = db.queryForObject("""
                INSERT INTO banking.customer(user_id,full_name_enc) VALUES (?,decode('00','hex')) RETURNING customer_id
                """, Long.class, user);
        var accounts = db.queryForList("""
                INSERT INTO banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4)
                VALUES (?,decode('00','hex'),repeat('a',64),'1001'),
                       (?,decode('00','hex'),repeat('b',64),'1002')
                RETURNING account_id
                """, Long.class, customer, customer);
        Long transfer = db.queryForObject("""
                INSERT INTO banking.transfer(reference_no,customer_id,initiated_by_user_id,
                    source_account_id,destination_account_id,amount,correlation_id)
                VALUES ('TXN20261204VP160001',?,?,?,?,10000000.00,'vp16-history-fixture') RETURNING transfer_id
                """, Long.class, customer, user, accounts.getFirst(), accounts.getLast());
        db.update("""
                INSERT INTO banking.fraud_flag(transfer_id,rule_code,rule_version,severity,correlation_id)
                VALUES (?,'LARGE_VALUE_TRANSFER',1,'HIGH','vp16-history-fixture')
                """, transfer);
        assertThat(flyway.migrate().migrationsExecuted).isEqualTo(CanonicalMigrationAssertions.versions().size()-26);
        assertDefaultWindowsMeet();
        assertThat(Arrays.stream(flyway.info().applied()).limit(before.size())
                .map(migration -> migration.getChecksum()).toList()).isEqualTo(before);
        assertThat(db.queryForObject("""
                SELECT threshold_amount::text FROM banking.fraud_flag f
                JOIN banking.fraud_rule_config r ON r.rule_code=f.rule_code AND r.version=f.rule_version
                """, String.class)).isEqualTo("10000000.00");
    }

    @Test
    void preservesAnOperatorManagedLargeValueRule() {
        previous();
        db.update("""
                UPDATE banking.fraud_rule_config SET threshold_amount=25000000.00, severity='MEDIUM'
                WHERE rule_code='LARGE_VALUE_TRANSFER'
                """);
        flyway.migrate();
        assertThat(db.queryForList("""
                SELECT version || ':' || threshold_amount || ':' || severity
                FROM banking.fraud_rule_config WHERE rule_code='LARGE_VALUE_TRANSFER'
                """, String.class)).containsExactly("1:25000000.00:MEDIUM");
    }

    private Flyway previous() {
        var prior = Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .schemas("banking").defaultSchema("banking").locations("classpath:db/migration").target("26").load();
        assertThat(prior.migrate().migrationsExecuted).isEqualTo(26);
        return prior;
    }

    private void assertDefaultWindowsMeet() {
        assertThat(db.queryForList("""
                SELECT version || ':' || threshold_amount || ':' || severity || ':' || auto_block
                FROM banking.fraud_rule_config WHERE rule_code='LARGE_VALUE_TRANSFER' ORDER BY version
                """, String.class)).containsExactly("1:10000000.00:HIGH:false", "2:50000000.00:HIGH:false");
        var cutover = db.queryForObject("""
                SELECT effective_from FROM banking.fraud_rule_config
                WHERE rule_code='LARGE_VALUE_TRANSFER' AND version=2 AND enabled AND effective_to IS NULL
                """, OffsetDateTime.class);
        assertThat(cutover).isNotNull().isEqualTo(db.queryForObject("""
                SELECT effective_to FROM banking.fraud_rule_config WHERE rule_code='LARGE_VALUE_TRANSFER' AND version=1
                """, OffsetDateTime.class));
    }
}

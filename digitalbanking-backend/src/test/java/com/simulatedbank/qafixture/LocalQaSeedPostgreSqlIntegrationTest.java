package com.simulatedbank.qafixture;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.simulatedbank.banking.audit.api.AuditModuleApi;
import com.simulatedbank.banking.audit.api.AuditRecordRef;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.common.crypto.PiiCryptoService;
import com.simulatedbank.banking.identity.adapter.out.Argon2PasswordHasher;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.ApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Exercises fixture creation only against a disposable owned PostgreSQL database. */
@Testcontainers
class LocalQaSeedPostgreSqlIntegrationTest {
    private static final String PASSWORD = "Fixture-only-qa-password-1";
    private static final String OTHER_PASSWORD = "Fixture-only-qa-password-2";
    private static final Instant SEED_TIME = Instant.parse("2026-12-07T05:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES = PostgreSqlIntegrationTestSupport.newContainer("qa_seed");

    private JdbcTemplate jdbc;
    private TransactionTemplate transactions;
    private final Argon2PasswordHasher passwords = new Argon2PasswordHasher();
    private final PiiCryptoService encryption = new PiiCryptoService(new byte[32]);
    private final HmacService hmac = new HmacService(new byte[32]);
    private final StubAudit audit = new StubAudit();

    /** Records audit calls so the fixture can be checked without the full audit chain writer. */
    private static final class StubAudit implements AuditModuleApi {
        private final List<com.simulatedbank.banking.audit.api.AuditEvent> events = new java.util.ArrayList<>();

        @Override
        public AuditRecordRef recordInTransaction(com.simulatedbank.banking.audit.api.AuditEvent event) {
            events.add(event);
            return new AuditRecordRef(events.size(), "0".repeat(64));
        }

        @Override
        public java.util.Optional<AuditRecordRef> recordStandalone(
                com.simulatedbank.banking.audit.api.AuditEvent event) {
            return java.util.Optional.empty();
        }
    }

    @BeforeEach
    void migrate() {
        PostgreSqlIntegrationTestSupport.flyway(POSTGRES).clean();
        PostgreSqlIntegrationTestSupport.flyway(POSTGRES).migrate();
        var source = new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        jdbc = new JdbcTemplate(source);
        transactions = new TransactionTemplate(new DataSourceTransactionManager(source));
        audit.events.clear();
    }

    @Test
    void createsThreeDistinctCustomersAndPreservesCredentialsOnRepeat() throws Exception {
        seed(true, false, PASSWORD);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.customer", Integer.class)).isEqualTo(3);
        assertThat(fixtureUsers()).isEqualTo(7);
        assertThat(jdbc.queryForObject("""
                SELECT count(DISTINCT customer_id) FROM banking.account
                WHERE account_no_last4 IN ('0011','0012','0015')
                """, Integer.class)).isEqualTo(3);
        String senderHash = credential("qa-sender");
        String forwardHash = credential("qa-forward");
        assertThat(passwords.matches(forwardHash, PASSWORD.toCharArray())).isTrue();
        seed(true, false, OTHER_PASSWORD);
        assertThat(fixtureUsers()).isEqualTo(7);
        assertThat(credential("qa-sender")).isEqualTo(senderHash);
        assertThat(credential("qa-forward")).isEqualTo(forwardHash);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.account", Integer.class)).isEqualTo(5);
    }

    @Test
    void extendsOnlyTheRecognizedSixFixturesWithoutChangingTheirPasswords() throws Exception {
        seed(false, false, PASSWORD);
        String senderHash = credential("qa-sender");
        assertThat(fixtureUsers()).isEqualTo(6);
        seed(true, false, OTHER_PASSWORD);
        assertThat(fixtureUsers()).isEqualTo(7);
        assertThat(credential("qa-sender")).isEqualTo(senderHash);
        assertThat(passwords.matches(credential("qa-forward"), OTHER_PASSWORD.toCharArray())).isTrue();
    }

    @Test
    void turningOffTheOptionalFixtureDoesNotDeleteExistingData() throws Exception {
        seed(true, false, PASSWORD);
        String hash = credential("qa-forward");
        seed(false, false, OTHER_PASSWORD);
        assertThat(fixtureUsers()).isEqualTo(7);
        assertThat(credential("qa-forward")).isEqualTo(hash);
    }

    @Test
    void rejectsForeignOrPartialFixtureSetsBeforeWriting() {
        jdbc.update("""
                INSERT INTO banking.app_user(user_id, username, password_hash, user_type)
                OVERRIDING SYSTEM VALUE VALUES (9000000000000011, 'qa-sender', 'test-only', 'CUSTOMER')
                """);
        assertThatThrownBy(() -> seed(true, false, PASSWORD)).isInstanceOf(IllegalStateException.class);
        assertThat(fixtureUsers()).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.customer", Integer.class)).isZero();
    }

    @Test
    void rejectsAnExtraUnrecognizedUserEvenWhenAllFixturesExist() throws Exception {
        seed(true, false, PASSWORD);
        jdbc.update("""
                INSERT INTO banking.app_user(username, password_hash, user_type)
                VALUES ('unrecognized-user', 'test-only', 'CUSTOMER')
                """);
        assertThatThrownBy(() -> seed(true, false, OTHER_PASSWORD)).isInstanceOf(IllegalStateException.class);
        assertThat(fixtureUsers()).isEqualTo(8);
    }

    @Test
    void rejectsNonLocalProfileAndShortPassword() {
        var env = new MockEnvironment();
        env.setActiveProfiles("test");
        assertThatThrownBy(() -> new LocalQaSeed().loadQaFixtures(env, jdbc, transactions, passwords, encryption,
                hmac, audit, AuditClock.fixed(), true, true, false, PASSWORD)).isInstanceOf(IllegalStateException.class);
        env.setActiveProfiles("local");
        assertThatThrownBy(() -> new LocalQaSeed().loadQaFixtures(env, jdbc, transactions, passwords, encryption,
                hmac, audit, AuditClock.fixed(), true, true, false, "short")).isInstanceOf(IllegalStateException.class);
        assertThat(fixtureUsers()).isZero();
    }

    @Test
    void createsNineConsistentHistoricalTransfersWithLedgerAndUsage() throws Exception {
        seed(true, true, PASSWORD);
        assertThat(fixtureUsers()).isEqualTo(9);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.customer", Integer.class)).isEqualTo(5);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.transfer WHERE reference_no LIKE 'TXN20261207QAHIST%'", Integer.class))
                .isEqualTo(9);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM banking.transfer
                WHERE reference_no !~ '^TXN[0-9]{8}[A-Z0-9]{8,20}$'
                """, Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.ledger_entry", Integer.class)).isEqualTo(18);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.account_transfer_movement", Integer.class))
                .isEqualTo(9);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM banking.limit_transfer_reservation WHERE state = 'SETTLED'
                """, Integer.class)).isEqualTo(9);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM banking.limit_transfer_usage_effect WHERE scope = 'CUSTOMER'
                """, Integer.class)).isEqualTo(9);
        assertThat(jdbc.queryForObject("""
                SELECT count(DISTINCT CAST(completed_at AT TIME ZONE 'UTC' AS date))
                FROM banking.transfer WHERE reference_no LIKE 'TXN20261207QAHIST%'
                """, Integer.class)).isGreaterThanOrEqualTo(4);
    }

    @Test
    void historicalBalancesAndOwnershipStayConsistent() throws Exception {
        seed(true, true, PASSWORD);
        long source = account("0016");
        assertThat(balance("available_balance", source)).isEqualByComparingTo(new BigDecimal("17300000.00"));
        assertThat(balance("ledger_balance", source)).isEqualByComparingTo(new BigDecimal("17300000.00"));
        assertThat(balance("available_balance", account("0017"))).isEqualByComparingTo(new BigDecimal("2300000.00"));
        assertThat(balance("available_balance", account("0018"))).isEqualByComparingTo(new BigDecimal("400000.00"));
        assertThat(jdbc.queryForObject("""
                SELECT count(DISTINCT a.customer_id) FROM banking.account a
                WHERE a.account_no_last4 IN ('0017','0018')
                """, Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM banking.account_transfer_movement m
                JOIN banking.transfer t ON t.transfer_id = m.transfer_id
                WHERE m.source_available_after < 0 OR m.source_ledger_after < 0
                """, Integer.class)).isZero();
    }

    @Test
    void repeatedHistorySeedDoesNotDuplicateRows() throws Exception {
        seed(true, true, PASSWORD);
        int transfers = jdbc.queryForObject("SELECT count(*) FROM banking.transfer", Integer.class);
        seed(true, true, OTHER_PASSWORD);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.transfer", Integer.class)).isEqualTo(transfers);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.ledger_entry", Integer.class)).isEqualTo(18);
    }

    @Test
    void refusesToExtendAPartiallyWrittenHistory() throws Exception {
        seed(true, false, PASSWORD);
        jdbc.update("""
                INSERT INTO banking.transfer(reference_no, customer_id, initiated_by_user_id, source_account_id,
                    destination_account_id, amount, currency, status, correlation_id, completed_at)
                SELECT 'TXNQAHIST0001', c.customer_id, c.user_id, a.account_id, a.account_id + 1, 100000.00, 'VND',
                    'COMPLETED', 'fixture', now()
                FROM banking.customer c JOIN banking.account a ON a.customer_id = c.customer_id
                WHERE c.user_id = 9000000000000011 LIMIT 1
                """);
        assertThatThrownBy(() -> seed(true, true, PASSWORD)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void auditIsAppendedAtSeedTimeNotAtTheHistoricalTransactionTime() throws Exception {
        seed(true, true, PASSWORD);
        assertThat(audit.events).hasSize(9);
        assertThat(audit.events).allSatisfy(event -> assertThat(event.occurredAt())
                .isAfterOrEqualTo(SEED_TIME));
        assertThat(audit.events).anySatisfy(event -> assertThat(event.afterState().get("completedAt")).isNotNull());
    }

    @Test
    void repeatedSeedReportsOriginalWindowDeadlinesAndUsesBusinessDate() throws Exception {
        seed(true, true, PASSWORD);
        long customer = jdbc.queryForObject("SELECT customer_id FROM banking.customer WHERE user_id = 9000000000000014", Long.class);
        var deadlines = transactions.execute(status -> LocalQaHistoryFixture.seed(jdbc, customer, account("0016"),
                account("0017"), account("0018"), 9000000000000014L, audit,
                SEED_TIME.plusSeconds(7200), java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
        assertThat(deadlines.c3ValidUntil()).isEqualTo(SEED_TIME.plusSeconds(16 * 60));
        assertThat(deadlines.c4ValidUntil()).isEqualTo(SEED_TIME.plusSeconds(12 * 3600 - 10 * 60));
        assertThat(audit.events).hasSize(9);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM banking.limit_transfer_reservation r
                WHERE r.t1_date <> CAST(r.gate_at AT TIME ZONE 'Asia/Ho_Chi_Minh' AS date)
                   OR r.terminal_date <> CAST(r.terminal_at AT TIME ZONE 'Asia/Ho_Chi_Minh' AS date)
                """, Integer.class)).isZero();
    }

    @Test
    void historyRequiresTheThirdCustomerFlagBeforeWriting() {
        assertThatThrownBy(() -> seed(false, true, PASSWORD)).isInstanceOf(IllegalStateException.class);
        assertThat(fixtureUsers()).isZero();
    }

    private AuditModuleApi realAudit() {
        var json = new com.fasterxml.jackson.databind.ObjectMapper();
        var writer = new com.simulatedbank.banking.audit.adapter.out.JdbcAuditWriter(jdbc, json);
        return new com.simulatedbank.banking.audit.application.AuditModuleService(
                new com.simulatedbank.banking.audit.application.AuditEventValidator(json,
                        new com.simulatedbank.banking.common.crypto.JcsCanonicalizer()), writer,
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                transactions.getTransactionManager());
    }

    @Test
    void realAuditChainIsValid() throws Exception {
        seedWithAudit(realAudit());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.audit_log", Integer.class)).isEqualTo(9);
        assertThat(new com.simulatedbank.banking.audit.adapter.out.AuditChainJdbcVerifier(jdbc).verify().status())
                .isEqualTo(com.simulatedbank.banking.audit.verification.AuditChainVerifier.Status.PASS);
        assertThat(jdbc.queryForObject("SELECT min(occurred_at) FROM banking.audit_log", java.sql.Timestamp.class)
                .toInstant()).isEqualTo(SEED_TIME);

    }

    @Test
    void aRealAuditWriterFailureRollsBackTheWholeFixture() {
        var realAudit = realAudit();
        var failingAudit = new AuditModuleApi() {
            private int writes;
            @Override
            public AuditRecordRef recordInTransaction(com.simulatedbank.banking.audit.api.AuditEvent event) {
                AuditRecordRef reference = realAudit.recordInTransaction(event);
                if (++writes == 2) throw new IllegalStateException("Synthetic audit outage");
                return reference;
            }
            @Override
            public java.util.Optional<AuditRecordRef> recordStandalone(
                    com.simulatedbank.banking.audit.api.AuditEvent event) {
                throw new UnsupportedOperationException();
            }
        };
        assertThatThrownBy(() -> seedWithAudit(failingAudit)).isInstanceOf(IllegalStateException.class);
        assertThat(fixtureUsers()).isZero();
        for (String table : List.of("transfer", "ledger_entry", "account_transfer_movement",
                "limit_transfer_reservation", "limit_transfer_usage_effect", "limit_usage", "audit_log")) {
            assertThat(jdbc.queryForObject("SELECT count(*) FROM banking." + table, Integer.class)).isZero();
        }
    }

    private void seedWithAudit(AuditModuleApi provider) throws Exception {
        var env = new MockEnvironment();
        env.setActiveProfiles("local");
        new LocalQaSeed().loadQaFixtures(env, jdbc, transactions, passwords, encryption, hmac, provider,
                AuditClock.fixed(), true, true, true, PASSWORD).run((ApplicationArguments) null);
    }

    private void seed(boolean thirdCustomer, boolean historyFixture, String password) throws Exception {
        var env = new MockEnvironment();
        env.setActiveProfiles("local");
        new LocalQaSeed().loadQaFixtures(env, jdbc, transactions, passwords, encryption, hmac, audit,
                AuditClock.fixed(), true, thirdCustomer, historyFixture, password).run((ApplicationArguments) null);
    }

    private long account(String last4) {
        return jdbc.queryForObject("SELECT account_id FROM banking.account WHERE account_no_last4 = ?", Long.class, last4);
    }

    private BigDecimal balance(String column, long accountId) {
        return jdbc.queryForObject("SELECT " + column + " FROM banking.account WHERE account_id = ?",
                BigDecimal.class, accountId);
    }

    private int fixtureUsers() {
        return jdbc.queryForObject("SELECT count(*) FROM banking.app_user WHERE username <> '__fraud_rule_bootstrap__'",
                Integer.class);
    }

    private String credential(String username) {
        return jdbc.queryForObject("SELECT password_hash FROM banking.app_user WHERE username = ?", String.class, username);
    }

    /** Fixed clock so the fixture windows are deterministic. */
    private static final class AuditClock {
        static Clock fixed() {
            return Clock.fixed(SEED_TIME, ZoneOffset.UTC);
        }
    }
}

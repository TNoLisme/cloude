package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientBaselineStatus;
import com.simulatedbank.banking.fraud.api.RecipientActivityMetrics;
import com.simulatedbank.banking.fraud.api.RecipientActivityMetrics.BaselineSample;
import com.simulatedbank.banking.fraud.api.RecipientActivityMetrics.CurrentSample;
import com.simulatedbank.banking.transfer.adapter.out.persistence.JdbcTransactionHistory;
import com.simulatedbank.banking.transfer.application.TransactionHistory.RecipientActivityProjection;
import com.simulatedbank.banking.testsupport.CanonicalMigrationAssertions;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
@Testcontainers
class AdvisoryRecipientActivityPostgreSqlIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withInitScript("audit/init-roles.sql");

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

    @Autowired Flyway flyway;
    @Autowired DataSource dataSource;

    private JdbcTemplate superDb;
    private JdbcTransactionHistory history;

    private static final Instant T = Instant.parse("2026-12-08T12:00:00Z");

    @BeforeEach
    void setup() {
        superDb = new JdbcTemplate(new DriverManagerDataSource(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));
        CanonicalMigrationAssertions.assertCurrent(flyway);
        history = new JdbcTransactionHistory(new NamedParameterJdbcTemplate(dataSource));
    }

    @Test
    void enforcesExactWindowBoundariesCompletedStatusLedgerSingleCountAndOpenedAtEligibility() {
        var rOwner = createCustomerWithAccount("ra_bound_r", "9101");
        var r2 = createAccountForCustomer(rOwner.customerId(), rOwner.userId(), "9102");
        var ext1 = createCustomerWithAccount("ra_bound_e1", "9103");
        var ext2 = createCustomerWithAccount("ra_bound_e2", "9104");

        // Exact T - 24h -> included in W0
        insertTransfer(ext1.customerId(), ext1.userId(), ext1.accountId(), rOwner.accountId(),
                "100000.00", "COMPLETED", T.minus(Duration.ofHours(24)), T.minus(Duration.ofHours(24)));
        // Exact T and T + 1s -> excluded
        insertTransfer(ext2.customerId(), ext2.userId(), ext2.accountId(), rOwner.accountId(),
                "999999.00", "COMPLETED", T, T);
        insertTransfer(ext2.customerId(), ext2.userId(), ext2.accountId(), rOwner.accountId(),
                "999999.00", "COMPLETED", T.plusSeconds(1), T.plusSeconds(1));
        // PENDING and FAILED inside W0 -> excluded
        insertPendingOrFailedTransfer(ext1.customerId(), ext1.userId(), ext1.accountId(), rOwner.accountId(),
                "500000.00", "PENDING", T.minus(Duration.ofHours(2)));
        insertPendingOrFailedTransfer(ext1.customerId(), ext1.userId(), ext1.accountId(), rOwner.accountId(),
                "500000.00", "FAILED", T.minus(Duration.ofHours(2)));
        // created_at inside W0 but completed_at in W1 -> counted in W1, NOT W0
        insertTransfer(ext2.customerId(), ext2.userId(), ext2.accountId(), rOwner.accountId(),
                "250000.00", "COMPLETED", T.minus(Duration.ofHours(2)), T.minus(Duration.ofHours(30)));
        // W30 exact lower bound [T - 744h, T - 720h) vs outside (T - 744h - 1s)
        insertTransfer(ext1.customerId(), ext1.userId(), ext1.accountId(), rOwner.accountId(),
                "300000.00", "COMPLETED", T.minus(Duration.ofHours(744)), T.minus(Duration.ofHours(744)));
        insertTransfer(ext1.customerId(), ext1.userId(), ext1.accountId(), rOwner.accountId(),
                "888888.00", "COMPLETED", T.minus(Duration.ofHours(744)).minusSeconds(1),
                T.minus(Duration.ofHours(744)).minusSeconds(1));
        // Ledger legs for one transfer -> must NOT double-count
        long tid = insertTransfer(rOwner.customerId(), rOwner.userId(), rOwner.accountId(), r2,
                "40000.00", "COMPLETED", T.minus(Duration.ofHours(3)), T.minus(Duration.ofHours(3)));
        superDb.update("""
                INSERT INTO banking.ledger_entry (transfer_id, account_id, entry_seq, entry_type, amount, currency, balance_after, correlation_id)
                VALUES (?, ?, 1, 'DEBIT', 40000.00, 'VND', 9960000.00, 'corr-ra-test'),
                       (?, ?, 2, 'CREDIT', 40000.00, 'VND', 10040000.00, 'corr-ra-test')
                """, tid, rOwner.accountId(), tid, r2);

        // openedAt == start(W30) = T - 744h -> 30 eligible full windows
        var proj30 = history.advisoryRecipientActivity(
                rOwner.accountId(), rOwner.customerId(), T.minus(Duration.ofHours(744)), T, Duration.ofSeconds(2))
                .orElseThrow();
        assertThat(proj30.currentWindowComplete()).isTrue();
        assertThat(proj30.currentWindow().externalIncomingCount24h()).isEqualTo(1);
        assertThat(proj30.currentWindow().externalIncomingAmount24h()).isEqualByComparingTo("100000.00");
        assertThat(proj30.currentWindow().sameOwnerOutgoingCount24h()).isEqualTo(1);
        assertThat(proj30.baselineWindows()).hasSize(30);
        assertThat(proj30.baselineWindows().get(0).windowIndex()).isEqualTo(1);
        assertThat(proj30.baselineWindows().get(0).externalIncomingAmount()).isEqualByComparingTo("250000.00");
        assertThat(proj30.baselineWindows().get(29).windowIndex()).isEqualTo(30);
        assertThat(proj30.baselineWindows().get(29).externalIncomingAmount()).isEqualByComparingTo("300000.00");

        // openedAt == start(W7) -> 7 full windows (AVAILABLE); +1s -> 6 full windows (INSUFFICIENT_HISTORY)
        var proj7 = history.advisoryRecipientActivity(
                rOwner.accountId(), rOwner.customerId(), T.minus(Duration.ofHours(8L * 24L)), T, Duration.ofSeconds(2))
                .orElseThrow();
        assertThat(summarize(proj7, true).baselineStatus()).isEqualTo(RecipientBaselineStatus.AVAILABLE);
        assertThat(summarize(proj7, true).baselineAvailableWindows()).isEqualTo(7);

        var proj6 = history.advisoryRecipientActivity(
                rOwner.accountId(), rOwner.customerId(), T.minus(Duration.ofHours(8L * 24L)).plusSeconds(1), T,
                Duration.ofSeconds(2)).orElseThrow();
        assertThat(summarize(proj6, true).baselineStatus()).isEqualTo(RecipientBaselineStatus.INSUFFICIENT_HISTORY);
        assertThat(summarize(proj6, true).baselineAvailableWindows()).isEqualTo(6);
    }

    @Test
    void coversAllSixSyntheticBenchmarkFixturesAndUnverifiedOwnerFallback() {
        // Fixture 1: Steady multi-day incoming recipient (10 full windows, 1 incoming/day = 150k)
        var f1 = createCustomerWithAccount("ra_f1", "9201");
        var s1 = createCustomerWithAccount("ra_s1", "9202");
        for (int i = 0; i <= 10; i++) {
            insertTransfer(s1.customerId(), s1.userId(), s1.accountId(), f1.accountId(),
                    "150000.00", "COMPLETED", T.minus(Duration.ofHours(i * 24L + 2)), T.minus(Duration.ofHours(i * 24L + 2)));
        }
        var r1 = summarize(history.advisoryRecipientActivity(
                f1.accountId(), f1.customerId(), T.minus(Duration.ofDays(12)), T, Duration.ofSeconds(2)).orElseThrow(), true);
        assertThat(r1.baselineStatus()).isEqualTo(RecipientBaselineStatus.AVAILABLE);
        assertThat(r1.baselineIncomingCountMedian()).isEqualByComparingTo("1");
        assertThat(r1.incomingCountRatio()).isEqualByComparingTo("1.000000");

        // Fixture 2: Quiet baseline (10 windows, 0..1) with sharp 24h spike (5 incoming = 1.5M)
        var f2 = createCustomerWithAccount("ra_f2", "9203");
        insertTransfer(s1.customerId(), s1.userId(), s1.accountId(), f2.accountId(),
                "100000.00", "COMPLETED", T.minus(Duration.ofDays(5)), T.minus(Duration.ofDays(5)));
        for (int h = 1; h <= 5; h++) {
            insertTransfer(s1.customerId(), s1.userId(), s1.accountId(), f2.accountId(),
                    "300000.00", "COMPLETED", T.minus(Duration.ofHours(h)), T.minus(Duration.ofHours(h)));
        }
        var r2 = summarize(history.advisoryRecipientActivity(
                f2.accountId(), f2.customerId(), T.minus(Duration.ofDays(11)), T, Duration.ofSeconds(2)).orElseThrow(), true);
        assertThat(r2.baselineStatus()).isEqualTo(RecipientBaselineStatus.AVAILABLE);
        assertThat(r2.baselineIncomingActiveWindows()).isEqualTo(1);
        assertThat(r2.externalIncomingCount24h()).isEqualTo(5);
        assertThat(r2.baselineIncomingCountMedian()).isEqualByComparingTo("0");
        assertThat(r2.incomingCountRatio()).isNull();

        // Fixture 3: Mostly same-owner transfers -> external remains 0
        var f3 = createCustomerWithAccount("ra_f3", "9204");
        long f3Alt = createAccountForCustomer(f3.customerId(), f3.userId(), "9205");
        insertTransfer(f3.customerId(), f3.userId(), f3Alt, f3.accountId(),
                "700000.00", "COMPLETED", T.minus(Duration.ofHours(4)), T.minus(Duration.ofHours(4)));
        insertTransfer(f3.customerId(), f3.userId(), f3.accountId(), f3Alt,
                "500000.00", "COMPLETED", T.minus(Duration.ofHours(3)), T.minus(Duration.ofHours(3)));
        var r3 = summarize(history.advisoryRecipientActivity(
                f3.accountId(), f3.customerId(), T.minus(Duration.ofDays(10)), T, Duration.ofSeconds(2)).orElseThrow(), true);
        assertThat(r3.externalIncomingCount24h()).isEqualTo(0);
        assertThat(r3.externalOutgoingCount24h()).isEqualTo(0);
        assertThat(r3.sameOwnerIncomingCount24h()).isEqualTo(1);
        assertThat(r3.sameOwnerOutgoingCount24h()).isEqualTo(1);

        // Fixture 4: Young account (< 7 full windows)
        var f4 = createCustomerWithAccount("ra_f4", "9206");
        var r4 = summarize(history.advisoryRecipientActivity(
                f4.accountId(), f4.customerId(), T.minus(Duration.ofDays(5)), T, Duration.ofSeconds(2)).orElseThrow(), true);
        assertThat(r4.baselineStatus()).isEqualTo(RecipientBaselineStatus.INSUFFICIENT_HISTORY);
        assertThat(r4.baselineIncomingCountMedian()).isNull();
        assertThat(r4.incomingCountRatio()).isNull();

        // Fixture 5: Sufficient baseline (>= 7 full windows) with all zeros -> AVAILABLE, median 0, ratio null
        var f5 = createCustomerWithAccount("ra_f5", "9207");
        var r5 = summarize(history.advisoryRecipientActivity(
                f5.accountId(), f5.customerId(), T.minus(Duration.ofDays(12)), T, Duration.ofSeconds(2)).orElseThrow(), true);
        assertThat(r5.baselineStatus()).isEqualTo(RecipientBaselineStatus.AVAILABLE);
        assertThat(r5.baselineAvailableWindows()).isEqualTo(11);
        assertThat(r5.baselineIncomingCountMedian()).isEqualByComparingTo("0");
        assertThat(r5.incomingCountRatio()).isNull();

        // Fixture 6: One counterparty customer using two accounts -> distinct count = 1
        var f6 = createCustomerWithAccount("ra_f6", "9208");
        var cp = createCustomerWithAccount("ra_cp_multi", "9209");
        long cpAcc2 = createAccountForCustomer(cp.customerId(), cp.userId(), "9210");
        insertTransfer(cp.customerId(), cp.userId(), cp.accountId(), f6.accountId(),
                "100000.00", "COMPLETED", T.minus(Duration.ofHours(5)), T.minus(Duration.ofHours(5)));
        insertTransfer(cp.customerId(), cp.userId(), cpAcc2, f6.accountId(),
                "200000.00", "COMPLETED", T.minus(Duration.ofHours(4)), T.minus(Duration.ofHours(4)));
        insertTransfer(f6.customerId(), f6.userId(), f6.accountId(), cp.accountId(),
                "50000.00", "COMPLETED", T.minus(Duration.ofHours(2)), T.minus(Duration.ofHours(2)));
        insertTransfer(f6.customerId(), f6.userId(), f6.accountId(), cpAcc2,
                "60000.00", "COMPLETED", T.minus(Duration.ofHours(1)), T.minus(Duration.ofHours(1)));
        var r6 = summarize(history.advisoryRecipientActivity(
                f6.accountId(), f6.customerId(), T.minus(Duration.ofDays(10)), T, Duration.ofSeconds(2)).orElseThrow(), true);
        assertThat(r6.externalIncomingCount24h()).isEqualTo(2);
        assertThat(r6.externalDistinctSenders24h()).isEqualTo(1);
        assertThat(r6.externalOutgoingCount24h()).isEqualTo(2);
        assertThat(r6.externalDistinctRecipients24h()).isEqualTo(1);

        // Unknown opened_at -> W0 still complete, baseline INSUFFICIENT_HISTORY with null medians/ratios
        var unknownOpenedProj = history.advisoryRecipientActivity(
                f6.accountId(), f6.customerId(), null, T, Duration.ofSeconds(2)).orElseThrow();
        var unknownOpened = summarize(unknownOpenedProj, false);
        assertThat(unknownOpened.currentWindowComplete()).isTrue();
        assertThat(unknownOpened.baselineStatus()).isEqualTo(RecipientBaselineStatus.INSUFFICIENT_HISTORY);
        assertThat(unknownOpened.baselineAvailableWindows()).isEqualTo(0);
        assertThat(unknownOpened.baselineIncomingCountMedian()).isNull();
        assertThat(unknownOpened.incomingCountRatio()).isNull();
    }

    private static com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientActivity summarize(
            RecipientActivityProjection proj, boolean openedAtKnown) {
        var cur = proj.currentWindow() == null ? null : new CurrentSample(
                proj.currentWindow().externalIncomingCount24h(),
                proj.currentWindow().externalIncomingAmount24h(),
                proj.currentWindow().externalDistinctSenders24h(),
                proj.currentWindow().externalOutgoingCount24h(),
                proj.currentWindow().externalOutgoingAmount24h(),
                proj.currentWindow().externalDistinctRecipients24h(),
                proj.currentWindow().sameOwnerIncomingCount24h(),
                proj.currentWindow().sameOwnerOutgoingCount24h());
        var base = proj.baselineWindows().stream()
                .map(w -> new BaselineSample(
                        w.windowIndex(),
                        w.externalIncomingCount(),
                        w.externalIncomingAmount(),
                        w.externalOutgoingCount(),
                        w.externalOutgoingAmount()))
                .toList();
        return RecipientActivityMetrics.summarize(
                proj.currentWindowComplete(), cur, proj.baselineQueryComplete(), openedAtKnown, base);
    }

    private record ActorAccount(long userId, long customerId, long accountId) {}

    private ActorAccount createCustomerWithAccount(String username, String last4) {
        long uid = superDb.queryForObject("""
                INSERT INTO banking.app_user (username, password_hash, user_type, status)
                VALUES (?, '$argon2id$dummy', 'CUSTOMER', 'ACTIVE') RETURNING user_id
                """, Long.class, username);
        long cid = superDb.queryForObject("""
                INSERT INTO banking.customer (user_id, full_name_enc, phone_enc, transfer_sms_allowed)
                VALUES (?, decode('01','hex'), decode('02','hex'), true) RETURNING customer_id
                """, Long.class, uid);
        long aid = createAccountForCustomer(cid, uid, last4);
        return new ActorAccount(uid, cid, aid);
    }

    private long createAccountForCustomer(long cid, long uid, String last4) {
        return superDb.queryForObject("""
                INSERT INTO banking.account (customer_id, account_no_enc, account_no_hash, account_no_last4,
                                             available_balance, ledger_balance)
                VALUES (?, decode('01','hex'), ?, ?, 10000000.00, 10000000.00) RETURNING account_id
                """, Long.class, cid, "0".repeat(56) + UUID.randomUUID().toString().replace("-", "").substring(0, 8), last4);
    }

    private long insertTransfer(long cid, long uid, long src, long dst, String amount, String status,
                                Instant createdAt, Instant completedAt) {
        return superDb.queryForObject("""
                INSERT INTO banking.transfer
                    (reference_no, customer_id, initiated_by_user_id, source_account_id,
                     destination_account_id, amount, currency, status, created_at, completed_at, correlation_id)
                VALUES (?, ?, ?, ?, ?, ?, 'VND', ?, ?, ?, 'corr-ra-test')
                RETURNING transfer_id
                """, Long.class,
                "RA" + UUID.randomUUID().toString().replace("-", "").substring(0, 14),
                cid, uid, src, dst, new BigDecimal(amount), status,
                Timestamp.from(createdAt), Timestamp.from(completedAt));
    }

    private void insertPendingOrFailedTransfer(long cid, long uid, long src, long dst, String amount,
                                               String status, Instant createdAt) {
        superDb.update("""
                INSERT INTO banking.transfer
                    (reference_no, customer_id, initiated_by_user_id, source_account_id,
                     destination_account_id, amount, currency, status, created_at, failed_at, failure_code, correlation_id)
                VALUES (?, ?, ?, ?, ?, ?, 'VND', ?, ?, ?, ?, 'corr-ra-test')
                """,
                "RA" + UUID.randomUUID().toString().replace("-", "").substring(0, 14),
                cid, uid, src, dst, new BigDecimal(amount), status,
                Timestamp.from(createdAt),
                "FAILED".equals(status) ? Timestamp.from(createdAt) : null,
                "FAILED".equals(status) ? "INSUFFICIENT_FUNDS" : null);
    }
}

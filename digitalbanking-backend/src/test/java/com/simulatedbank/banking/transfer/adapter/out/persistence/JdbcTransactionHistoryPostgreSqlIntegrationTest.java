package com.simulatedbank.banking.transfer.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Verifies the advisory aggregate on real PostgreSQL: the window, ownership filters and sample cap
 * must match the Java contract, and the query must stay bounded as one sender's history grows.
 */
@Testcontainers
class JdbcTransactionHistoryPostgreSqlIntegrationTest {
    private static final long CUSTOMER = 11L;
    private static final long SOURCE = 21L;
    private static final long KNOWN_RECIPIENT = 20L;
    private static final long OTHER_RECIPIENT = 22L;
    private static final Instant TO = Instant.parse("2026-06-01T00:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES = PostgreSqlIntegrationTestSupport.newContainer("advisory_history");

    private Connection migrator;
    private JdbcTemplate jdbc;
    private JdbcTransactionHistory history;
    private TransactionTemplate reads;

    @BeforeEach
    void migrateAndSeed() throws SQLException {
        PostgreSqlIntegrationTestSupport.flyway(POSTGRES).clean();
        PostgreSqlIntegrationTestSupport.flyway(POSTGRES).migrate();
        var dataSource = new DriverManagerDataSource(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        jdbc = new JdbcTemplate(dataSource);
        reads = new TransactionTemplate(new DataSourceTransactionManager(dataSource));
        reads.setReadOnly(true);
        history = new JdbcTransactionHistory(new NamedParameterJdbcTemplate(dataSource));
        migrator = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        try (Statement statement = migrator.createStatement()) {
            statement.execute("INSERT INTO banking.app_user(user_id,username,password_hash,user_type) "
                    + "OVERRIDING SYSTEM VALUE VALUES (11,'advisory-owner','test-only','CUSTOMER'),"
                    + "(12,'advisory-other','test-only','CUSTOMER')");
            statement.execute("INSERT INTO banking.customer(customer_id,user_id,full_name_enc) "
                    + "OVERRIDING SYSTEM VALUE VALUES (11,11,decode('00','hex')),(12,12,decode('00','hex'))");
            statement.execute("INSERT INTO banking.account(account_id,customer_id,account_no_enc,"
                    + "account_no_hash,account_no_last4) OVERRIDING SYSTEM VALUE VALUES "
                    + "(20,11,decode('00','hex'),repeat('a',64),'0020'),"
                    + "(21,11,decode('00','hex'),repeat('b',64),'0021'),"
                    + "(22,11,decode('00','hex'),repeat('c',64),'0022'),"
                    + "(99,12,decode('00','hex'),repeat('d',64),'0099')");
        }
    }

    @AfterEach
    void closeFixtureConnection() throws SQLException {
        if (migrator != null) migrator.close();
    }

    @Test
    void aggregatesRecipientAcrossCustomersAndSenderAcrossSourceAccounts() {
        insert("first-small", CUSTOMER, SOURCE, OTHER_RECIPIENT, "20000.00", "COMPLETED", 1);
        insert("another-source", CUSTOMER, 99L, KNOWN_RECIPIENT, "30000.00", "COMPLETED", 2);
        insert("another-sender", 12L, 99L, KNOWN_RECIPIENT, "40000.00", "COMPLETED", 3);
        insert("old-one", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "100000.00", "COMPLETED", 3000);
        insert("old-two", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "100000.00", "COMPLETED", 3001);
        var activity = reads.execute(tx -> history.advisory(CUSTOMER, SOURCE, KNOWN_RECIPIENT,
                TO.minus(Duration.ofDays(90)), TO, Duration.ofSeconds(2))).activity();
        assertThat(activity.customerCount10m()).isEqualTo(2);
        assertThat(activity.customerAmount10m()).isEqualByComparingTo("50000.00");
        assertThat(activity.distinctRecipients10m()).isEqualTo(2);
        assertThat(activity.historicalMaxCount10m()).isEqualTo(2);
        assertThat(activity.incomingCount()).isEqualTo(2);
        assertThat(activity.distinctSenders()).isEqualTo(2);
        assertThat(activity.incomingAmount()).isEqualByComparingTo("70000.00");
        assertThat(activity.transfersToRecipient()).isZero();
    }

    @Test
    void aggregatesOnlySameCustomerSourceCompletedTransfersInsideTheWindow() {
        insert("inside-known-1", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "100.00", "COMPLETED", 1);
        insert("inside-known-2", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "200.00", "COMPLETED", 2);
        insert("inside-known-3", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "300.00", "COMPLETED", 3);
        insert("inside-other", CUSTOMER, SOURCE, OTHER_RECIPIENT, "1000.00", "COMPLETED", 4);
        insert("outside-window", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "90000.00", "COMPLETED", 200_000);
        insert("pending", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "70000.00", "PENDING", 5);
        insert("failed", CUSTOMER, SOURCE, KNOWN_RECIPIENT, "70000.00", "FAILED", 6);
        insert("other-customer", 12L, SOURCE, KNOWN_RECIPIENT, "70000.00", "COMPLETED", 7);
        insert("other-source", CUSTOMER, 99L, KNOWN_RECIPIENT, "70000.00", "COMPLETED", 8);

        var result = reads.execute(tx -> history.advisory(CUSTOMER, SOURCE, KNOWN_RECIPIENT,
                TO.minus(Duration.ofDays(90)), TO, Duration.ofMillis(500)));

        // 100,200,300,1000 -> median 250.00; the other rows are excluded by every filter.
        assertThat(result.historyCount()).isEqualTo(4);
        assertThat(result.recipientTransferCount()).isEqualTo(3);
        assertThat(result.medianAmount()).isEqualByComparingTo(new BigDecimal("250.00"));
    }

    @Test
    void capsTheSampleAtTheNewestFiveHundredCompletedTransfers() {
        insert("old-extreme", CUSTOMER, SOURCE, OTHER_RECIPIENT, "9999999.00", "COMPLETED", 600);
        for (int day = 1; day <= 600; day++) {
            insert("recent-" + day, CUSTOMER, SOURCE, KNOWN_RECIPIENT, String.valueOf(100 + day), "COMPLETED", day);
        }

        var result = reads.execute(tx -> history.advisory(CUSTOMER, SOURCE, OTHER_RECIPIENT,
                TO.minus(Duration.ofDays(90)), TO, Duration.ofMillis(500)));

        assertThat(result.historyCount()).isEqualTo(500);
        // Newest 500 rows are amounts 101..600, so the median is (350+351)/2.
        assertThat(result.medianAmount()).isEqualByComparingTo(new BigDecimal("350.50"));
        assertThat(result.recipientTransferCount()).isZero();
    }

    @Test
    void postgresqlCancelsABlockedAdvisoryStatement() throws SQLException {
        migrator.setAutoCommit(false);
        try (Statement lock = migrator.createStatement()) {
            lock.execute("LOCK TABLE banking.transfer IN ACCESS EXCLUSIVE MODE");
            assertThatThrownBy(() -> reads.execute(tx -> history.advisory(CUSTOMER, SOURCE,
                    OTHER_RECIPIENT, TO.minus(Duration.ofDays(90)), TO, Duration.ofMillis(100))))
                    .hasRootCauseInstanceOf(SQLException.class)
                    .satisfies(error -> assertThat(((SQLException) error.getCause()).getSQLState()).isEqualTo("57014"));
        } finally {
            migrator.rollback();
        }
        assertThat(jdbc.queryForObject("SHOW statement_timeout", String.class)).isEqualTo("0");
    }

    @Test
    void planBoundsTheResultButStillScansTheWholeSenderHistory() {
        try (Statement statement = migrator.createStatement()) {
            statement.execute("""
                    INSERT INTO banking.transfer (reference_no, customer_id, initiated_by_user_id,
                        source_account_id, destination_account_id, amount, status, correlation_id,
                        created_at, completed_at)
                    SELECT 'BULK' || i, 11, 11, 21, 22, 1000 + (i % 50), 'COMPLETED', 'bulk',
                           timestamptz '2026-05-31T23:00:00Z' - (i || ' minutes')::interval,
                           timestamptz '2026-05-31T23:00:00Z' - (i || ' minutes')::interval
                    FROM generate_series(1, 20000) AS series(i)
                    """);
            statement.execute("ANALYZE banking.transfer");
        } catch (SQLException failure) {
            throw new IllegalStateException(failure);
        }

        List<String> plan = jdbc.queryForList("""
                EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
                SELECT count(*) AS history_count,
                       count(*) FILTER (WHERE destination_account_id = 22) AS recipient_count,
                       percentile_cont(0.5) WITHIN GROUP (ORDER BY amount) AS median_amount
                FROM (SELECT destination_account_id, amount
                      FROM banking.transfer
                      WHERE customer_id = 11 AND source_account_id = 21 AND status = 'COMPLETED'
                        AND completed_at >= timestamptz '2026-03-03T00:00:00Z'
                        AND completed_at < timestamptz '2026-06-01T00:00:00Z'
                      ORDER BY completed_at DESC, transfer_id DESC
                      LIMIT 500) recent
                """, String.class);

        String planText = String.join("\n", plan);
        System.out.println("[advisory-plan]\n" + planText);
        assertThat(planText).contains("Limit");
        // Only 500 rows leave the subquery even though every completed transfer is read.
        assertThat(planText).contains("rows=500");
        // Documented current cost: no index covers customer+source+completed_at, so PostgreSQL
        // reads the sender's whole completed history. Memory stays bounded thanks to top-N.
        assertThat(planText).contains("Index Scan using ix_transfer_advisory_");
    }

    private void insert(String reference, long customer, long source, long destination, String amount,
            String status, int minutesAgo) {
        String completedAt = "COMPLETED".equals(status)
                ? "'" + TO.minus(Duration.ofMinutes(minutesAgo)) + "'::timestamptz" : "NULL";
        String failedAt = "FAILED".equals(status) ? "'" + TO.minus(Duration.ofMinutes(minutesAgo)) + "'::timestamptz" : "NULL";
        String failureCode = "FAILED".equals(status) ? "'PROVIDER_ERROR'" : "NULL";
        jdbc.execute("""
                INSERT INTO banking.transfer (reference_no, customer_id, initiated_by_user_id,
                    source_account_id, destination_account_id, amount, status, failure_code, correlation_id,
                    created_at, completed_at, failed_at)
                VALUES ('%s', %d, 11, %d, %d, %s, '%s', %s, 'advisory-test',
                    '%s'::timestamptz, %s, %s)
                """.formatted(reference, customer, source, destination, amount, status, failureCode,
                TO.minus(Duration.ofMinutes(minutesAgo)), completedAt, failedAt));
    }
}

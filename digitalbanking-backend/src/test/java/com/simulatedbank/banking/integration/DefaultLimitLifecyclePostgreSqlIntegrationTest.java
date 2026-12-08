package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.account.application.AccountNumberProtection;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.customer.application.CustomerPiiService;
import com.simulatedbank.banking.customer.domain.CustomerStatus;
import com.simulatedbank.banking.limit.application.DefaultLimitBackfill;
import com.simulatedbank.banking.limit.application.DefaultLimitProvisioner;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
class DefaultLimitLifecyclePostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> db =
            PostgreSqlIntegrationTestSupport.newContainer("default_lifecycle");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        PostgreSqlIntegrationTestSupport.registerSpringProperties(registry, db);
        registry.add("app.transfer.enabled", () -> "true");
    }

    @LocalServerPort int port;
    private JdbcTemplate jdbc;
    @Autowired CustomerPiiService customers;
    @Autowired DefaultLimitBackfill backfill;
    @Autowired DefaultLimitProvisioner provisioner;
    @Autowired PlatformTransactionManager manager;
    @Autowired AccountNumberProtection numbers;
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final HttpClient HTTP =
            HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @BeforeEach
    void fixtureConnection() {
        jdbc =
                new JdbcTemplate(
                        new org.springframework.jdbc.datasource.DriverManagerDataSource(
                                db.getJdbcUrl(), db.getUsername(), db.getPassword()));
    }

    @Test
    void newActiveCustomerHasDurableDefaultAndMoneyPathEnforcesIt() throws Exception {
        long owner = user("CUSTOMER", "CUSTOMER");
        long customer =
                customers
                        .create(owner, "Synthetic Customer", null, null, CustomerStatus.ACTIVE)
                        .getCustomerId();
        var row =
                jdbc.queryForMap(
                        "SELECT * FROM banking.limit_config WHERE customer_id=?", customer);
        assertThat(row)
                .containsEntry("default_policy_version", 1)
                .containsEntry("version", 1)
                .containsEntry("created_by", null)
                .containsEntry("approved_by", null)
                .containsEntry("approval_id", null);
        assertThat(row.get("per_transaction_limit").toString()).isEqualTo("5000000.00");
        assertThat(audits("LIMIT_DEFAULT_PROVISIONED", row.get("limit_id").toString()))
                .isEqualTo(1);
        String token = session(owner);
        var result = request("GET", "/limits", token, null, "default-read");
        assertThat(result.statusCode()).isEqualTo(200);
        JsonNode limits = JSON.readTree(result.body());
        assertThat(limits.path("effectivePerTransactionLimit").asText()).isEqualTo("5000000.00");
        long otherUser = user("CUSTOMER", "CUSTOMER");
        long other =
                customers
                        .create(otherUser, "Synthetic Receiver", null, null, CustomerStatus.ACTIVE)
                        .getCustomerId();
        long source = account(customer, "000000007111");
        long destination = account(other, "000000007112");
        var rejected =
                request(
                        "POST",
                        "/transfers",
                        token,
                        JSON.writeValueAsString(
                                Map.of(
                                        "sourceAccountId",
                                        Long.toString(source),
                                        "destination",
                                        Map.of("accountId", Long.toString(destination)),
                                        "amount",
                                        "5000000.01",
                                        "currency",
                                        "VND")),
                        "default-transfer");
        assertThat(rejected.statusCode()).isEqualTo(422);
        assertThat(JSON.readTree(rejected.body()).path("code").asText())
                .isEqualTo("LIMIT_EXCEEDED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.transfer WHERE source_account_id=?",
                                Long.class,
                                source))
                .isZero();
    }

    @Test
    void activationIsIdempotentAndAtomicWithDefaultAndC2() throws Exception {
        long user = user("CUSTOMER", "CUSTOMER");
        long id =
                customers
                        .create(user, "Inactive Synthetic", null, null, CustomerStatus.INACTIVE)
                        .getCustomerId();
        String admin = session(user("STAFF", "ADMIN"));
        for (int index = 0; index < 2; index++)
            assertThat(
                            request(
                                            "POST",
                                            "/admin/customers/" + id + "/activate",
                                            admin,
                                            null,
                                            "activate-" + index)
                                    .statusCode())
                    .isEqualTo(204);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.limit_config WHERE customer_id=?",
                                Long.class,
                                id))
                .isEqualTo(1);
        assertThat(audits("CUSTOMER_STATUS_CHANGED", Long.toString(id))).isEqualTo(1);
        assertThat(
                        request(
                                        "POST",
                                        "/admin/customers/" + id + "/activate",
                                        session(user),
                                        null,
                                        "activate-forbidden")
                                .statusCode())
                .isEqualTo(403);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_log WHERE"
                                    + " correlation_id='activate-forbidden' AND"
                                    + " action='SECURITY_ACCESS_DENIED'",
                                Long.class))
                .isEqualTo(1);
    }

    @Test
    void defaultAuditFailureRollsBackCustomerAndConfiguration() {
        long id = user("CUSTOMER", "CUSTOMER");
        jdbc.execute(
                "ALTER TABLE banking.audit_log ADD CONSTRAINT default_audit_fault "
                        + "CHECK (action <> 'LIMIT_DEFAULT_PROVISIONED') NOT VALID");
        try {
            assertThatThrownBy(
                            () ->
                                    customers.create(
                                            id,
                                            "Rollback Synthetic",
                                            null,
                                            null,
                                            CustomerStatus.ACTIVE))
                    .isInstanceOf(RuntimeException.class);
        } finally {
            jdbc.execute("ALTER TABLE banking.audit_log DROP CONSTRAINT default_audit_fault");
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.customer WHERE user_id=?",
                                Long.class,
                                id))
                .isZero();
    }

    @Test
    void activationAuditFailureRollsBackBothStatusAndDefault() throws Exception {
        long id =
                customers
                        .create(
                                user("CUSTOMER", "CUSTOMER"),
                                "Activation Rollback",
                                null,
                                null,
                                CustomerStatus.INACTIVE)
                        .getCustomerId();
        String admin = session(user("STAFF", "ADMIN"));
        jdbc.execute(
                "ALTER TABLE banking.audit_log ADD CONSTRAINT activation_audit_fault "
                        + "CHECK (action <> 'CUSTOMER_STATUS_CHANGED') NOT VALID");
        try {
            assertThat(
                            request(
                                            "POST",
                                            "/admin/customers/" + id + "/activate",
                                            admin,
                                            null,
                                            "activation-rollback")
                                    .statusCode())
                    .isEqualTo(500);
        } finally {
            jdbc.execute("ALTER TABLE banking.audit_log DROP CONSTRAINT activation_audit_fault");
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT status FROM banking.customer WHERE customer_id=?",
                                String.class,
                                id))
                .isEqualTo("INACTIVE");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.limit_config WHERE customer_id=?",
                                Long.class,
                                id))
                .isZero();
    }

    @Test
    void concurrentProvisioningCreatesOnePolicyRowAndOneC2() throws Exception {
        long id = rawCustomer();
        var barrier = new CyclicBarrier(3);
        ExecutorService pool = Executors.newFixedThreadPool(3);
        try {
            var futures = new ArrayList<Future<Boolean>>();
            for (int index = 0; index < 3; index++)
                futures.add(
                        pool.submit(
                                () -> {
                                    barrier.await();
                                    return new TransactionTemplate(manager)
                                            .execute(status -> provisioner.backfill(id));
                                }));
            int applied = 0;
            for (var future : futures) if (future.get(20, TimeUnit.SECONDS)) applied++;
            assertThat(applied).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
        long config =
                jdbc.queryForObject(
                        "SELECT limit_id FROM banking.limit_config WHERE customer_id=?",
                        Long.class,
                        id);
        assertThat(audits("LIMIT_DEFAULT_PROVISIONED", Long.toString(config))).isEqualTo(1);
        var preview = backfill.run(id - 1, 1, true);
        assertThat(preview.customerIds()).doesNotContain(Long.toString(id));
    }

    @Test
    void previewDoesNotWriteAndApplyDoesNotOverwriteHistory() {
        long id = rawCustomer();
        var preview = backfill.run(id - 1, 1, true);
        assertThat(preview.customerIds()).containsExactly(Long.toString(id));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.limit_config WHERE customer_id=?",
                                Long.class,
                                id))
                .isZero();
        assertThat(backfill.run(id - 1, 1, false).applied()).isEqualTo(1);
        long original =
                jdbc.queryForObject(
                        "SELECT limit_id FROM banking.limit_config WHERE customer_id=?",
                        Long.class,
                        id);
        Boolean repeated =
                new TransactionTemplate(manager).execute(status -> provisioner.backfill(id));
        assertThat(repeated).isFalse();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT limit_id FROM banking.limit_config WHERE customer_id=?",
                                Long.class,
                                id))
                .isEqualTo(original);
    }

    private long rawCustomer() {
        return jdbc.queryForObject(
                "INSERT INTO banking.customer(user_id,full_name_enc,status) VALUES (?,?,'ACTIVE')"
                    + " RETURNING customer_id",
                Long.class,
                user("CUSTOMER", "CUSTOMER"),
                new byte[] {1, 2, 3});
    }

    private long user(String type, String role) {
        long id =
                jdbc.queryForObject(
                        "INSERT INTO banking.app_user(username,password_hash,user_type,status) "
                                + "VALUES (?,'synthetic',?,'ACTIVE') RETURNING user_id",
                        Long.class,
                        "default-" + UUID.randomUUID(),
                        type);
        jdbc.update(
                "INSERT INTO banking.user_role(user_id,role_id) SELECT ?,role_id FROM banking.role"
                    + " WHERE role_code=?",
                id,
                role);
        return id;
    }

    private String session(long user) {
        String token = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO"
                    + " banking.session(session_token_hash,csrf_token_hash,user_id,idle_expires_at,absolute_expires_at)"
                    + " VALUES (?, ?, ?, now()+interval '20 minutes',now()+interval '1 hour')",
                HmacService.sha256Hex(token),
                "a".repeat(64),
                user);
        return token;
    }

    private long account(long customer, String number) {
        var value = numbers.protect(number);
        return jdbc.queryForObject(
                "INSERT INTO"
                    + " banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4,status,available_balance,ledger_balance)"
                    + " VALUES (?,?,?,?,'ACTIVE',50000000,50000000) RETURNING account_id",
                Long.class,
                customer,
                value.encrypted(),
                value.blindIndex(),
                value.accountNumberLast4());
    }

    private long audits(String action, String entity) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM banking.audit_log WHERE action=? AND entity_id=?",
                Long.class,
                action,
                entity);
    }

    private HttpResponse<String> request(
            String method, String path, String token, String body, String trace) throws Exception {
        return HTTP.send(
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                        .header("Authorization", "Bearer " + token)
                        .header("Content-Type", "application/json")
                        .header("X-Correlation-ID", trace)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .method(
                                method,
                                body == null
                                        ? HttpRequest.BodyPublishers.noBody()
                                        : HttpRequest.BodyPublishers.ofString(body))
                        .build(),
                HttpResponse.BodyHandlers.ofString());
    }
}

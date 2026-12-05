package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.simulatedbank.banking.common.crypto.*;
import com.simulatedbank.banking.customer.application.CustomerPiiService;
import com.simulatedbank.banking.customer.domain.CustomerStatus;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.*;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;

import java.net.URI;
import java.net.http.*;
import java.util.*;
import java.util.concurrent.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
class AccountStatusLifecyclePostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> db =
            new PostgreSQLContainer<>("postgres:16-alpine").withInitScript("audit/init-roles.sql");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", db::getJdbcUrl);
        r.add("spring.datasource.username", () -> "banking_app");
        r.add("spring.datasource.password", () -> "test_app");
        r.add("spring.flyway.url", db::getJdbcUrl);
        r.add("spring.flyway.user", () -> "banking_migrator");
        r.add("spring.flyway.password", () -> "test_migrator");
        r.add("spring.flyway.schemas", () -> "banking");
        r.add("spring.flyway.default-schema", () -> "banking");
        r.add("app.security.rate-limit.step-up-per-user-per-5-minutes", () -> "10000");
    }

    static final Map<String, String> otp = new ConcurrentHashMap<>();

    @org.springframework.boot.test.context.TestConfiguration
    static class Transport {
        @org.springframework.context.annotation.Bean
        com.simulatedbank.banking.notification.api.OtpGateway gateway() {
            return (ref, recipient, channel, secret, expiry, trace) -> {
                otp.put(ref, new String(secret));
                return new com.simulatedbank.banking.notification.api.OtpGateway.Result(
                        com.simulatedbank.banking.notification.api.OtpGateway.Outcome.ACCEPTED,
                        com.simulatedbank.banking.notification.api.OtpGateway.Failure.NONE);
            };
        }
    }

    @LocalServerPort int port;
    @Autowired CustomerPiiService profiles;
    @Autowired PiiCryptoService crypto;
    JdbcTemplate jdbc;
    static final ObjectMapper JSON = new ObjectMapper();
    static final HttpClient HTTP = HttpClient.newHttpClient();

    record Actor(long user, String token, String csrf) {
        public String toString() {
            return "Actor[redacted]";
        }
    }

    @BeforeEach
    void connection() {
        jdbc =
                new JdbcTemplate(
                        new org.springframework.jdbc.datasource.DriverManagerDataSource(
                                db.getJdbcUrl(), db.getUsername(), db.getPassword()));
    }

    Actor actor(String role, boolean checker) {
        long id =
                jdbc.queryForObject(
                        "INSERT INTO banking.app_user(username,password_hash,user_type,status)"
                                + " VALUES (?,'synthetic',?,'ACTIVE') RETURNING user_id",
                        Long.class,
                        "status-" + UUID.randomUUID(),
                        role.equals("CUSTOMER") ? "CUSTOMER" : "STAFF");
        jdbc.update(
                "INSERT INTO banking.user_role(user_id,role_id) SELECT ?,role_id FROM banking.role"
                        + " WHERE role_code=?",
                id,
                role);
        if (checker)
            jdbc.update(
                    "INSERT INTO banking.user_privilege(user_id,privilege_code,status) VALUES"
                            + " (?,'CHECKER','ACTIVE')",
                    id);
        String token = UUID.randomUUID().toString(), csrf = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO"
                    + " banking.session(session_token_hash,csrf_token_hash,user_id,idle_expires_at,absolute_expires_at)"
                    + " VALUES (?,?,?,now()+interval '20 minutes',now()+interval '1 hour')",
                HmacService.sha256Hex(token),
                HmacService.sha256Hex(csrf),
                id);
        return new Actor(id, token, csrf);
    }

    long account(String balance) {
        var owner = actor("CUSTOMER", false);
        long cid =
                profiles.create(
                                owner.user(),
                                "Synthetic Owner",
                                null,
                                null,
                                CustomerStatus.INACTIVE)
                        .getCustomerId();
        String number = "777" + String.format("%017d", owner.user());
        return jdbc.queryForObject(
                "INSERT INTO"
                    + " banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4,available_balance,ledger_balance)"
                    + " VALUES (?,?,?,?,?::numeric,?::numeric) RETURNING account_id",
                Long.class,
                cid,
                crypto.encrypt(number),
                HmacService.sha256Hex(number),
                number.substring(number.length() - 4),
                balance,
                balance);
    }

    HttpResponse<String> call(
            Actor actor, String path, Object body, String key, String proof, boolean csrf)
            throws Exception {
        var r =
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                        .header("Content-Type", "application/json");
        if (actor != null) {
            r.header("Cookie", "DB_SESSION=" + actor.token());
            if (csrf) r.header("X-CSRF-Token", actor.csrf());
        }
        if (key != null) r.header("Idempotency-Key", key);
        if (proof != null) r.header("X-Step-Up-Challenge", proof);
        return HTTP.send(
                r.POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    String verify(Actor a, HttpResponse<String> challenge) throws Exception {
        assertThat(challenge.statusCode()).as("challenge status").isEqualTo(428);
        String id = JSON.readTree(challenge.body()).path("challenge").path("challengeId").asText();
        assertThat(otp.get(id)).isNotNull();
        assertThat(
                        call(
                                        a,
                                        "/auth/step-up/verify",
                                        Map.of(
                                                "challengeId",
                                                id,
                                                "method",
                                                "OTP",
                                                "otp",
                                                otp.get(id)),
                                        null,
                                        null,
                                        true)
                                .statusCode())
                .isEqualTo(200);
        return id;
    }

    String path(long account) {
        return "/admin/accounts/" + account + "/status";
    }

    Map<String, String> body(String status) {
        return Map.of("status", status, "reasonCode", "OPERATIONS");
    }

    long propose(Actor maker, long account, String status) throws Exception {
        String key = UUID.randomUUID().toString();
        long before =
                jdbc.queryForObject(
                        "SELECT count(*) FROM banking.approval_request WHERE maker_id=?",
                        Long.class,
                        maker.user());
        var challenge = call(maker, path(account), body(status), key, null, true);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.approval_request WHERE maker_id=?",
                                Long.class,
                                maker.user()))
                .isEqualTo(before);
        String proof = verify(maker, challenge);
        var result = call(maker, path(account), body(status), key, proof, true);
        assertThat(result.statusCode()).isEqualTo(201);
        assertThat(result.body()).doesNotContain("expectedVersion");
        assertThat(JSON.readTree(call(maker, path(account), body(status), key, proof, true).body()))
                .isEqualTo(JSON.readTree(result.body()));
        assertThat(
                        call(
                                        maker,
                                        path(account),
                                        body(status.equals("ACTIVE") ? "LOCKED" : "ACTIVE"),
                                        key,
                                        proof,
                                        true)
                                .statusCode())
                .isEqualTo(409);
        return JSON.readTree(result.body()).path("approvalId").asLong();
    }

    HttpResponse<String> decide(
            Actor checker, long approval, String decision, String key, String proof)
            throws Exception {
        return call(
                checker,
                "/admin/account-status/" + approval + "/approve",
                Map.of("decision", decision),
                key,
                proof,
                true);
    }

    void approve(Actor checker, long approval) throws Exception {
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, approval, "APPROVE", key, null));
        var result = decide(checker, approval, "APPROVE", key, proof);
        assertThat(result.statusCode()).isEqualTo(200);
        assertThat(JSON.readTree(result.body()).path("status").asText()).isEqualTo("APPLIED");
        assertThat(JSON.readTree(decide(checker, approval, "APPROVE", key, proof).body()))
                .isEqualTo(JSON.readTree(result.body()));
    }

    String status(long id) {
        return jdbc.queryForObject(
                "SELECT status FROM banking.account WHERE account_id=?", String.class, id);
    }

    long version(long id) {
        return jdbc.queryForObject(
                "SELECT status_version FROM banking.account WHERE account_id=?", Long.class, id);
    }

    @Test
    void independentCheckerAppliesLockUnlockCloseWithExactlyOneC2PerChange() throws Exception {
        var maker = actor("OPERATIONS", false);
        var checker = actor("ADMIN", true);
        long id = account("0");
        for (String target : List.of("LOCKED", "ACTIVE", "CLOSED")) {
            long approval = propose(maker, id, target);
            assertThat(
                            decide(maker, approval, "APPROVE", UUID.randomUUID().toString(), null)
                                    .statusCode())
                    .isEqualTo(403);
            approve(checker, approval);
            assertThat(status(id)).isEqualTo(target);
        }
        assertThat(version(id)).isEqualTo(3);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT closed_at IS NOT NULL FROM banking.account WHERE"
                                        + " account_id=?",
                                Boolean.class,
                                id))
                .isTrue();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='ACCOUNT_STATUS_CHANGED' AND entity_id=?",
                                Long.class,
                                Long.toString(id)))
                .isEqualTo(3);
        assertThat(
                        call(
                                        maker,
                                        path(id),
                                        body("ACTIVE"),
                                        UUID.randomUUID().toString(),
                                        null,
                                        true)
                                .statusCode())
                .isEqualTo(409);
    }

    @Test
    void noOpAndFundedCloseRejectedButFundedLockPreservesMoney() throws Exception {
        var maker = actor("ADMIN", false);
        var checker = actor("OPERATIONS", true);
        long id = account("123.45");
        assertThat(
                        call(
                                        maker,
                                        path(id),
                                        body("ACTIVE"),
                                        UUID.randomUUID().toString(),
                                        null,
                                        true)
                                .statusCode())
                .isEqualTo(409);
        long close = propose(maker, id, "CLOSED");
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, close, "APPROVE", key, null));
        assertThat(decide(checker, close, "APPROVE", key, proof).statusCode()).isEqualTo(409);
        assertThat(status(id)).isEqualTo("ACTIVE");
        assertThat(version(id)).isZero();
        approve(checker, propose(maker, id, "LOCKED"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT available_balance::text FROM banking.account WHERE"
                                        + " account_id=?",
                                String.class,
                                id))
                .isEqualTo("123.45");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT status FROM banking.approval_request WHERE approval_id=?",
                                String.class,
                                close))
                .isEqualTo("PENDING");
    }

    @Test
    void zeroAvailableBalanceDoesNotPermitClosureWithRemainingLedgerBalance() throws Exception {
        var maker = actor("OPERATIONS", false);
        var checker = actor("ADMIN", true);
        long id = account("0");
        // A DB-permitted boundary fixture; closure must check both balances, not only spendable
        // money.
        jdbc.update("UPDATE banking.account SET ledger_balance=50 WHERE account_id=?", id);
        long approval = propose(maker, id, "CLOSED");
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, approval, "APPROVE", key, null));
        assertThat(decide(checker, approval, "APPROVE", key, proof).statusCode()).isEqualTo(409);
        assertThat(status(id)).isEqualTo("ACTIVE");
        assertThat(version(id)).isZero();
    }

    @Test
    void staleAndAbaSnapshotsCannotApply() throws Exception {
        var maker = actor("ADMIN", false);
        var checker = actor("ADMIN", true);
        long id = account("0");
        long stale = propose(maker, id, "CLOSED");
        approve(checker, propose(maker, id, "LOCKED"));
        approve(checker, propose(maker, id, "ACTIVE"));
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, stale, "APPROVE", key, null));
        assertThat(decide(checker, stale, "APPROVE", key, proof).statusCode()).isEqualTo(409);
        assertThat(status(id)).isEqualTo("ACTIVE");
        assertThat(version(id)).isEqualTo(2);
    }

    @Test
    void auditFailureRollsBackProofApprovalStatusAndIdempotencyThenSameProofRetries()
            throws Exception {
        var maker = actor("OPERATIONS", false);
        var checker = actor("ADMIN", true);
        long id = account("0"), approval = propose(maker, id, "LOCKED");
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, approval, "APPROVE", key, null));
        jdbc.execute(
                "ALTER TABLE banking.audit_log ADD CONSTRAINT status_audit_fault"
                        + " CHECK(action<>'ACCOUNT_STATUS_CHANGED') NOT VALID");
        try {
            var failed = decide(checker, approval, "APPROVE", key, proof);
            assertThat(failed.statusCode()).isEqualTo(500);
            assertThat(JSON.readTree(failed.body()).path("code").asText())
                    .isEqualTo("AUDIT_WRITE_FAILED");
            assertThat(status(id)).isEqualTo("ACTIVE");
            assertThat(version(id)).isZero();
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM banking.admin_approval_attempt WHERE"
                                        + " approval_id=? AND request_type='ACCOUNT_STATUS_CHANGE'"
                                        + " AND outcome='AUDIT_FAILURE' AND"
                                        + " error_code='AUDIT_WRITE_FAILED'",
                                    Long.class,
                                    approval))
                    .isEqualTo(1);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT status FROM banking.approval_request WHERE"
                                            + " approval_id=?",
                                    String.class,
                                    approval))
                    .isEqualTo("PENDING");
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT status FROM banking.auth_challenge WHERE"
                                            + " challenge_ref=?::uuid AND consumed_at IS NULL",
                                    String.class,
                                    proof))
                    .isEqualTo("VERIFIED");
        } finally {
            jdbc.execute("ALTER TABLE banking.audit_log DROP CONSTRAINT status_audit_fault");
        }
        assertThat(decide(checker, approval, "APPROVE", key, proof).statusCode()).isEqualTo(200);
        assertThat(version(id)).isEqualTo(1);
    }

    @Test
    void rejectionAndMakerCheckerRoleCsrfBoundaries() throws Exception {
        var maker = actor("ADMIN", true);
        var checker = actor("OPERATIONS", true);
        long id = account("0");
        long approval = propose(maker, id, "LOCKED");
        assertThat(
                        decide(maker, approval, "APPROVE", UUID.randomUUID().toString(), null)
                                .statusCode())
                .isEqualTo(409);
        for (String role : List.of("CUSTOMER", "AUDITOR")) {
            var denied = actor(role, true);
            assertThat(
                            call(
                                            denied,
                                            path(id),
                                            body("LOCKED"),
                                            UUID.randomUUID().toString(),
                                            null,
                                            true)
                                    .statusCode())
                    .isEqualTo(403);
            assertThat(
                            decide(denied, approval, "APPROVE", UUID.randomUUID().toString(), null)
                                    .statusCode())
                    .isEqualTo(403);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='SECURITY_ACCESS_DENIED' AND actor_user_id=?",
                                    Long.class,
                                    denied.user()))
                    .isEqualTo(2);
        }
        assertThat(
                        call(
                                        maker,
                                        path(id),
                                        body("LOCKED"),
                                        UUID.randomUUID().toString(),
                                        null,
                                        false)
                                .statusCode())
                .isEqualTo(403);
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, approval, "REJECT", key, null));
        assertThat(decide(checker, approval, "REJECT", key, proof).statusCode()).isEqualTo(200);
        assertThat(status(id)).isEqualTo("ACTIVE");
        assertThat(version(id)).isZero();
    }

    @Test
    void balanceChangeWhileDecisionWaitsOnSameMoneyRowPreventsClosure() throws Exception {
        var maker = actor("ADMIN", false);
        var checker = actor("OPERATIONS", true);
        long id = account("0"), approval = propose(maker, id, "CLOSED");
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, approval, "APPROVE", key, null));
        try (var c =
                        java.sql.DriverManager.getConnection(
                                db.getJdbcUrl(), db.getUsername(), db.getPassword());
                var statement =
                        c.prepareStatement(
                                "UPDATE banking.account SET available_balance=50,ledger_balance=50"
                                        + " WHERE account_id=?")) {
            c.setAutoCommit(false);
            statement.setLong(1, id);
            assertThat(statement.executeUpdate()).isEqualTo(1);
            var future =
                    CompletableFuture.supplyAsync(
                            () -> {
                                try {
                                    return decide(checker, approval, "APPROVE", key, proof);
                                } catch (Exception e) {
                                    throw new CompletionException(e);
                                }
                            });
            // Verify a PostgreSQL lock wait, not a timing assumption.
            long until = System.nanoTime() + TimeUnit.SECONDS.toNanos(2);
            boolean blocked = false;
            while (System.nanoTime() < until) {
                blocked =
                        jdbc.queryForObject(
                                "SELECT EXISTS(SELECT FROM pg_stat_activity WHERE"
                                    + " usename='banking_app' AND wait_event_type='Lock' AND query"
                                    + " LIKE '%status_version%' AND query LIKE '%FOR UPDATE%')",
                                Boolean.class);
                if (blocked) break;
                Thread.sleep(10);
            }
            assertThat(blocked).isTrue();
            assertThat(future.isDone()).isFalse();
            c.commit();
            assertThat(future.get(5, TimeUnit.SECONDS).statusCode()).isEqualTo(409);
            assertThat(status(id)).isEqualTo("ACTIVE");
            assertThat(version(id)).isZero();
        }
    }
}

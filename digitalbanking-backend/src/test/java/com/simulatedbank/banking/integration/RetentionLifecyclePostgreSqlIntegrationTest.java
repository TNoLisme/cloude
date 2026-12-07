package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;

import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.*;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;

import java.net.URI;
import java.net.http.*;
import java.util.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
class RetentionLifecyclePostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> db =
            PostgreSqlIntegrationTestSupport.newContainer("retention_lifecycle");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) {
        PostgreSqlIntegrationTestSupport.registerSpringProperties(r, db);
        r.add("app.audit.retention.archive.enabled", () -> "true");
        r.add("app.audit.retention.archive.directory", () -> directory.toString());
        r.add("app.audit.retention.archive.encryption-key", () -> encryption);
        r.add("app.audit.retention.archive.signing-key", () -> signing);
        r.add("app.audit.retention.archive.encryption-key-id", () -> "qa-enc");
        r.add("app.audit.retention.archive.signing-key-id", () -> "qa-sign");
        r.add("app.security.rate-limit.step-up-per-user-per-5-minutes", () -> "10000");
    }

    @LocalServerPort int port;
    JdbcTemplate jdbc;
    static final java.nio.file.Path directory = directory();
    static final String encryption = key(), signing = key();

    static String key() {
        byte[] b = new byte[32];
        new java.security.SecureRandom().nextBytes(b);
        return Base64.getEncoder().encodeToString(b);
    }

    static java.nio.file.Path directory() {
        try {
            var p = java.nio.file.Files.createTempDirectory("cloude-retention-test-").toRealPath();
            java.nio.file.Files.setPosixFilePermissions(
                    p, java.nio.file.attribute.PosixFilePermissions.fromString("rwx------"));
            return p;
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    static final Map<String, String> otp = new java.util.concurrent.ConcurrentHashMap<>();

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

    @org.springframework.beans.factory.annotation.Autowired
    com.simulatedbank.banking.audit.application.RetentionArchiveService archive;

    @org.springframework.beans.factory.annotation.Autowired
    com.simulatedbank.banking.audit.api.AuditModuleApi audit;

    @org.springframework.beans.factory.annotation.Autowired
    org.springframework.transaction.PlatformTransactionManager manager;

    static final ObjectMapper JSON = new ObjectMapper();
    static final HttpClient HTTP = HttpClient.newHttpClient();

    record Owner(long user, String token) {}

    @BeforeEach
    void connection() {
        jdbc =
                new JdbcTemplate(
                        new org.springframework.jdbc.datasource.DriverManagerDataSource(
                                db.getJdbcUrl(), db.getUsername(), db.getPassword()));
    }

    Owner owner() {
        long id =
                jdbc.queryForObject(
                        "INSERT INTO banking.app_user(username,password_hash,user_type,status)"
                                + " VALUES (?,'synthetic','STAFF','ACTIVE') RETURNING user_id",
                        Long.class,
                        "trust-" + UUID.randomUUID());
        jdbc.update(
                "INSERT INTO banking.user_role(user_id,role_id) SELECT ?,role_id FROM banking.role"
                        + " WHERE role_code='ADMIN'",
                id);
        jdbc.update(
                "INSERT INTO banking.user_privilege(user_id,privilege_code,status) VALUES"
                        + " (?,'CHECKER','ACTIVE')",
                id);
        String token = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO"
                    + " banking.session(session_token_hash,csrf_token_hash,user_id,idle_expires_at,absolute_expires_at)"
                    + " VALUES (?,?,?,now()+interval '20 minutes',now()+interval '1 hour')",
                HmacService.sha256Hex(token),
                "a".repeat(64),
                id);
        return new Owner(id, token);
    }

    HttpResponse<String> call(Owner owner, String path, Object body, String key, String challenge)
            throws Exception {
        var request =
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                        .header("Authorization", "Bearer " + owner.token())
                        .header("Content-Type", "application/json");
        if (key != null) request.header("Idempotency-Key", key);
        if (challenge != null) request.header("X-Step-Up-Challenge", challenge);
        return HTTP.send(
                request.POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)))
                        .build(),
                HttpResponse.BodyHandlers.ofString());
    }

    String verify(Owner owner, HttpResponse<String> response) throws Exception {
        assertThat(response.statusCode()).isEqualTo(428);
        String id = JSON.readTree(response.body()).path("challenge").path("challengeId").asText();
        assertThat(otp.get(id)).isNotNull();
        var verified =
                call(
                        owner,
                        "/auth/step-up/verify",
                        Map.of("challengeId", id, "method", "OTP", "otp", otp.get(id)),
                        null,
                        null);
        assertThat(verified.statusCode()).isEqualTo(200);
        return id;
    }

    Map<String, String> placeBody() {
        return Map.of(
                "operation",
                "PLACE",
                "scopeType",
                "DATA_SCOPE",
                "scopeId",
                "ALL",
                "reasonCode",
                "INVESTIGATION");
    }

    long propose(Owner owner, Map<String, String> body) throws Exception {
        String key = UUID.randomUUID().toString();
        String id = verify(owner, call(owner, "/admin/retention/holds", body, key, null));
        var result = call(owner, "/admin/retention/holds", body, key, id);
        assertThat(result.statusCode()).isEqualTo(201);
        assertThat(call(owner, "/admin/retention/holds", body, key, id).statusCode())
                .isEqualTo(201);
        return JSON.readTree(result.body()).path("approvalId").asLong();
    }

    HttpResponse<String> decide(Owner checker, long approval, String proof, String key)
            throws Exception {
        return call(
                checker,
                "/admin/retention/holds/" + approval + "/approve",
                Map.of("decision", "APPROVE"),
                key,
                proof);
    }

    void approve(Owner checker, long approval) throws Exception {
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, approval, null, key));
        assertThat(decide(checker, approval, proof, key).statusCode()).isEqualTo(200);
    }

    @Test
    void makerCannotApproveAndIndependentCheckerPlacesAndReleasesWithC2() throws Exception {
        var maker = owner();
        var checker = owner();
        long approval = propose(maker, placeBody());
        assertThat(decide(maker, approval, null, UUID.randomUUID().toString()).statusCode())
                .isEqualTo(409);
        approve(checker, approval);
        var hold =
                jdbc.queryForMap(
                        "SELECT * FROM banking.legal_hold WHERE placed_approval_id=?", approval);
        assertThat(hold.get("status")).isEqualTo("ACTIVE");
        String ref = hold.get("hold_ref").toString();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='LEGAL_HOLD_PLACED' AND entity_id=?",
                                Long.class,
                                ref))
                .isEqualTo(1);
        assertThatThrownBy(archive::archive)
                .isInstanceOf(com.simulatedbank.banking.common.error.BankingBusinessException.class)
                .extracting("code")
                .isEqualTo(com.simulatedbank.banking.common.error.ErrorCode.LEGAL_HOLD_ACTIVE);
        long release =
                propose(
                        maker,
                        Map.of(
                                "operation",
                                "RELEASE",
                                "holdId",
                                ref,
                                "scopeType",
                                "DATA_SCOPE",
                                "scopeId",
                                "ALL",
                                "reasonCode",
                                "INVESTIGATION"));
        approve(checker, release);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT status FROM banking.legal_hold WHERE hold_ref=?::uuid",
                                String.class,
                                ref))
                .isEqualTo("RELEASED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='LEGAL_HOLD_RELEASED' AND entity_id=?",
                                Long.class,
                                ref))
                .isEqualTo(1);
        assertThatThrownBy(
                        () ->
                                jdbc.update(
                                        "DELETE FROM banking.legal_hold WHERE hold_ref=?::uuid",
                                        ref))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    void holdAuditFailureRestoresProofAndApprovalAndNoHoldIsCreated() throws Exception {
        var maker = owner();
        var checker = owner();
        long approval = propose(maker, placeBody());
        String key = UUID.randomUUID().toString();
        String proof = verify(checker, decide(checker, approval, null, key));
        jdbc.execute(
                "ALTER TABLE banking.audit_log ADD CONSTRAINT hold_fault"
                        + " CHECK(action<>'LEGAL_HOLD_PLACED') NOT VALID");
        try {
            assertThat(decide(checker, approval, proof, key).statusCode()).isEqualTo(500);
        } finally {
            jdbc.execute("ALTER TABLE banking.audit_log DROP CONSTRAINT hold_fault");
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT status FROM banking.approval_request WHERE approval_id=?",
                                String.class,
                                approval))
                .isEqualTo("PENDING");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.legal_hold WHERE"
                                        + " placed_approval_id=?",
                                Long.class,
                                approval))
                .isZero();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT consumed_at IS NULL FROM banking.auth_challenge WHERE"
                                        + " challenge_ref=?::uuid",
                                Boolean.class,
                                proof))
                .isTrue();
        assertThat(decide(checker, approval, proof, key).statusCode()).isEqualTo(200);
    }

    @Test
    void archiveRetainsSourceAndTamperingIsDetected() throws Exception {
        // Serial test shares a disposable DB: explicitly release any ACTIVE hold through the same
        // approval workflow.
        for (var row :
                jdbc.queryForList(
                        "SELECT hold_ref,scope_type,scope_id,reason_code FROM banking.legal_hold"
                                + " WHERE status='ACTIVE'")) {
            long proposal =
                    propose(
                            owner(),
                            Map.of(
                                    "operation",
                                    "RELEASE",
                                    "holdId",
                                    row.get("hold_ref").toString(),
                                    "scopeType",
                                    row.get("scope_type").toString(),
                                    "scopeId",
                                    row.get("scope_id").toString(),
                                    "reasonCode",
                                    row.get("reason_code").toString()));
            approve(owner(), proposal);
        }
        var tx = new org.springframework.transaction.support.TransactionTemplate(manager);
        tx.executeWithoutResult(
                status ->
                        audit.recordInTransaction(
                                new com.simulatedbank.banking.audit.api.AuditEvent(
                                        com.simulatedbank.banking.audit.api.AuditAction
                                                .RETENTION_ARCHIVED,
                                        com.simulatedbank.banking.audit.api.AuditActorType.SYSTEM,
                                        null,
                                        "SYSTEM",
                                        "RETENTION_POLICY",
                                        "AUDIT_LOG",
                                        null,
                                        Map.of("dataClass", "AUDIT_LOG"),
                                        null,
                                        null,
                                        com.simulatedbank.banking.audit.api.AuditOutcome.SUCCESS,
                                        UUID.randomUUID().toString(),
                                        null,
                                        null,
                                        java.time.Instant.now())));
        // Privileged fixture only, on this disposable PostgreSQL. recorded_at is not part of the
        // canonical hash.
        jdbc.execute(
                "ALTER TABLE banking.audit_log DISABLE TRIGGER trg_audit_log_no_update_delete");
        try {
            jdbc.execute(
                    "UPDATE banking.audit_log SET recorded_at=clock_timestamp()-INTERVAL '4 years 1"
                            + " day'");
        } finally {
            jdbc.execute(
                    "ALTER TABLE banking.audit_log ENABLE TRIGGER trg_audit_log_no_update_delete");
        }
        long before = jdbc.queryForObject("SELECT count(*) FROM banking.audit_log", Long.class);
        var result = archive.archive();
        assertThat(result.status()).isEqualTo("ARCHIVED");
        archive.verify(result.archiveId());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.audit_log", Long.class))
                .isEqualTo(before + 1);
        assertThat(
                        new com.simulatedbank.banking.audit.adapter.out.AuditChainJdbcVerifier(jdbc)
                                .verify()
                                .status())
                .isEqualTo(
                        com.simulatedbank.banking.audit.verification.AuditChainVerifier.Status
                                .PASS);
        var file = directory.resolve(result.archiveId() + ".bin");
        byte[] bytes = java.nio.file.Files.readAllBytes(file);
        bytes[bytes.length - 1] ^= 1;
        java.nio.file.Files.write(file, bytes);
        assertThatThrownBy(() -> archive.verify(result.archiveId()))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> jdbc.execute("DELETE FROM banking.audit_archive_checkpoint"))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    void archiveAuditFailureRollsBackCheckpointAndLeavesSourceAndEvidenceIntact() throws Exception {
        for (var row :
                jdbc.queryForList(
                        "SELECT hold_ref,scope_type,scope_id,reason_code FROM banking.legal_hold"
                            + " WHERE status='ACTIVE'")) {
            long proposal =
                    propose(
                            owner(),
                            Map.of(
                                    "operation",
                                    "RELEASE",
                                    "holdId",
                                    row.get("hold_ref").toString(),
                                    "scopeType",
                                    row.get("scope_type").toString(),
                                    "scopeId",
                                    row.get("scope_id").toString(),
                                    "reasonCode",
                                    row.get("reason_code").toString()));
            approve(owner(), proposal);
        }
        var tx = new org.springframework.transaction.support.TransactionTemplate(manager);
        tx.executeWithoutResult(
                status ->
                        audit.recordInTransaction(
                                new com.simulatedbank.banking.audit.api.AuditEvent(
                                        com.simulatedbank.banking.audit.api.AuditAction
                                                .RETENTION_ARCHIVED,
                                        com.simulatedbank.banking.audit.api.AuditActorType.SYSTEM,
                                        null,
                                        "SYSTEM",
                                        "RETENTION_POLICY",
                                        "AUDIT_LOG",
                                        null,
                                        Map.of("dataClass", "AUDIT_LOG"),
                                        null,
                                        null,
                                        com.simulatedbank.banking.audit.api.AuditOutcome.SUCCESS,
                                        UUID.randomUUID().toString(),
                                        null,
                                        null,
                                        java.time.Instant.now())));
        jdbc.execute(
                "ALTER TABLE banking.audit_log DISABLE TRIGGER trg_audit_log_no_update_delete");
        try {
            jdbc.execute(
                    "UPDATE banking.audit_log SET recorded_at=clock_timestamp()-INTERVAL '4 years 1"
                        + " day'");
        } finally {
            jdbc.execute(
                    "ALTER TABLE banking.audit_log ENABLE TRIGGER trg_audit_log_no_update_delete");
        }
        long checkpoints =
                jdbc.queryForObject(
                        "SELECT count(*) FROM banking.audit_archive_checkpoint", Long.class);
        long rows = jdbc.queryForObject("SELECT count(*) FROM banking.audit_log", Long.class);
        jdbc.execute(
                "ALTER TABLE banking.audit_log ADD CONSTRAINT archive_fault"
                    + " CHECK(action<>'RETENTION_ARCHIVED') NOT VALID");
        try {
            assertThatThrownBy(archive::archive).isInstanceOf(RuntimeException.class);
        } finally {
            jdbc.execute("ALTER TABLE banking.audit_log DROP CONSTRAINT archive_fault");
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_archive_checkpoint",
                                Long.class))
                .isEqualTo(checkpoints);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.audit_log", Long.class))
                .isEqualTo(rows);
        assertThat(archive.archive().status()).isEqualTo("ARCHIVED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_archive_checkpoint",
                                Long.class))
                .isEqualTo(checkpoints + 1);
    }
}

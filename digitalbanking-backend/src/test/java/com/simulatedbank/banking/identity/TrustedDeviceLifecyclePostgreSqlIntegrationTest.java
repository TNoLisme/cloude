package com.simulatedbank.banking.identity;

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
class TrustedDeviceLifecyclePostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> db =
            PostgreSqlIntegrationTestSupport.newContainer("trusted_devices");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) {
        PostgreSqlIntegrationTestSupport.registerSpringProperties(r, db);
        r.add("app.identity.fido.enabled", () -> "true");
        r.add("app.identity.fido.rp-id", () -> "bank.example.com");
        r.add("app.identity.fido.allowed-origins", () -> "https://bank.example.com");
    }

    @LocalServerPort int port;
    JdbcTemplate jdbc;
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

    HttpResponse<String> call(Owner owner, String path, Object body) throws Exception {
        return HTTP.send(
                HttpRequest.newBuilder(
                                URI.create("http://127.0.0.1:" + port + "/api/v1/auth" + path))
                        .header("Authorization", "Bearer " + owner.token())
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)))
                        .build(),
                HttpResponse.BodyHandlers.ofString());
    }

    JsonNode begin(Owner o) throws Exception {
        var r =
                call(
                        o,
                        "/devices/registration/options",
                        Map.of("deviceName", "Synthetic authenticator"));
        assertThat(r.statusCode()).isEqualTo(200);
        return JSON.readTree(r.body());
    }

    Map<String, String> proof(JsonNode begun, FidoTestAuthenticator a, String origin, boolean uv)
            throws Exception {
        String challenge =
                JSON.readTree(begun.path("publicKeyOptions").asText())
                        .path("publicKey")
                        .path("challenge")
                        .asText();
        return Map.of(
                "registrationId",
                begun.path("registrationId").asText(),
                "credentialJson",
                a.register(challenge, "bank.example.com", origin, uv));
    }

    @Test
    void realAttestationEnrollsOnceAndOwnerRevocationInvalidatesBoundSessions() throws Exception {
        var o = owner();
        var a = FidoTestAuthenticator.create();
        var b = begin(o);
        var p = proof(b, a, "https://bank.example.com", true);
        var result = call(o, "/devices/registration/verify", p);
        assertThat(result.statusCode()).isEqualTo(200);
        String ref = JSON.readTree(result.body()).path("deviceRef").asText();
        assertThat(call(o, "/devices/registration/verify", p).statusCode()).isEqualTo(403);
        var row = jdbc.queryForMap("SELECT * FROM banking.device WHERE device_ref=?::uuid", ref);
        assertThat(row.get("trusted")).isEqualTo(true);
        assertThat(row.get("passcode_hash")).isNull();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='AUTH_DEVICE_REGISTERED' AND actor_user_id=?",
                                Long.class,
                                o.user()))
                .isEqualTo(1);
        jdbc.update(
                "INSERT INTO"
                    + " banking.session(session_token_hash,csrf_token_hash,user_id,device_id,idle_expires_at,absolute_expires_at)"
                    + " VALUES (?,?,?, ?,now()+interval '20 minutes',now()+interval '1 hour')",
                HmacService.sha256Hex(UUID.randomUUID().toString()),
                "b".repeat(64),
                o.user(),
                row.get("device_id"));
        assertThat(call(owner(), "/devices/" + ref + "/revoke", Map.of()).statusCode())
                .isEqualTo(403);
        assertThat(call(o, "/devices/" + ref + "/revoke", Map.of()).statusCode()).isEqualTo(204);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.session WHERE device_id=? AND"
                                        + " status='ACTIVE'",
                                Long.class,
                                row.get("device_id")))
                .isZero();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='AUTH_DEVICE_REVOKED' AND entity_id=?",
                                Long.class,
                                ref))
                .isEqualTo(1);
    }

    @Test
    void wrongOwnerOriginMissingUvAndExpiredCeremoniesFailClosed() throws Exception {
        var o = owner();
        var b = begin(o);
        var a = FidoTestAuthenticator.create();
        assertThat(
                        call(
                                        owner(),
                                        "/devices/registration/verify",
                                        proof(b, a, "https://bank.example.com", true))
                                .statusCode())
                .isEqualTo(403);
        assertThat(
                        call(
                                        o,
                                        "/devices/registration/verify",
                                        proof(b, a, "https://evil.example", true))
                                .statusCode())
                .isEqualTo(403);
        assertThat(
                        call(
                                        o,
                                        "/devices/registration/verify",
                                        proof(b, a, "https://bank.example.com", false))
                                .statusCode())
                .isEqualTo(403);
        jdbc.update(
                "UPDATE banking.device_registration SET expires_at=now()-interval '1 second' WHERE"
                        + " registration_id=?::uuid",
                b.path("registrationId").asText());
        assertThat(
                        call(
                                        o,
                                        "/devices/registration/verify",
                                        proof(b, a, "https://bank.example.com", true))
                                .statusCode())
                .isEqualTo(403);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.device WHERE user_id=?",
                                Long.class,
                                o.user()))
                .isZero();
    }

    @Test
    void recentMfaIsRequiredAndAuditFailureRollsBackCredentialAndConsumption() throws Exception {
        var o = owner();
        var b = begin(o);
        var p = proof(b, FidoTestAuthenticator.create(), "https://bank.example.com", true);
        jdbc.execute(
                "ALTER TABLE banking.audit_log ADD CONSTRAINT trust_fault"
                        + " CHECK(action<>'AUTH_DEVICE_REGISTERED') NOT VALID");
        try {
            assertThat(call(o, "/devices/registration/verify", p).statusCode()).isEqualTo(500);
        } finally {
            jdbc.execute("ALTER TABLE banking.audit_log DROP CONSTRAINT trust_fault");
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT consumed_at IS NULL FROM banking.device_registration WHERE"
                                        + " registration_id=?::uuid",
                                Boolean.class,
                                b.path("registrationId").asText()))
                .isTrue();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.device WHERE user_id=?",
                                Long.class,
                                o.user()))
                .isZero();
        jdbc.update(
                "UPDATE banking.session SET created_at=now()-interval '6 minutes' WHERE user_id=?",
                o.user());
        var stale = call(o, "/devices/registration/options", Map.of("deviceName", "old"));
        assertThat(stale.statusCode()).isEqualTo(401);
        assertThat(JSON.readTree(stale.body()).path("code").asText())
                .isEqualTo("AUTH_REAUTH_REQUIRED");
    }

    @Test
    void anotherOwnerCannotReuseAnExistingCredentialId() throws Exception {
        var owner = owner();
        var authenticator = FidoTestAuthenticator.create();
        var begun = begin(owner);
        var registered =
                call(
                        owner,
                        "/devices/registration/verify",
                        proof(begun, authenticator, "https://bank.example.com", true));
        assertThat(registered.statusCode()).isEqualTo(200);
        var other = owner();
        var duplicate = begin(other);
        assertThat(
                        call(
                                        other,
                                        "/devices/registration/verify",
                                        proof(
                                                duplicate,
                                                authenticator,
                                                "https://bank.example.com",
                                                true))
                                .statusCode())
                .isEqualTo(403);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM banking.device WHERE user_id=?",
                                Long.class,
                                other.user()))
                .isZero();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT consumed_at IS NULL FROM banking.device_registration WHERE"
                                        + " registration_id=?::uuid",
                                Boolean.class,
                                duplicate.path("registrationId").asText()))
                .isTrue();
    }

    @Test
    void trustExpiryBlocksNewNativeLoginWithoutRevokingTheIndependentSession() throws Exception {
        var owner = owner();
        var begun = begin(owner);
        var registered =
                call(
                        owner,
                        "/devices/registration/verify",
                        proof(
                                begun,
                                FidoTestAuthenticator.create(),
                                "https://bank.example.com",
                                true));
        assertThat(registered.statusCode()).isEqualTo(200);
        String ref = JSON.readTree(registered.body()).path("deviceRef").asText();
        jdbc.update(
                "UPDATE banking.device SET trusted_until=clock_timestamp()-interval '1 second'"
                        + " WHERE device_ref=?::uuid",
                ref);
        String username =
                jdbc.queryForObject(
                        "SELECT username FROM banking.app_user WHERE user_id=?",
                        String.class,
                        owner.user());
        var rejected =
                call(owner, "/passcode/verify", Map.of("username", username, "deviceRef", ref));
        // Public FIDO login keeps the existing anti-enumeration contract for expired/unknown
        // devices.
        assertThat(rejected.statusCode()).isEqualTo(401);
        assertThat(JSON.readTree(rejected.body()).path("code").asText())
                .isEqualTo("AUTH_INVALID_CREDENTIALS");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT status FROM banking.session WHERE session_token_hash=?",
                                String.class,
                                HmacService.sha256Hex(owner.token())))
                .isEqualTo("ACTIVE");
    }

    @Test
    void activeTrustedCredentialsRemainVisibleBeyondHistoricalPage() throws Exception {
        var owner = owner();
        var begun = begin(owner);
        var response =
                call(
                        owner,
                        "/devices/registration/verify",
                        proof(
                                begun,
                                FidoTestAuthenticator.create(),
                                "https://bank.example.com",
                                true));
        assertThat(response.statusCode()).isEqualTo(200);
        String activeRef = JSON.readTree(response.body()).path("deviceRef").asText();
        // Synthetic history only; the active credential above was enrolled through the real
        // verifier.
        jdbc.update(
                "INSERT INTO"
                    + " banking.device(device_ref,user_id,device_name,device_fingerprint_hash,status)"
                    + " SELECT gen_random_uuid(),?,'Synthetic revoked"
                    + " history',md5(n::text)||md5(n::text),'REVOKED' FROM generate_series(1,100)"
                    + " n",
                owner.user());
        var listed =
                HTTP.send(
                        HttpRequest.newBuilder(
                                        URI.create(
                                                "http://127.0.0.1:"
                                                        + port
                                                        + "/api/v1/auth/devices"))
                                .header("Authorization", "Bearer " + owner.token())
                                .GET()
                                .build(),
                        HttpResponse.BodyHandlers.ofString());
        assertThat(listed.statusCode()).isEqualTo(200);
        var devices = JSON.readTree(listed.body());
        assertThat(devices.size()).isEqualTo(100);
        assertThat(devices.findValuesAsText("deviceRef")).contains(activeRef);
    }
}

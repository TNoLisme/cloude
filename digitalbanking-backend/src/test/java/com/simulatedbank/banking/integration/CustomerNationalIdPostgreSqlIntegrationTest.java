package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.common.crypto.PiiCryptoService;
import com.simulatedbank.banking.customer.application.CustomerPiiService;
import com.simulatedbank.banking.customer.domain.CustomerStatus;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.*;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.*;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;

import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
class CustomerNationalIdPostgreSqlIntegrationTest {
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
    }

    @LocalServerPort int port;
    @Autowired CustomerPiiService profiles;
    @Autowired PiiCryptoService crypto;
    JdbcTemplate jdbc;
    static final ObjectMapper JSON = new ObjectMapper();
    static final HttpClient HTTP = HttpClient.newHttpClient();

    record Actor(long user, long customer, String token, String csrf) {
        @Override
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

    Actor actor(String role) {
        boolean customer = role.equals("CUSTOMER");
        long id =
                jdbc.queryForObject(
                        "INSERT INTO banking.app_user(username,password_hash,user_type,status)"
                                + " VALUES (?,'synthetic',?,'ACTIVE') RETURNING user_id",
                        Long.class,
                        "nid-" + UUID.randomUUID(),
                        customer ? "CUSTOMER" : "STAFF");
        jdbc.update(
                "INSERT INTO banking.user_role(user_id,role_id) SELECT ?,role_id FROM banking.role"
                        + " WHERE role_code=?",
                id,
                role);
        long cid =
                customer
                        ? profiles.create(
                                        id, "Synthetic Person", null, null, CustomerStatus.INACTIVE)
                                .getCustomerId()
                        : 0;
        String token = UUID.randomUUID().toString(), csrf = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO"
                    + " banking.session(session_token_hash,csrf_token_hash,user_id,idle_expires_at,absolute_expires_at)"
                    + " VALUES (?,?,?,now()+interval '20 minutes',now()+interval '1 hour')",
                HmacService.sha256Hex(token),
                HmacService.sha256Hex(csrf),
                id);
        return new Actor(id, cid, token, csrf);
    }

    HttpResponse<String> call(Actor a, String method, Object body, boolean csrf, String correlation)
            throws Exception {
        var request =
                HttpRequest.newBuilder(
                                URI.create(
                                        "http://127.0.0.1:"
                                                + port
                                                + "/api/v1/customers/me/national-id"))
                        .header("Content-Type", "application/json")
                        .header("X-Correlation-ID", correlation);
        if (a != null) {
            request.header("Cookie", "DB_SESSION=" + a.token());
            if (csrf) request.header("X-CSRF-Token", a.csrf());
        }
        request.method(
                method,
                body == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
        return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> replace(Actor a, String value) throws Exception {
        return call(a, "POST", Map.of("nationalId", value), true, UUID.randomUUID().toString());
    }

    byte[] stored(Actor a) {
        return jdbc.queryForObject(
                "SELECT national_id_enc FROM banking.customer WHERE customer_id=?",
                byte[].class,
                a.customer());
    }

    static byte[] context(Actor a) {
        return ("CUSTOMER_NATIONAL_ID:v1:" + a.customer()).getBytes(StandardCharsets.UTF_8);
    }

    long audits(Actor a) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM banking.audit_log WHERE action='CUSTOMER_NATIONAL_ID_CHANGED'"
                        + " AND actor_user_id=?",
                Long.class,
                a.user());
    }

    @Test
    void realAppRoleEncryptsBeforePersistenceAndOnlyReturnsMaskedId(CapturedOutput output)
            throws Exception {
        var a = actor("CUSTOMER");
        String value = "777012345678";
        assertThat(
                        JSON.readTree(
                                        call(a, "GET", null, false, UUID.randomUUID().toString())
                                                .body())
                                .path("nationalIdMasked")
                                .isNull())
                .isTrue();
        var result = replace(a, value);
        assertThat(result.statusCode()).isEqualTo(200);
        assertThat(result.body()).isEqualTo("{\"nationalIdMasked\":\"********5678\"}");
        assertThat(result.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        byte[] blob = stored(a);
        assertThat(blob).hasSize(40).isNotEqualTo(value.getBytes(StandardCharsets.UTF_8));
        assertThat(crypto.decrypt(blob, context(a))).isEqualTo(value);
        assertThat(audits(a)).isEqualTo(1);
        assertThat(replace(a, value).statusCode()).isEqualTo(200);
        assertThat(stored(a)).isEqualTo(blob);
        assertThat(audits(a)).isEqualTo(1);
        String state =
                jdbc.queryForObject(
                        "SELECT after_state::text FROM banking.audit_log WHERE"
                                + " action='CUSTOMER_NATIONAL_ID_CHANGED' AND actor_user_id=?",
                        String.class,
                        a.user());
        assertThat(state).doesNotContain(value, "5678", "nationalId", a.token(), a.csrf());
        assertThat(output).doesNotContain(value, a.token(), a.csrf());
    }

    @Test
    void ownerBindingAndRoleCsrfValidationCannotBeOverridden() throws Exception {
        var a = actor("CUSTOMER");
        var b = actor("CUSTOMER");
        assertThat(replace(a, "777012345678").statusCode()).isEqualTo(200);
        assertThat(
                        JSON.readTree(
                                        call(b, "GET", null, false, UUID.randomUUID().toString())
                                                .body())
                                .path("nationalIdMasked")
                                .isNull())
                .isTrue();
        assertThat(
                        call(
                                        b,
                                        "POST",
                                        Map.of(
                                                "nationalId",
                                                "777012349999",
                                                "customerId",
                                                Long.toString(a.customer())),
                                        true,
                                        UUID.randomUUID().toString())
                                .statusCode())
                .isEqualTo(400);
        assertThat(
                        call(
                                        b,
                                        "POST",
                                        Map.of("nationalId", "777012349999"),
                                        false,
                                        UUID.randomUUID().toString())
                                .statusCode())
                .isEqualTo(403);
        for (String role : List.of("OPERATIONS", "ADMIN", "AUDITOR")) {
            var staff = actor(role);
            String correlation = UUID.randomUUID().toString();
            assertThat(
                            call(
                                            staff,
                                            "POST",
                                            Map.of("nationalId", "777012349999"),
                                            true,
                                            correlation)
                                    .statusCode())
                    .isEqualTo(403);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='SECURITY_ACCESS_DENIED' AND correlation_id=?",
                                    Long.class,
                                    correlation))
                    .isEqualTo(1);
        }
        assertThat(call(null, "GET", null, false, UUID.randomUUID().toString()).statusCode())
                .isEqualTo(401);
        assertThat(crypto.decrypt(stored(a), context(a))).isEqualTo("777012345678");
        assertThat(stored(b)).isNull();
    }

    @Test
    void invalidInputAndExpiredRecentAuthenticationLeaveNoMutation() throws Exception {
        var a = actor("CUSTOMER");
        for (String value : List.of("123", "abcdefghijkl", "7770123456789", "77701234567 "))
            assertThat(replace(a, value).statusCode()).isEqualTo(400);
        jdbc.update(
                "UPDATE banking.session SET created_at=clock_timestamp()-interval '6 minutes' WHERE"
                        + " user_id=?",
                a.user());
        var expired = replace(a, "777012345678");
        assertThat(expired.statusCode()).isEqualTo(401);
        assertThat(JSON.readTree(expired.body()).path("code").asText())
                .isEqualTo("AUTH_REAUTH_REQUIRED");
        assertThat(stored(a)).isNull();
        assertThat(audits(a)).isZero();
    }

    @Test
    void auditFailureRollsBackCiphertextAndRetryIsSafe() throws Exception {
        var a = actor("CUSTOMER");
        jdbc.execute(
                "ALTER TABLE banking.audit_log ADD CONSTRAINT nid_audit_fault"
                        + " CHECK(action<>'CUSTOMER_NATIONAL_ID_CHANGED') NOT VALID");
        try {
            var failed = replace(a, "777012345678");
            assertThat(failed.statusCode()).isEqualTo(500);
            assertThat(JSON.readTree(failed.body()).path("code").asText())
                    .isEqualTo("AUDIT_WRITE_FAILED");
            assertThat(stored(a)).isNull();
            assertThat(audits(a)).isZero();
        } finally {
            jdbc.execute("ALTER TABLE banking.audit_log DROP CONSTRAINT nid_audit_fault");
        }
        assertThat(replace(a, "777012345678").statusCode()).isEqualTo(200);
        assertThat(audits(a)).isEqualTo(1);
    }

    @Test
    void swappingValidCiphertextBetweenOwnersIsRejected() throws Exception {
        var a = actor("CUSTOMER");
        var b = actor("CUSTOMER");
        assertThat(replace(a, "777012345678").statusCode()).isEqualTo(200);
        assertThat(replace(b, "777012349999").statusCode()).isEqualTo(200);
        jdbc.update(
                "UPDATE banking.customer SET national_id_enc=? WHERE customer_id=?",
                stored(b),
                a.customer());
        assertThat(call(a, "GET", null, false, UUID.randomUUID().toString()).statusCode())
                .isEqualTo(503);
        assertThat(call(b, "GET", null, false, UUID.randomUUID().toString()).body())
                .contains("********9999");
    }

    @Test
    void authenticatedCiphertextFailureDoesNotReleasePlaintextOrAllowOverwrite() throws Exception {
        var a = actor("CUSTOMER");
        assertThat(replace(a, "777012345678").statusCode()).isEqualTo(200);
        byte[] blob = stored(a);
        blob[blob.length - 1] ^= 1;
        jdbc.update(
                "UPDATE banking.customer SET national_id_enc=? WHERE customer_id=?",
                blob,
                a.customer());
        var rejected = call(a, "GET", null, false, UUID.randomUUID().toString());
        assertThat(rejected.statusCode()).isEqualTo(503);
        assertThat(rejected.body()).doesNotContain("777012345678", "nationalIdMasked");
        assertThat(replace(a, "777012349999").statusCode()).isEqualTo(503);
        assertThat(stored(a)).isEqualTo(blob);
        assertThat(audits(a)).isEqualTo(1);
    }
}

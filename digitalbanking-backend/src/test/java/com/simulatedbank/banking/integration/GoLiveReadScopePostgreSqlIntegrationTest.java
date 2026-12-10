package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.customer.application.CustomerPiiService;
import com.simulatedbank.banking.customer.domain.CustomerStatus;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;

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

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
class GoLiveReadScopePostgreSqlIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> db =
            PostgreSqlIntegrationTestSupport.newContainer("golive_read_scope");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) {
        PostgreSqlIntegrationTestSupport.registerSpringProperties(r, db);
    }

    @LocalServerPort int port;
    @Autowired CustomerPiiService pii;
    JdbcTemplate jdbc;
    static final ObjectMapper JSON = new ObjectMapper();
    static final HttpClient HTTP = HttpClient.newHttpClient();

    record Actor(long id, String token) {}

    @BeforeEach
    void connection() {
        jdbc =
                new JdbcTemplate(
                        new org.springframework.jdbc.datasource.DriverManagerDataSource(
                                db.getJdbcUrl(), db.getUsername(), db.getPassword()));
    }

    Actor actor(String type, String role) {
        long id =
                jdbc.queryForObject(
                        "INSERT INTO banking.app_user(username,password_hash,user_type,status)"
                                + " VALUES (?,'synthetic',?,'ACTIVE') RETURNING user_id",
                        Long.class,
                        "scope-" + UUID.randomUUID(),
                        type);
        jdbc.update(
                "INSERT INTO banking.user_role(user_id,role_id) SELECT ?,role_id FROM banking.role"
                        + " WHERE role_code=?",
                id,
                role);
        String token = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO"
                    + " banking.session(session_token_hash,csrf_token_hash,user_id,idle_expires_at,absolute_expires_at)"
                    + " VALUES (?,?,?,now()+interval '20 minutes',now()+interval '1 hour')",
                HmacService.sha256Hex(token),
                "a".repeat(64),
                id);
        return new Actor(id, token);
    }

    HttpResponse<String> get(Actor actor, String path, String correlation) throws Exception {
        var request =
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                        .header("X-Correlation-ID", correlation);
        if (actor != null) request.header("Authorization", "Bearer " + actor.token());
        return HTTP.send(request.GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void directoryIsKeysetBoundedAndExcludesSelfCustomersDisabledAndMixedRoles() throws Exception {
        var admin = actor("STAFF", "ADMIN");
        var first = actor("STAFF", "OPERATIONS");
        var second = actor("STAFF", "AUDITOR");
        var customer = actor("CUSTOMER", "CUSTOMER");
        var disabled = actor("STAFF", "ADMIN");
        jdbc.update("UPDATE banking.app_user SET status='DISABLED' WHERE user_id=?", disabled.id());
        var mixed = actor("STAFF", "ADMIN");
        jdbc.update(
                "INSERT INTO banking.user_role(user_id,role_id) SELECT ?,role_id FROM banking.role"
                        + " WHERE role_code='CUSTOMER'",
                mixed.id());
        var response =
                get(
                        admin,
                        "/admin/users?after=" + admin.id() + "&size=1",
                        UUID.randomUUID().toString());
        assertThat(response.statusCode()).isEqualTo(200);
        var page = JSON.readTree(response.body());
        assertThat(page.path("items").size()).isEqualTo(1);
        assertThat(page.at("/items/0/userId").asText()).isEqualTo(Long.toString(first.id()));
        assertThat(page.path("hasMore").asBoolean()).isTrue();
        assertThat(page.path("nextAfter").asText()).isEqualTo(Long.toString(first.id()));
        var following =
                get(
                        admin,
                        "/admin/users?after=" + first.id() + "&size=50",
                        UUID.randomUUID().toString());
        var next = JSON.readTree(following.body());
        assertThat(next.path("items").size()).isEqualTo(1);
        assertThat(next.at("/items/0/userId").asText()).isEqualTo(Long.toString(second.id()));
        assertThat(next.path("hasMore").asBoolean()).isFalse();
        assertThat(next.path("nextAfter").isNull()).isTrue();
        assertThat(response.body() + following.body())
                .doesNotContain(
                        "username",
                        "password",
                        "phone",
                        "email",
                        "scope-",
                        Long.toString(customer.id()),
                        Long.toString(disabled.id()),
                        Long.toString(mixed.id()));
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        var unfiltered =
                JSON.readTree(
                        get(admin, "/admin/users?size=50", UUID.randomUUID().toString()).body());
        var ids = new ArrayList<String>();
        unfiltered.path("items").forEach(item -> ids.add(item.path("userId").asText()));
        assertThat(ids)
                .doesNotContain(
                        Long.toString(admin.id()),
                        Long.toString(customer.id()),
                        Long.toString(disabled.id()),
                        Long.toString(mixed.id()));
    }

    @Test
    void directoryRejectsEveryNonAdminRoleAndPersistsDenial() throws Exception {
        for (var role : List.of("CUSTOMER", "OPERATIONS", "AUDITOR")) {
            var actor = actor(role.equals("CUSTOMER") ? "CUSTOMER" : "STAFF", role);
            String correlation = UUID.randomUUID().toString();
            var denied = get(actor, "/admin/users", correlation);
            assertThat(denied.statusCode()).isEqualTo(403);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM banking.audit_log WHERE"
                                        + " action='SECURITY_ACCESS_DENIED' AND correlation_id=?",
                                    Integer.class,
                                    correlation))
                    .isEqualTo(1);
        }
        assertThat(get(null, "/admin/users", UUID.randomUUID().toString()).statusCode())
                .isEqualTo(401);
    }

    @Test
    void directoryValidatesBoundsWithoutWideningScope() throws Exception {
        var admin = actor("STAFF", "ADMIN");
        for (String query :
                List.of(
                        "size=0",
                        "size=51",
                        "after=-1",
                        "after=01",
                        "after=%2B1",
                        "after=999999999999999999999999"))
            assertThat(
                            get(admin, "/admin/users?" + query, UUID.randomUUID().toString())
                                    .statusCode())
                    .isEqualTo(400);
    }

    @Test
    void auditorCanReadOnlyMaskedCustomerByExactIdWithRealAuthorityProvider() throws Exception {
        var customer = actor("CUSTOMER", "CUSTOMER");
        var profile =
                pii.create(
                        customer.id(),
                        "Synthetic Person",
                        "0901234567",
                        "synthetic@example.test",
                        CustomerStatus.INACTIVE);
        var auditor = actor("STAFF", "AUDITOR");
        var result =
                get(
                        auditor,
                        "/admin/customers/" + profile.getCustomerId(),
                        UUID.randomUUID().toString());
        assertThat(result.statusCode()).isEqualTo(200);
        assertThat(result.body())
                .doesNotContain(
                        "Synthetic Person",
                        "0901234567",
                        "synthetic@example.test",
                        "_enc",
                        "password");
        assertThat(JSON.readTree(result.body()).path("fullName").asText()).isEqualTo("S*** P***");
        assertThat(
                        get(
                                        customer,
                                        "/admin/customers/" + profile.getCustomerId(),
                                        UUID.randomUUID().toString())
                                .statusCode())
                .isEqualTo(403);
    }

    @Test
    void unknownUsernameAuditUsesFullDigestAndCanBeLookedUpWithoutRawUsername() throws Exception {
        String username = "Unknown-" + UUID.randomUUID();
        String correlation = UUID.randomUUID().toString();
        var request =
                HttpRequest.newBuilder(
                                URI.create("http://127.0.0.1:" + port + "/api/v1/auth/login"))
                        .header("Content-Type", "application/json")
                        .header("X-Correlation-ID", correlation)
                        .POST(
                                HttpRequest.BodyPublishers.ofString(
                                        JSON.writeValueAsString(
                                                Map.of(
                                                        "username",
                                                        username,
                                                        "password",
                                                        "SyntheticPassword1!"))))
                        .build();
        assertThat(HTTP.send(request, HttpResponse.BodyHandlers.ofString()).statusCode())
                .isEqualTo(401);
        String expected =
                "anon:"
                        + Base64.getUrlEncoder()
                                .withoutPadding()
                                .encodeToString(
                                        java.security.MessageDigest.getInstance("SHA-256")
                                                .digest(
                                                        username.toLowerCase(Locale.ROOT)
                                                                .getBytes(
                                                                        java.nio.charset
                                                                                .StandardCharsets
                                                                                .UTF_8)));
        assertThat(expected).hasSize(48);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT entity_id FROM banking.audit_log WHERE correlation_id=? AND"
                                        + " action='AUTH_LOGIN_FAILED'",
                                String.class,
                                correlation))
                .isEqualTo(expected);
        var auditor = actor("STAFF", "AUDITOR");
        var found =
                get(
                        auditor,
                        "/audit?entityType=APP_USER&entityId="
                                + java.net.URLEncoder.encode(
                                        expected, java.nio.charset.StandardCharsets.UTF_8),
                        UUID.randomUUID().toString());
        assertThat(found.statusCode()).isEqualTo(200);
        assertThat(JSON.readTree(found.body()).path("items").size()).isEqualTo(1);
        assertThat(found.body())
                .contains(expected)
                .doesNotContain(username, username.toLowerCase(Locale.ROOT), "SyntheticPassword1!");
    }
}

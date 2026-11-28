package com.simulatedbank.banking.recipient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.account.application.AccountNumberProtection;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.common.crypto.PiiCryptoService;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.recipient.adapter.out.PostgresRecipientQuota;
import com.simulatedbank.banking.recipient.application.RecipientQuota;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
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
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ActiveProfiles("test")
@org.junit.jupiter.api.extension.ExtendWith(org.springframework.boot.test.system.OutputCaptureExtension.class)
class RecipientResolvePostgreSqlIntegrationTest {
    @Container static final PostgreSQLContainer<?> postgres =
            PostgreSqlIntegrationTestSupport.newContainer("recipient_resolve");
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        PostgreSqlIntegrationTestSupport.registerSpringProperties(registry, postgres);
        registry.add("app.security.rate-limit.read-per-user-per-minute", () -> "10000");
        registry.add("spring.datasource.hikari.maximum-pool-size", () -> "12");
    }
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired PiiCryptoService crypto;
    @Autowired HmacService hmac;
    @Autowired AccountNumberProtection accountProtection;
    @Autowired RecipientQuota quota;
    @Autowired PlatformTransactionManager txManager;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newHttpClient();
    private final String csrf = "recipient-csrf-fixture";
    private long user;
    private long recipientCustomer;
    private String token;

    @BeforeEach void seed() {
        write("DELETE FROM banking.recipient_lookup_quota");
        write("DELETE FROM banking.account");
        write("DELETE FROM banking.customer");
        user = customer("Recipient Sender Fixture");
        recipientCustomer = customerId(customer("Nguyễn Văn An Fixture"));
        var number = accountProtection.protect("0000123456");
        write("""
                INSERT INTO banking.account(customer_id, account_no_enc, account_no_hash,
                  account_no_last4, status, available_balance, ledger_balance)
                VALUES (?, ?, ?, ?, 'ACTIVE', 0, 0)
                """, recipientCustomer, number.encrypted(), number.blindIndex(), number.accountNumberLast4());
        token = session(user);
    }

    @Test void exactLookupReturnsOnlyApprovedNameAndMaskedFieldsWithoutFinancialEffects(
            org.springframework.boot.test.system.CapturedOutput logs) throws Exception {
        var before = effects();
        var response = post(token, "{\"accountNumber\":\"0000123456\"}", false, null);
        assertThat(response.statusCode()).isEqualTo(200);
        var body = json.readTree(response.body());
        var fields = new java.util.HashSet<String>();
        body.fieldNames().forEachRemaining(fields::add);
        assertThat(fields).isEqualTo(Set.of("recipientName", "accountNumberMasked", "accountNumberLast4", "correlationId"));
        assertThat(body.path("recipientName").asText()).isEqualTo("Nguyễn Văn An Fixture");
        assertThat(body.path("accountNumberMasked").asText()).isEqualTo("**** **** 3456");
        assertThat(body.path("correlationId").asText()).isEqualTo("gap02-fixture");
        assertThat(response.body()).doesNotContain("0000123456", "customerId", "accountId", "balance", "phone");
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(effects()).isEqualTo(before);
        assertThat(logs.getAll()).doesNotContain("Nguyễn Văn An Fixture", "0000123456", token, csrf);
    }

    @Test void missingLockedAndInactiveOwnerShareOnePublicError() throws Exception {
        var missing = post(token, "{\"accountNumber\":\"9999999999\"}", false, null);
        assertThat(missing.statusCode()).isEqualTo(422);
        assertThat(json.readTree(missing.body()).path("code").asText()).isEqualTo("RECIPIENT_UNAVAILABLE");
        write("UPDATE banking.account SET status='LOCKED' WHERE customer_id=?", recipientCustomer);
        var locked = post(token, "{\"accountNumber\":\"0000123456\"}", false, null);
        assertThat(locked.statusCode()).isEqualTo(422);
        assertThat(json.readTree(locked.body()).path("detail")).isEqualTo(json.readTree(missing.body()).path("detail"));
        write("UPDATE banking.account SET status='ACTIVE' WHERE customer_id=?", recipientCustomer);
        write("UPDATE banking.customer SET status='INACTIVE' WHERE customer_id=?", recipientCustomer);
        var inactive = post(token, "{\"accountNumber\":\"0000123456\"}", false, null);
        assertThat(inactive.statusCode()).isEqualTo(422);
        assertThat(inactive.body()).doesNotContain("Nguyễn", "0000123456", "INACTIVE", "LOCKED");
    }

    @Test void deniesAnonymousStaffInvalidBodyAndMissingCookieCsrf() throws Exception {
        assertThat(post(null, "{\"accountNumber\":\"0000123456\"}", false, null).statusCode()).isEqualTo(401);
        long staff = createUser("STAFF", "ADMIN");
        assertThat(post(session(staff), "{\"accountNumber\":\"0000123456\"}", false, null).statusCode()).isEqualTo(403);
        assertThat(post(token, "{\"accountNumber\":\"abc\"}", false, null).statusCode()).isEqualTo(400);
        assertThat(post(token, "{\"accountNumber\":\"0000123456\",\"customerId\":\"1\"}", false, null).statusCode()).isEqualTo(400);
        assertThat(post(token, "{\"accountNumber\":\"0000123456\"}", true, null).statusCode()).isEqualTo(403);
        assertThat(post(token, "{\"accountNumber\":\"0000123456\"}", true, csrf).statusCode()).isEqualTo(200);
    }

    @Test void userLimitIncludesUnsuccessfulLookupAndDoesNotTrustForwardedIp() throws Exception {
        for (int n = 0; n < 10; n++) {
            assertThat(post(token, "{\"accountNumber\":\"9999999999\"}", false, null).statusCode()).isEqualTo(422);
        }
        var limited = post(token, "{\"accountNumber\":\"0000123456\"}", false, null);
        assertThat(limited.statusCode()).isEqualTo(429);
        assertThat(Long.parseLong(limited.headers().firstValue("Retry-After").orElseThrow())).isBetween(1L, 60L);
        assertThat(limited.body()).doesNotContain("Nguyễn", "0000123456");
    }

    @Test void twoInstancesShareAtomicUserAndIpQuotasAndExpiredWindowsReset() throws Exception {
        var peer = new PostgresRecipientQuota(jdbc, hmac, new SimpleMeterRegistry(), 10, 30);
        try (var pool = Executors.newFixedThreadPool(5)) {
            List<Callable<Long>> calls = new ArrayList<>();
            for (int n = 0; n < 20; n++) {
                int index = n;
                calls.add(() -> new TransactionTemplate(txManager).execute(status ->
                    (index % 2 == 0 ? quota : peer).acquire("concurrent-fixture", "192.0.2." + index)));
            }
            long allowed = 0;
            for (var result : pool.invokeAll(calls)) if (result.get() == 0) allowed++;
            assertThat(allowed).isEqualTo(10);
        }
        write("DELETE FROM banking.recipient_lookup_quota");
        for (int n = 0; n < 30; n++) assertThat(quota.acquire("user-" + n, "192.0.2.99")).isZero();
        assertThat(quota.acquire("other-user", "192.0.2.99")).isPositive();
        write("UPDATE banking.recipient_lookup_quota SET window_start = now() - interval '2 minutes'");
        assertThat(quota.acquire("other-user", "192.0.2.99")).isZero();
        assertThat(jdbc.queryForList("SELECT subject_hash FROM banking.recipient_lookup_quota", String.class))
                .allSatisfy(value -> assertThat(value).matches("[a-f0-9]{64}"));
    }

    @Test void unavailableQuotaFailsClosedWithoutResolvingRecipient() throws Exception {
        execute("ALTER TABLE banking.recipient_lookup_quota RENAME TO recipient_lookup_quota_paused");
        try {
            var response = post(token, "{\"accountNumber\":\"0000123456\"}", false, null);
            assertThat(response.statusCode()).isEqualTo(503);
            assertThat(response.body()).doesNotContain("Nguyễn", "0000123456", "recipient_lookup_quota");
        } finally {
            execute("ALTER TABLE banking.recipient_lookup_quota_paused RENAME TO recipient_lookup_quota");
        }
    }

    private HttpResponse<String> post(String credential, String body, boolean cookie, String csrfHeader) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/transfer-recipients/resolve"))
                .header("Content-Type", "application/json").header("X-Correlation-ID", "gap02-fixture")
                .header("X-Forwarded-For", UUID.randomUUID().toString());
        if (credential != null) request.header(cookie ? "Cookie" : "Authorization",
                cookie ? "DB_SESSION=" + credential : "Bearer " + credential);
        if (csrfHeader != null) request.header("X-CSRF-Token", csrfHeader);
        return http.send(request.POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    private List<Long> effects() {
        return List.of("transfer", "ledger_entry", "auth_challenge", "idempotency_record", "limit_transfer_reservation").stream()
                .map(table -> jdbc.queryForObject("SELECT count(*) FROM banking." + table, Long.class)).toList();
    }
    private void write(String sql, Object... args) {
        new TransactionTemplate(txManager).executeWithoutResult(status -> jdbc.update(sql, args));
    }
    private void execute(String sql) {
        new TransactionTemplate(txManager).executeWithoutResult(status -> jdbc.execute(sql));
    }
    private long createUser(String type, String role) {
        long id = new TransactionTemplate(txManager).execute(status -> jdbc.queryForObject("""
                INSERT INTO banking.app_user(username,password_hash,user_type,status)
                VALUES (?, 'synthetic', ?, 'ACTIVE') RETURNING user_id
                """, Long.class, "recipient-" + UUID.randomUUID(), type));
        write("INSERT INTO banking.user_role(user_id,role_id) SELECT ?,role_id FROM banking.role WHERE role_code=?", id, role);
        return id;
    }
    private long customer(String name) {
        long id = createUser("CUSTOMER", "CUSTOMER");
        write("INSERT INTO banking.customer(user_id, full_name_enc, status) VALUES (?, ?, 'ACTIVE')", id, crypto.encrypt(name));
        return id;
    }
    private long customerId(long id) {
        return jdbc.queryForObject("SELECT customer_id FROM banking.customer WHERE user_id=?", Long.class, id);
    }
    private String session(long id) {
        String value = "recipient-" + UUID.randomUUID();
        write("""
                INSERT INTO banking.session(session_token_hash,csrf_token_hash,user_id,idle_expires_at,absolute_expires_at)
                VALUES (?, ?, ?, now() + interval '15 minutes', now() + interval '1 hour')
                """, HmacService.sha256Hex(value), HmacService.sha256Hex(csrf), id);
        return value;
    }
}

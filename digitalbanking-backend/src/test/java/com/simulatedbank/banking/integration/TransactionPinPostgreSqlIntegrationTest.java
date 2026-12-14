package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.account.application.AccountNumberProtection;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.identity.adapter.out.Argon2PasswordHasher;
import com.simulatedbank.banking.notification.api.OtpGateway;
import com.simulatedbank.banking.testsupport.PostgreSqlIntegrationTestSupport;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"app.transfer.enabled=true", "app.security.transaction-pin.enabled=true"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
@Import(TransactionPinPostgreSqlIntegrationTest.OtpFixture.class)
class TransactionPinPostgreSqlIntegrationTest {
    private static final String PIN = "/api/v1/auth/transaction-pin";
    private static final String TRANSFERS = "/api/v1/transfers";
    private static final String CSRF = "pin-fixture-csrf";
    private static final String PASSWORD = "Synthetic-transaction-pin-password";
    private static final AtomicInteger NUMBERS = new AtomicInteger(1100);

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine").withInitScript("limit/init-roles.sql");

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        Flyway.configure().dataSource(POSTGRES.getJdbcUrl(), "banking_migrator", "test_migrator")
                .schemas("banking").defaultSchema("banking").locations("classpath:db/migration")
                .target("40").load().migrate();
        observer().update("""
                INSERT INTO banking.app_user(username,password_hash,user_type,status)
                VALUES ('v40-pin-customer', 'fixture', 'CUSTOMER', 'ACTIVE'),
                       ('v40-pin-staff', 'fixture', 'STAFF', 'ACTIVE')
                """);
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "banking_app");
        registry.add("spring.datasource.password", () -> "test_app");
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", () -> "banking_migrator");
        registry.add("spring.flyway.password", () -> "test_migrator");
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired DataSource source;
    @Autowired AccountNumberProtection numbers;
    @Autowired Argon2PasswordHasher hasher;
    @Autowired CapturingGateway gateway;
    private JdbcTemplate jdbc;

    @BeforeEach
    void connect() {
        PostgreSqlIntegrationTestSupport.assertContainerDataSource(source, POSTGRES);
        jdbc = observer();
    }

    @Test
    void migrationSeedsExistingCustomerWithArgon2idAndApiRejectsStaff() throws Exception {
        String hash = demoHash();
        assertThat(hash).startsWith("$argon2id$v=19$m=65536,t=3,p=4$");
        char[] pin = "123456".toCharArray();
        try {
            assertThat(hasher.matches(hash, pin)).isTrue();
        } finally {
            Arrays.fill(pin, '\0');
        }
        long customer = userId("v40-pin-customer");
        long staff = userId("v40-pin-staff");
        String customerSession = session(customer, "CUSTOMER");
        String staffSession = session(staff, "OPERATIONS");
        mvc.perform(get(PIN).cookie(new Cookie("DB_SESSION", customerSession)))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.configured").value(true))
                .andExpect(jsonPath("$.remainingAttempts").value(5));
        mvc.perform(get(PIN).cookie(new Cookie("DB_SESSION", staffSession))).andExpect(status().isForbidden());
        mvc.perform(request(PIN, staffSession, Map.of("newPin", "654321", "currentPassword", PASSWORD)))
                .andExpect(status().isForbidden());
        mvc.perform(request(PIN + "/verify", staffSession, Map.of("pin", "123456")))
                .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.user_transaction_pin WHERE user_id=?",
                Long.class, staff)).isZero();
    }

    @Test
    void rejectsMissingForeignExpiredAndMismatchedProofBeforeTransferCreation() throws Exception {
        Actor sender = actor(true);
        Actor recipient = actor(false);
        Order order = order(sender, recipient, "3000.00");
        submit(sender, order, null).andExpect(status().isForbidden());
        String token = proof(sender, order, "123456");

        submit(recipient, order, token).andExpect(status().isForbidden());
        submit(sender, new Order(UUID.randomUUID().toString(), order.body()), token)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STEP_UP_CHALLENGE_MISMATCH"));
        submit(sender, new Order(order.key(), order(sender, recipient, "4000.00").body()), token)
                .andExpect(status().isConflict());
        assertNoTransfer(sender, order);
        jdbc.update("""
                UPDATE banking.transaction_pin_proof
                SET created_at=clock_timestamp()-interval '2 minutes', expires_at=clock_timestamp()-interval '1 minute'
                WHERE proof_token_hash=?
                """, HmacService.sha256Hex(token));
        submit(sender, order, token)
                .andExpect(status().isGone()).andExpect(jsonPath("$.code").value("AUTH_CHALLENGE_EXPIRED"));
        assertNoTransfer(sender, order);

        String fresh = proof(sender, order, "123456");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.transaction_pin_proof WHERE proof_token_hash=?",
                Long.class, HmacService.sha256Hex(fresh))).isOne();
        submit(sender, order, fresh).andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("COMPLETED"));
        submit(sender, order, fresh).andExpect(status().isCreated())
                .andExpect(header().string("Idempotent-Replayed", "true"));
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM banking.audit_log WHERE actor_user_id=? AND action='AUTH_STEP_UP_VERIFIED'
                  AND after_state->>'method'='PASSCODE'
                """, Long.class, sender.user())).isEqualTo(2);
    }

    @Test
    void fiveFailedAttemptsLockAndPasswordCanResetPin() throws Exception {
        Actor sender = actor(true);
        Order order = order(sender, actor(false), "4000.00");
        for (int remaining = 4; remaining > 0; remaining--) {
            verify(sender, order, "000000").andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.remainingAttempts").value(remaining));
        }
        verify(sender, order, "000000").andExpect(status().isLocked())
                .andExpect(jsonPath("$.code").value("AUTH_CHALLENGE_LOCKED"))
                .andExpect(jsonPath("$.lockedUntil").isString());
        verify(sender, order, "123456").andExpect(status().isLocked());
        assertThat(jdbc.queryForObject("""
                SELECT failed_attempt_count FROM banking.user_transaction_pin WHERE user_id=?
                """, Integer.class, sender.user())).isEqualTo(5);

        change(sender, Map.of("newPin", "654321", "currentPassword", PASSWORD)).andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(false)).andExpect(jsonPath("$.remainingAttempts").value(5));
        proof(sender, order, "654321");
    }

    @Test
    void setupAndBothChangeMethodsRevokePreviouslyIssuedProofs() throws Exception {
        Actor sender = actor(false);
        Order order = order(sender, actor(false), "5000.00");
        verify(sender, order, "123456").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATE_TRANSITION"));
        change(sender, Map.of("newPin", "123456", "currentPin", "654321")).andExpect(status().isConflict());
        change(sender, Map.of("newPin", "123456", "currentPassword", "incorrect")).andExpect(status().isUnauthorized());
        change(sender, Map.of("newPin", "123456", "currentPassword", PASSWORD)).andExpect(status().isOk());
        String first = proof(sender, order, "123456");
        change(sender, Map.of("newPin", "123456", "currentPin", "123456")).andExpect(status().isBadRequest());
        change(sender, Map.of("newPin", "432109", "currentPin", "123456")).andExpect(status().isOk());
        submit(sender, order, first).andExpect(status().isForbidden());

        String next = proof(sender, order, "432109");
        change(sender, Map.of("newPin", "543210", "currentPassword", PASSWORD)).andExpect(status().isOk());
        submit(sender, order, next).andExpect(status().isForbidden());
        submit(sender, order, proof(sender, order, "543210")).andExpect(status().isCreated());
    }

    @Test
    void validPinStillRequiresOtpAndSameProofCanContinueAfterOtp() throws Exception {
        Actor sender = actor(true);
        Order order = order(sender, actor(false), "10000000.00");
        String token = proof(sender, order, "123456");
        var challenge = submit(sender, order, token).andExpect(status().isPreconditionRequired())
                .andExpect(jsonPath("$.code").value("STEP_UP_REQUIRED")).andReturn();
        String ref = json.readTree(challenge.getResponse().getContentAsString()).at("/challenge/challengeId").asText();
        assertNoTransfer(sender, order);
        mvc.perform(request("/api/v1/auth/step-up/verify", sender.session(),
                Map.of("challengeId", ref, "method", "OTP", "otp", gateway.take(ref))))
                .andExpect(status().isOk());
        submit(sender, order, token).andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("COMPLETED"));
    }

    private ResultActions verify(Actor actor, Order order, String pin) throws Exception {
        var body = new java.util.HashMap<>(order.body());
        body.put("idempotencyKey", order.key());
        body.put("pin", pin);
        return mvc.perform(request(PIN + "/verify", actor.session(), body));
    }

    private String proof(Actor actor, Order order, String pin) throws Exception {
        var response = verify(actor, order, pin).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store")).andReturn().getResponse();
        return json.readTree(response.getContentAsString()).path("pinToken").asText();
    }

    private ResultActions change(Actor actor, Map<String, String> body) throws Exception {
        return mvc.perform(request(PIN, actor.session(), body));
    }

    private ResultActions submit(Actor actor, Order order, String token) throws Exception {
        var req = request(TRANSFERS, actor.session(), order.body()).header("Idempotency-Key", order.key());
        if (token != null) req.header("X-Transaction-Pin-Token", token);
        return mvc.perform(req);
    }

    private MockHttpServletRequestBuilder request(String path, String session, Map<String, ?> body) throws Exception {
        return post(path).cookie(new Cookie("DB_SESSION", session)).header("X-CSRF-Token", CSRF)
                .contentType("application/json").content(json.writeValueAsString(body));
    }

    private void assertNoTransfer(Actor actor, Order order) {
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.transfer WHERE customer_id=?",
                Long.class, actor.customer())).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM banking.idempotency_record WHERE idempotency_key=?",
                Long.class, order.key())).isZero();
    }

    private static Order order(Actor sender, Actor recipient, String amount) {
        return new Order(UUID.randomUUID().toString(), Map.of("sourceAccountId", Long.toString(sender.account()),
                "destination", Map.of("accountNumber", recipient.number()), "amount", amount, "currency", "VND"));
    }

    private Actor actor(boolean withPin) {
        char[] password = PASSWORD.toCharArray();
        String passwordHash;
        try {
            passwordHash = hasher.hash(password);
        } finally {
            Arrays.fill(password, '\0');
        }
        long user = jdbc.queryForObject("""
                INSERT INTO banking.app_user(username,password_hash,user_type,status)
                VALUES (?, ?, 'CUSTOMER','ACTIVE') RETURNING user_id
                """, Long.class, UUID.randomUUID().toString(), passwordHash);
        long customer = jdbc.queryForObject("""
                INSERT INTO banking.customer(user_id,full_name_enc) VALUES (?, decode('00','hex'))
                RETURNING customer_id
                """, Long.class, user);
        String number = "001500" + NUMBERS.incrementAndGet();
        var protectedNumber = numbers.protect(number);
        long account = jdbc.queryForObject("""
                INSERT INTO banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4,
                    available_balance,ledger_balance)
                VALUES (?, ?, ?, ?, 90000000, 90000000) RETURNING account_id
                """, Long.class, customer, protectedNumber.encrypted(), protectedNumber.blindIndex(),
                protectedNumber.accountNumberLast4());
        jdbc.update("""
                INSERT INTO banking.limit_config(customer_id,per_transaction_limit,daily_limit,effective_from,status,
                    version,created_by,approved_by,approved_at)
                VALUES (?, 10000000, 20000000, '2020-01-01', 'ACTIVE', 1, ?, ?, clock_timestamp())
                """, customer, user, userId("v40-pin-staff"));
        if (withPin) jdbc.update("INSERT INTO banking.user_transaction_pin(user_id,pin_hash) VALUES (?, ?)",
                user, demoHash());
        return new Actor(user, customer, account, number, session(user, "CUSTOMER"));
    }

    private long userId(String name) {
        return jdbc.queryForObject("SELECT user_id FROM banking.app_user WHERE username=?", Long.class, name);
    }

    private String demoHash() {
        return jdbc.queryForObject("""
                SELECT p.pin_hash FROM banking.user_transaction_pin p JOIN banking.app_user u USING(user_id)
                WHERE u.username='v40-pin-customer'
                """, String.class);
    }

    private String session(long user, String role) {
        String token = UUID.randomUUID().toString();
        jdbc.update("""
                INSERT INTO banking.user_role(user_id,role_id)
                    SELECT ?, role_id FROM banking.role WHERE role_code=?
                """, user, role);
        jdbc.update("""
                INSERT INTO banking.session(session_token_hash,csrf_token_hash,user_id,idle_expires_at,absolute_expires_at)
                VALUES (?, ?, ?, clock_timestamp()+interval '20 minutes', clock_timestamp()+interval '1 hour')
                """, HmacService.sha256Hex(token), HmacService.sha256Hex(CSRF), user);
        return token;
    }

    private static JdbcTemplate observer() {
        return new JdbcTemplate(new DriverManagerDataSource(POSTGRES.getJdbcUrl(), "banking_migrator", "test_migrator"));
    }

    private record Actor(long user, long customer, long account, String number, String session) {}

    private record Order(String key, Map<String, Object> body) {}

    @TestConfiguration(proxyBeanMethods = false)
    static class OtpFixture {
        @Bean
        @Primary
        CapturingGateway capturingGateway() {
            return new CapturingGateway();
        }
    }

    static class CapturingGateway implements OtpGateway {
        private final Map<String, char[]> codes = new java.util.concurrent.ConcurrentHashMap<>();

        @Override
        public Result sendOtp(String ref, long user, String channel, char[] otp, Instant expiresAt, String correlationId) {
            codes.put(ref, otp.clone());
            return new Result(Outcome.ACCEPTED, Failure.NONE);
        }

        String take(String ref) {
            char[] otp = codes.remove(ref);
            assertThat(otp).isNotNull();
            try {
                return new String(otp);
            } finally {
                Arrays.fill(otp, '\0');
            }
        }
    }
}

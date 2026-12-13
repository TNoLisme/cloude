package com.simulatedbank.qafixture;

import com.simulatedbank.banking.audit.api.AuditModuleApi;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.common.crypto.PiiCryptoService;
import com.simulatedbank.banking.identity.application.PasswordHasher;
import java.time.Clock;
import java.util.Arrays;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Local-only QA fixtures. Flags narrow the actor set instead of silently sharing a half-built database:
 * the base six actors, an optional third customer for C5, and an optional historical pair for C3/C4.
 * Every step is idempotent and never rotates a stored password.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.qa.seed", havingValue = "true")
public class LocalQaSeed {
    private static final Logger LOG = LoggerFactory.getLogger(LocalQaSeed.class);

    private record Actor(long id, String username, String type, String role) {}

    private static final Actor SENDER = new Actor(9000000000000011L, "qa-sender", "CUSTOMER", "CUSTOMER");
    private static final Actor RECEIVER = new Actor(9000000000000012L, "qa-receiver", "CUSTOMER", "CUSTOMER");
    private static final Actor MAKER = new Actor(9000000000000021L, "qa-maker", "STAFF", "OPERATIONS");
    private static final Actor ADMIN = new Actor(9000000000000022L, "qa-admin", "STAFF", "ADMIN");
    private static final Actor CHECKER = new Actor(9000000000000023L, "qa-checker", "STAFF", "ADMIN");
    private static final Actor AUDITOR = new Actor(9000000000000024L, "qa-auditor", "STAFF", "AUDITOR");
    private static final Actor FORWARD_RECIPIENT = new Actor(9000000000000013L, "qa-forward", "CUSTOMER", "CUSTOMER");
    private static final Actor HISTORY_SENDER = new Actor(9000000000000014L, "qa-history-sender", "CUSTOMER", "CUSTOMER");
    private static final Actor HISTORY_RECEIVER = new Actor(9000000000000015L, "qa-history-receiver", "CUSTOMER", "CUSTOMER");

    private static final List<Actor> ACTORS = List.of(SENDER, RECEIVER, MAKER, ADMIN, CHECKER, AUDITOR);
    private static final List<Actor> WITH_FORWARD = List.of(SENDER, RECEIVER, MAKER, ADMIN, CHECKER, AUDITOR,
            FORWARD_RECIPIENT);
    private static final List<Actor> WITH_HISTORY = List.of(SENDER, RECEIVER, MAKER, ADMIN, CHECKER, AUDITOR,
            FORWARD_RECIPIENT, HISTORY_SENDER, HISTORY_RECEIVER);

    @Bean
    ApplicationRunner loadQaFixtures(Environment environment, JdbcTemplate jdbc, TransactionTemplate transactions,
            PasswordHasher passwords, PiiCryptoService encryption, HmacService hmac, AuditModuleApi audit, Clock clock,
            @Value("${app.qa.advisory-demo:false}") boolean advisoryDemo,
            @Value("${app.qa.advisory-third-customer:false}") boolean thirdCustomer,
            @Value("${app.qa.advisory-history-fixture:false}") boolean historyFixture,
            @Value("${APP_QA_PASSWORD:}") String password) {
        if (!Arrays.equals(environment.getActiveProfiles(), new String[]{"local"}) || password.length() < 16) {
            throw new IllegalStateException("QA fixtures require explicit local profile and a QA password of at least 16 characters");
        }
        if (historyFixture && !thirdCustomer) {
            throw new IllegalStateException("QA history fixtures require the third-customer fixture flag");
        }
        return args -> transactions.executeWithoutResult(tx -> {
            jdbc.execute("SELECT pg_advisory_xact_lock(hashtextextended('local-qa-fixtures', 0))");
            var existing = jdbc.query("""
                    SELECT user_id, username FROM banking.app_user WHERE username <> '__fraud_rule_bootstrap__'
                    """, (row, index) -> new UserIdentity(row.getLong("user_id"), row.getString("username")));
            boolean baseFixtures = matches(existing, ACTORS);
            boolean withForward = matches(existing, WITH_FORWARD);
            boolean withHistory = matches(existing, WITH_HISTORY);
            if (baseFixtures || withForward || withHistory) {
                if (thirdCustomer && baseFixtures) seedForwardCustomer(jdbc, passwords, encryption, hmac, password);
                if (historyFixture && !withHistory) seedHistoryCustomers(jdbc, passwords, encryption, hmac, password);
                if (advisoryDemo) {
                    long receiver = jdbc.queryForObject("SELECT customer_id FROM banking.customer WHERE user_id = ?",
                            Long.class, RECEIVER.id());
                    seedAdvisoryRecipients(jdbc, encryption, hmac, receiver);
                }
                if (historyFixture) seedHistory(jdbc, audit, clock, environment);
                seedTransactionPins(jdbc, passwords);
                return;
            }
            if (!existing.isEmpty()) throw new IllegalStateException("QA fixtures require a fresh or previously seeded QA database");

            for (Actor actor : ACTORS) {
                seedActor(jdbc, passwords, password, actor);
            }
            jdbc.update("""
                    INSERT INTO banking.user_privilege(user_id, privilege_code, granted_by) VALUES (?, 'CHECKER', ?)
                    """, CHECKER.id(), ADMIN.id());
            seedCustomer(jdbc, encryption, hmac, SENDER, "0900000011", "000000000011", 50000000);
            long receiver = seedCustomer(jdbc, encryption, hmac, RECEIVER, "0900000012", "000000000012", 0);
            if (advisoryDemo) seedAdvisoryRecipients(jdbc, encryption, hmac, receiver);
            if (thirdCustomer) seedForwardCustomer(jdbc, passwords, encryption, hmac, password);
            if (historyFixture) {
                seedHistoryCustomers(jdbc, passwords, encryption, hmac, password);
                seedHistory(jdbc, audit, clock, environment);
            }
            seedTransactionPins(jdbc, passwords);
        });
    }

    private static void seedTransactionPins(JdbcTemplate jdbc, PasswordHasher passwords) {
        var unconfigured = jdbc.queryForList("""
                SELECT u.user_id FROM banking.app_user u
                WHERE u.user_type = 'CUSTOMER' AND NOT EXISTS (
                    SELECT 1 FROM banking.user_transaction_pin p WHERE p.user_id = u.user_id)
                """, Long.class);
        char[] pin = "123456".toCharArray();
        try {
            for (long userId : unconfigured) {
                jdbc.update("""
                        INSERT INTO banking.user_transaction_pin (user_id, pin_hash) VALUES (?, ?)
                        ON CONFLICT (user_id) DO NOTHING
                        """, userId, passwords.hash(pin));
            }
        } finally {
            Arrays.fill(pin, '\0');
        }
    }

    private static void seedForwardCustomer(JdbcTemplate jdbc, PasswordHasher passwords, PiiCryptoService encryption,
            HmacService hmac, String password) {
        seedActor(jdbc, passwords, password, FORWARD_RECIPIENT);
        seedCustomer(jdbc, encryption, hmac, FORWARD_RECIPIENT, "0900000013", "000000000015", 0);
    }

    /**
     * Adds the historical pair. Both destination accounts belong to the receiver customer so the C3/C4 pairs stay
     * "different counterparty" while remaining distinguishable as two separate destinations.
     */
    private static void seedHistoryCustomers(JdbcTemplate jdbc, PasswordHasher passwords, PiiCryptoService encryption,
            HmacService hmac, String password) {
        seedActor(jdbc, passwords, password, HISTORY_SENDER);
        seedActor(jdbc, passwords, password, HISTORY_RECEIVER);
        seedCustomer(jdbc, encryption, hmac, HISTORY_SENDER, "0900000014", "000000000016", 0);
        long receiver = seedCustomer(jdbc, encryption, hmac, HISTORY_RECEIVER, "0900000015", "000000000017", 0);
        seedAccount(jdbc, encryption, hmac, receiver, "000000000018", 0);
    }

    /** The history itself is written once; the fixture reports the real windows during which C3/C4 still match. */
    private static void seedHistory(JdbcTemplate jdbc, AuditModuleApi audit, Clock clock, Environment environment) {
        long sourceCustomer = customerOf(jdbc, HISTORY_SENDER);
        long sourceAccount = jdbc.queryForObject("""
                SELECT a.account_id FROM banking.account a JOIN banking.customer c ON c.customer_id = a.customer_id
                WHERE c.user_id = ? AND a.account_no_last4 = '0016'
                """, Long.class, HISTORY_SENDER.id());
        long firstDestination = jdbc.queryForObject("""
                SELECT a.account_id FROM banking.account a JOIN banking.customer c ON c.customer_id = a.customer_id
                WHERE c.user_id = ? AND a.account_no_last4 = '0017'
                """, Long.class, HISTORY_RECEIVER.id());
        long secondDestination = jdbc.queryForObject("""
                SELECT a.account_id FROM banking.account a JOIN banking.customer c ON c.customer_id = a.customer_id
                WHERE c.user_id = ? AND a.account_no_last4 = '0018'
                """, Long.class, HISTORY_RECEIVER.id());
        var expiries = LocalQaHistoryFixture.seed(jdbc, sourceCustomer, sourceAccount, firstDestination,
                secondDestination, HISTORY_SENDER.id(), audit, clock.instant(),
                java.time.ZoneId.of(environment.getProperty("app.timezone", "Asia/Ho_Chi_Minh")));
        LOG.info("QA_HISTORY_FIXTURE c3ValidUntil={} c4ValidUntil={}", expiries.c3ValidUntil(),
                expiries.c4ValidUntil());
    }

    private static boolean matches(List<UserIdentity> existing, List<Actor> actors) {
        return existing.size() == actors.size() && actors.stream().allMatch(actor ->
                existing.contains(new UserIdentity(actor.id(), actor.username())));
    }

    private static void seedActor(JdbcTemplate jdbc, PasswordHasher passwords, String password, Actor actor) {
        char[] plaintext = password.toCharArray();
        try {
            jdbc.update("""
                    INSERT INTO banking.app_user(user_id, username, password_hash, user_type)
                    OVERRIDING SYSTEM VALUE VALUES (?, ?, ?, ?)
                    """, actor.id(), actor.username(), passwords.hash(plaintext), actor.type());
        } finally {
            Arrays.fill(plaintext, '\0');
        }
        jdbc.update("""
                INSERT INTO banking.user_role(user_id, role_id)
                SELECT ?, role_id FROM banking.role WHERE role_code = ?
                """, actor.id(), actor.role());
    }

    private static void seedAdvisoryRecipients(JdbcTemplate jdbc, PiiCryptoService encryption, HmacService hmac,
            long receiver) {
        for (String accountNumber : List.of("000000000013", "000000000014")) {
            boolean exists = Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS (SELECT 1 FROM banking.account WHERE account_no_hash = ? AND customer_id = ?)
                    """, Boolean.class, hmac.hmacSha256Hex(accountNumber), receiver));
            if (!exists) seedAccount(jdbc, encryption, hmac, receiver, accountNumber, 0);
        }
    }

    private static long seedCustomer(JdbcTemplate jdbc, PiiCryptoService encryption, HmacService hmac,
            Actor actor, String phone, String accountNumber, long balance) {
        long customerId = jdbc.queryForObject("""
                INSERT INTO banking.customer(user_id, full_name_enc, phone_enc, transfer_sms_allowed)
                VALUES (?, ?, ?, true) RETURNING customer_id
                """, Long.class, actor.id(), encryption.encrypt(actor.username()), encryption.encrypt(phone));
        seedAccount(jdbc, encryption, hmac, customerId, accountNumber, balance);
        jdbc.update("""
                INSERT INTO banking.limit_config(customer_id, per_transaction_limit, daily_limit, effective_from,
                       status, version, created_by, approved_by, approved_at)
                VALUES (?, 20000000, 50000000, clock_timestamp(), 'ACTIVE', 1, ?, ?, clock_timestamp())
                """, customerId, MAKER.id(), CHECKER.id());
        return customerId;
    }

    private static void seedAccount(JdbcTemplate jdbc, PiiCryptoService encryption, HmacService hmac,
            long customerId, String accountNumber, long balance) {
        jdbc.update("""
                INSERT INTO banking.account(customer_id, account_no_enc, account_no_hash, account_no_last4,
                                            available_balance, ledger_balance)
                VALUES (?, ?, ?, ?, ?, ?)
                """, customerId, encryption.encrypt(accountNumber), hmac.hmacSha256Hex(accountNumber),
                accountNumber.substring(accountNumber.length() - 4), balance, balance);
    }

    private static long customerOf(JdbcTemplate jdbc, Actor actor) {
        return jdbc.queryForObject("SELECT customer_id FROM banking.customer WHERE user_id = ?", Long.class,
                actor.id());
    }

    private record UserIdentity(long id, String username) {}
}

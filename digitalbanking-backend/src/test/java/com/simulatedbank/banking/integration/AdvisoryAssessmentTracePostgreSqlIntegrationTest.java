package com.simulatedbank.banking.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.fraud.adapter.out.JdbcAdvisoryAssessmentRepository;
import com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort;
import com.simulatedbank.banking.testsupport.CanonicalMigrationAssertions;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class AdvisoryAssessmentTracePostgreSqlIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withInitScript("limit/init-roles.sql");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "banking_app");
        registry.add("spring.datasource.password", () -> "test_app");
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", () -> "banking_migrator");
        registry.add("spring.flyway.password", () -> "test_migrator");
        registry.add("app.transfer.enabled", () -> true);
        registry.add("app.transfer.advisory.enabled", () -> true);
        registry.add("app.transfer.advisory.scenarios.enabled", () -> true);
        registry.add("app.transfer.advisory.budget-millis", () -> 5000);
        registry.add("app.transfer.advisory.system-one.enabled", () -> false);
        registry.add("app.admin.ops.enabled", () -> false);
        registry.add("app.identity.otp-expiry-sweep-delay", () -> "PT24H");
    }

    @Autowired MockMvc mvc;
    @Autowired Flyway flyway;
    @Autowired JdbcAdvisoryAssessmentRepository repository;
    @Autowired ObjectMapper mapper;
    @Autowired javax.sql.DataSource dataSource;
    @Autowired org.springframework.transaction.PlatformTransactionManager transactions;

    private JdbcTemplate superDb;
    private long customerUserId;
    private long customerId;
    private long otherCustomerId;
    private long sourceAccountId;
    private long destAccountId;
    private double failuresBefore;

    @BeforeEach
    void setup() {
        superDb = new JdbcTemplate(new DriverManagerDataSource(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));
        CanonicalMigrationAssertions.assertCurrent(flyway);
        assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();
        failuresBefore = repository.failedCount();
        superDb.update("DELETE FROM banking.advisory_assessment");
        superDb.update("DELETE FROM banking.advisory_transfer_link");
        superDb.update("DELETE FROM banking.transfer WHERE reference_no LIKE 'TXN20261205%'");

        customerUserId = ensureUser("adv_trace_cust", "CUSTOMER");
        ensureUser("adv_trace_other", "CUSTOMER");
        customerId = ensureCustomer(customerUserId, "Customer One");
        otherCustomerId = ensureCustomer(
                superDb.queryForObject("SELECT user_id FROM banking.app_user WHERE username='adv_trace_other'", Long.class),
                "Customer Two");
        sourceAccountId = ensureAccount(customerId, "000000009001", "9001");
        destAccountId = ensureAccount(otherCustomerId, "000000009002", "9002");
    }

    @Test
    void scenarioTracePersistsAndRequiresStaffFraudPermission() throws Exception {
        String draftId = "scenario-" + UUID.randomUUID();
        var customer = sessionAuth(customerUserId, customerId, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"));
        mvc.perform(post("/api/v1/transfer-risk-assessment").with(customer)
                        .header("X-Advisory-Capability", "scenarios-v1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sourceAccountId":"%d","destination":{"accountId":"%d"},
                                 "amount":"500000.00","currency":"VND","purposeCategory":"INVOICE",
                                 "includeClassifier":false,"draftId":"%s"}
                                """.formatted(sourceAccountId, destAccountId, draftId)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("INSUFFICIENT_HISTORY"));
        assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();
        assertThat(repository.failedCount()).isEqualTo(failuresBefore);
        var record = superDb.queryForMap("SELECT * FROM banking.advisory_assessment WHERE draft_id=?", draftId);
        assertThat(record.get("feature_version")).isEqualTo("scenarios-qa-v1");
        assertThat(record.get("final_status")).isEqualTo("INSUFFICIENT_HISTORY");
        assertThat(record.get("feature_snapshot").toString()).contains("historyCount", "priorRecipientTransfers")
                .doesNotContain("description", "password", "otp");
        assertThat(record.get("rule_policy_snapshot").toString()).contains("caseCode", "NONE");
        long id = ((Number) record.get("assessment_id")).longValue();
        var staff = sessionAuth(9001L, null, Set.of("ROLE_ADMIN", "FRAUD_READ"));
        mvc.perform(get("/api/v1/admin/advisory-assessments/" + id).with(staff)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/admin/advisory-assessments/" + id).with(customer)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/advisory-assessments").with(customer)).andExpect(status().isForbidden());
    }

    @Test
    void warningScenarioTraceStoresCaseCode() throws Exception {
        String draftId = "warning-" + UUID.randomUUID();
        long otherSource = ensureAccount(customerId, "000000009003", "9003");
        for (int i = 0; i < 5; i++) {
            superDb.update("""
                    INSERT INTO banking.transfer (reference_no, customer_id, initiated_by_user_id, source_account_id,
                      destination_account_id, amount, currency, status, completed_at, correlation_id, purpose_category)
                    VALUES (?, ?, ?, ?, ?, 100000.00, 'VND', 'COMPLETED', NOW() - interval '2 days', 'scenario', 'UNKNOWN')
                    """, "TXN20261205CASE" + i, customerId, customerUserId, sourceAccountId, otherSource);
        }
        var customer = sessionAuth(customerUserId, customerId, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"));
        mvc.perform(post("/api/v1/transfer-risk-assessment").with(customer)
                        .header("X-Advisory-Capability", "scenarios-v1").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sourceAccountId":"%d","destination":{"accountId":"%d"},
                                 "amount":"1000000.00","currency":"VND","includeClassifier":false,"draftId":"%s"}
                                """.formatted(sourceAccountId, destAccountId, draftId)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("WARNING"))
                .andExpect(jsonPath("$.caseCode").value("C1"));
        assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();
        var row = superDb.queryForMap("SELECT * FROM banking.advisory_assessment WHERE draft_id=?", draftId);
        assertThat(row.get("final_status")).isEqualTo("WARNING");
        assertThat(row.get("rule_policy_snapshot").toString()).contains("caseCode", "C1", "minimumAmount", "minimumJump", "burstSum");
    }

    @Test
    void recordsTwoPassesLinksTransferDeterministicallyAndEnforcesRbacAndFilters() throws Exception {
        String draftId = "draft-" + UUID.randomUUID();
        var actor = sessionAuth(customerUserId, customerId, Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"));

        // Pass 1: includeClassifier = false
        mvc.perform(post("/api/v1/transfer-risk-assessment")
                        .with(actor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sourceAccountId": "%d",
                                  "destination": { "accountId": "%d" },
                                  "amount": "500000.00",
                                  "currency": "VND",
                                  "purposeCategory": "INVOICE",
                                  "includeClassifier": false,
                                  "draftId": "%s"
                                }
                                """.formatted(sourceAccountId, destAccountId, draftId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("INSUFFICIENT_HISTORY"));

        // Pass 2: includeClassifier = true
        mvc.perform(post("/api/v1/transfer-risk-assessment")
                        .with(actor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sourceAccountId": "%d",
                                  "destination": { "accountId": "%d" },
                                  "amount": "500000.00",
                                  "currency": "VND",
                                  "purposeCategory": "INVOICE",
                                  "includeClassifier": true,
                                  "draftId": "%s"
                                }
                                """.formatted(sourceAccountId, destAccountId, draftId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("INSUFFICIENT_HISTORY"));

        assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();
        assertThat(repository.failedCount()).isEqualTo(failuresBefore);
        assertThat(superDb.queryForObject("SELECT count(*) FROM banking.advisory_assessment", Long.class))
                .isEqualTo(2L);

        // Also record an abandoned draft & a cross-customer draft to test deterministic binding and filters
        String abandonedDraft = "draft-abandoned-" + UUID.randomUUID();
        repository.recordAsync(new AdvisoryAssessmentTracePort.TraceRecord(
                abandonedDraft, "COMBINED", customerId, customerUserId, sourceAccountId, destAccountId, false,
                new BigDecimal("1200000.00"), "VND", "GIFT", "internal-advisory-v2",
                Map.of("historyCount", 8, "historyMedianAmount", 100000),
                "WARNING", List.of("NEW_RECIPIENT", "AMOUNT_ABOVE_BASELINE"),
                1, Map.of("amountMultiplier", 3, "minimumHistory", 5),
                "SUCCESS", "clef-omni", "internal-advisory-v2", 1, 0.400, 200, 0.875,
                3, 450, 455, "WARNING", List.of("RULE", "SYSTEMONE"),
                "corr-abandoned", "req-abandoned", Instant.now()));
        assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();
        assertThat(repository.failedCount()).isEqualTo(failuresBefore);
        assertThat(superDb.queryForObject("SELECT count(*) FROM banking.advisory_assessment", Long.class))
                .isEqualTo(3L);

        // Deterministic transfer link: insert a transfer row and link via command
        long transferId = superDb.queryForObject("""
                INSERT INTO banking.transfer
                    (reference_no, customer_id, initiated_by_user_id, source_account_id,
                     destination_account_id, amount, currency, status, completed_at, correlation_id, purpose_category)
                VALUES ('TXN20261205TEST0001', ?, ?, ?, ?, 500000.00, 'VND', 'COMPLETED', NOW(), 'corr-tx-1', 'INVOICE')
                RETURNING transfer_id
                """, Long.class, customerId, customerUserId, sourceAccountId, destAccountId);

        // Wrong customer cannot bind the draft
        repository.linkTransfer(new AdvisoryAssessmentTracePort.TransferLinkCommand(
                otherCustomerId, draftId, sourceAccountId, destAccountId,
                new BigDecimal("500000.00"), "VND", "INVOICE", transferId, "TXN20261205WRONG99"));
        // Mismatched amount cannot bind the draft
        repository.linkTransfer(new AdvisoryAssessmentTracePort.TransferLinkCommand(
                customerId, draftId, sourceAccountId, destAccountId,
                new BigDecimal("999999.00"), "VND", "INVOICE", transferId, "TXN20261205WRONG99"));
        // Exact match binds both passes of draftId
        repository.linkTransfer(new AdvisoryAssessmentTracePort.TransferLinkCommand(
                customerId, draftId, sourceAccountId, destAccountId,
                new BigDecimal("500000.00"), "VND", "INVOICE", transferId, "TXN20261205TEST0001"));
        assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();

        // Unauthenticated -> 401
        mvc.perform(get("/api/v1/admin/advisory-assessments"))
                .andExpect(status().isUnauthorized());

        // Customer -> 403
        mvc.perform(get("/api/v1/admin/advisory-assessments").with(actor))
                .andExpect(status().isForbidden());

        // Admin -> 200 list + filters + detail
        var admin = sessionAuth(9001L, null, Set.of("ROLE_ADMIN", "FRAUD_READ"));
        var ops = sessionAuth(9002L, null, Set.of("ROLE_OPERATIONS", "FRAUD_REVIEW"));
        var auditor = sessionAuth(9003L, null, Set.of("ROLE_AUDITOR", "FRAUD_READ"));

        mvc.perform(get("/api/v1/admin/advisory-assessments").with(ops))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(3));

        mvc.perform(get("/api/v1/admin/advisory-assessments").with(auditor)
                        .param("transferReference", "TXN20261205TEST0001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].sourceAccountMasked").value("**** **** 9001"))
                .andExpect(jsonPath("$.items[0].destinationAccountMasked").value("**** **** 9002"))
                .andExpect(jsonPath("$.items[0].purposeSelfDeclared").value(true));

        String listJson = mvc.perform(get("/api/v1/admin/advisory-assessments").with(admin)
                        .param("draftId", draftId)
                        .param("sort", "assessedAt,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].evaluationPhase").value("RULE_ONLY"))
                .andExpect(jsonPath("$.items[1].evaluationPhase").value("COMBINED"))
                .andReturn().getResponse().getContentAsString();

        String firstId = mapper.readTree(listJson).path("items").get(0).path("assessmentId").asText();

        mvc.perform(get("/api/v1/admin/advisory-assessments/" + firstId).with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assessmentId").value(firstId))
                .andExpect(jsonPath("$.transferReference").value("TXN20261205TEST0001"))
                .andExpect(jsonPath("$.explanation.summaryCode").value("RULE_INSUFFICIENT_HISTORY"))
                .andExpect(jsonPath("$.relatedPasses.length()").value(1))
                .andExpect(jsonPath("$.relatedPasses[0].evaluationPhase").value("COMBINED"))
                .andExpect(jsonPath("$.classifierScore").doesNotExist());

        // Not found -> 404
        mvc.perform(get("/api/v1/admin/advisory-assessments/99999999").with(admin))
                .andExpect(status().isNotFound());
    }

    @Test
    void aLateTraceFindsThePersistedExactLinkAfterWriterRecreation() {
        String draft = "late-" + UUID.randomUUID();
        long transfer = insertLinkTarget();
        repository.linkTransfer(new AdvisoryAssessmentTracePort.TransferLinkCommand(customerId, draft,
                sourceAccountId, destAccountId, new BigDecimal("500000.00"), "VND", "INVOICE",
                transfer, "TXN20261205LATE0001"));
        assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();
        assertThat(superDb.queryForObject("SELECT count(*) FROM banking.advisory_transfer_link WHERE draft_id=?",
                Integer.class, draft)).isEqualTo(1);
        var replacement = new JdbcAdvisoryAssessmentRepository(
                new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(dataSource), mapper,
                new io.micrometer.core.instrument.simple.SimpleMeterRegistry(), transactions);
        try {
            replacement.recordAsync(new AdvisoryAssessmentTracePort.TraceRecord(draft, "COMBINED", customerId,
                    customerUserId, sourceAccountId, destAccountId, false, new BigDecimal("500000.00"), "VND",
                    "INVOICE", "internal-advisory-v2", Map.of("historyCount", 5), "WARNING", List.of(), null,
                    Map.of("caseCode", "C1"), "TIMEOUT", null, null, null, null, null, null,
                    5, 1800, 1850, "WARNING", List.of("RULE"), "corr-late", null, Instant.now()));
            assertThat(replacement.awaitIdle(Duration.ofSeconds(3))).isTrue();
            assertThat(replacement.failedCount()).isZero();
            assertThat(superDb.queryForObject("SELECT transfer_id FROM banking.advisory_assessment WHERE draft_id=?",
                    Long.class, draft)).isEqualTo(transfer);
        } finally {
            replacement.destroy();
        }
    }

    @Test
    void aBlockedLinkDatabaseDoesNotWaitOnTheTransferCaller() throws Exception {
        String draft = "blocked-" + UUID.randomUUID();
        long transfer = insertLinkTarget();
        double failures = repository.failedCount();
        try (var connection = superDb.getDataSource().getConnection()) {
            connection.setAutoCommit(false);
            try (var lock = connection.prepareStatement("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))")) {
                lock.setString(1, customerId + ":" + draft);
                lock.execute();
            }
            long start = System.nanoTime();
            repository.linkTransfer(new AdvisoryAssessmentTracePort.TransferLinkCommand(customerId, draft,
                    sourceAccountId, destAccountId, new BigDecimal("500000.00"), "VND", "INVOICE",
                    transfer, "TXN20261205LATE0001"));
            assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(250));
            assertThat(repository.awaitIdle(Duration.ofSeconds(3))).isTrue();
            assertThat(repository.failedCount()).isEqualTo(failures + 1);
            connection.rollback();
        }
    }

    private long insertLinkTarget() {
        return superDb.queryForObject("""
                INSERT INTO banking.transfer(reference_no, customer_id, initiated_by_user_id, source_account_id,
                    destination_account_id, amount, currency, status, completed_at, correlation_id, purpose_category)
                VALUES ('TXN20261205LATE0001', ?, ?, ?, ?, 500000.00, 'VND', 'COMPLETED', now(), 'corr-link', 'INVOICE')
                RETURNING transfer_id
                """, Long.class, customerId, customerUserId, sourceAccountId, destAccountId);
    }

    private RequestPostProcessor sessionAuth(long userId, Long customerId, Set<String> authorities) {
        var session = new SessionAuthenticator.Session(
                Long.toString(userId),
                customerId == null ? null : Long.toString(customerId),
                authorities,
                "0".repeat(64));
        var granted = authorities.stream().map(SimpleGrantedAuthority::new).toList();
        var auth = new UsernamePasswordAuthenticationToken(session, null, granted);
        return SecurityMockMvcRequestPostProcessors.authentication(auth);
    }

    private long ensureUser(String username, String userType) {
        var existing = superDb.queryForList("SELECT user_id FROM banking.app_user WHERE username = ?", Long.class, username);
        if (!existing.isEmpty()) return existing.get(0);
        return superDb.queryForObject("""
                INSERT INTO banking.app_user (username, password_hash, user_type, status)
                VALUES (?, '$argon2id$dummy', ?, 'ACTIVE') RETURNING user_id
                """, Long.class, username, userType);
    }

    private long ensureCustomer(long userId, String name) {
        var existing = superDb.queryForList("SELECT customer_id FROM banking.customer WHERE user_id = ?", Long.class, userId);
        if (!existing.isEmpty()) return existing.get(0);
        return superDb.queryForObject("""
                INSERT INTO banking.customer (user_id, full_name_enc, phone_enc, transfer_sms_allowed)
                VALUES (?, decode('01','hex'), decode('02','hex'), true) RETURNING customer_id
                """, Long.class, userId);
    }

    private long ensureAccount(long custId, String number, String last4) {
        var existing = superDb.queryForList(
                "SELECT account_id FROM banking.account WHERE customer_id = ? AND account_no_last4 = ?",
                Long.class, custId, last4);
        if (!existing.isEmpty()) return existing.get(0);
        return superDb.queryForObject("""
                INSERT INTO banking.account (customer_id, account_no_enc, account_no_hash, account_no_last4,
                                             available_balance, ledger_balance)
                VALUES (?, decode('01','hex'), ?, ?, 10000000.00, 10000000.00) RETURNING account_id
                """, Long.class, custId, "0".repeat(60) + last4, last4);
    }
}

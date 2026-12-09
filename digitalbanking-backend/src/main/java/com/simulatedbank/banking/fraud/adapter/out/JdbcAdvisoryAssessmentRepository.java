package com.simulatedbank.banking.fraud.adapter.out;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.config.ApiPage;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort;
import com.simulatedbank.banking.fraud.application.port.AdvisoryAssessmentQuery;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Repository
@ConditionalOnProperty(name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true)
public class JdbcAdvisoryAssessmentRepository
        implements AdvisoryAssessmentTracePort, AdvisoryAssessmentQuery, DisposableBean {

    private static final Logger LOG = LoggerFactory.getLogger(JdbcAdvisoryAssessmentRepository.class);
    private static final int DEFAULT_QUEUE_CAPACITY = 256;

    private static final String ASSESSMENT_FROM = """
            FROM banking.advisory_assessment a
            LEFT JOIN LATERAL (
                SELECT CASE WHEN count(*) = 1 THEN min(t.reference_no) END AS transfer_reference
                FROM banking.transfer_advisory_reference t
                WHERE t.customer_id = a.customer_id AND t.draft_id = a.draft_id
                  AND t.source_account_id = a.source_account_id
                  AND t.destination_account_id = a.destination_account_id
                  AND t.amount = a.amount AND t.currency = a.currency
                  AND t.purpose_category = a.purpose_category
            ) linked ON a.transfer_reference IS NULL
            """;

    private static final String SUMMARY_SELECT = """
            SELECT a.assessment_id, a.draft_id, a.evaluation_phase, a.customer_id,
                   a.source_account_id, src.account_no_last4 AS source_last4,
                   a.destination_account_id, dst.account_no_last4 AS destination_last4,
                   a.amount, a.currency, a.purpose_category, a.purpose_self_declared,
                   a.final_status, a.rule_status, a.rule_reasons::text AS rule_reasons,
                   a.classifier_status, a.classifier_score,
                   a.contributing_sources::text AS contributing_sources,
                   a.total_duration_ms, a.assessed_at, a.correlation_id,
                   COALESCE(a.transfer_reference, linked.transfer_reference) AS transfer_reference,
                   a.warning_level, a.decision_source
            """ + ASSESSMENT_FROM + """
            JOIN banking.account src ON src.account_id = a.source_account_id
            LEFT JOIN banking.account dst ON dst.account_id = a.destination_account_id
            """;

    private static final String DETAIL_SELECT = """
            SELECT a.assessment_id, a.draft_id, a.evaluation_phase, a.customer_id,
                   a.source_account_id, src.account_no_last4 AS source_last4,
                   a.destination_account_id, dst.account_no_last4 AS destination_last4,
                   a.amount, a.currency, a.purpose_category, a.purpose_self_declared,
                   a.final_status, a.rule_status, a.rule_reasons::text AS rule_reasons,
                   a.classifier_status, a.classifier_score,
                   a.contributing_sources::text AS contributing_sources,
                   a.total_duration_ms, a.assessed_at, a.correlation_id,
                   COALESCE(a.transfer_reference, linked.transfer_reference) AS transfer_reference,
                   a.warning_level, a.decision_source,
                   a.actor_user_id, a.request_id, a.destination_same_customer,
                   a.feature_version, a.feature_snapshot::text AS feature_snapshot,
                   a.rule_policy_version, a.rule_policy_snapshot::text AS rule_policy_snapshot,
                   a.classifier_model, a.prompt_version, a.classifier_config_version,
                   a.classifier_threshold, a.classifier_red_threshold, a.classifier_http_status,
                   a.rule_duration_ms, a.classifier_duration_ms
            """ + ASSESSMENT_FROM + """
            JOIN banking.account src ON src.account_id = a.source_account_id
            LEFT JOIN banking.account dst ON dst.account_id = a.destination_account_id
            """;

    private final NamedParameterJdbcTemplate jdbc;
    private final ObjectMapper json;
    private final Counter droppedCounter;
    private final Counter failedCounter;
    private final ThreadPoolExecutor writerPool;
    private final AtomicInteger inFlight = new AtomicInteger();
    private final TransactionTemplate writeTx;

    @Autowired
    public JdbcAdvisoryAssessmentRepository(NamedParameterJdbcTemplate jdbc, ObjectMapper json,
                                            MeterRegistry meters, PlatformTransactionManager txManager) {
        this(jdbc, json, meters, txManager, DEFAULT_QUEUE_CAPACITY, 2);
    }

    public JdbcAdvisoryAssessmentRepository(NamedParameterJdbcTemplate jdbc, ObjectMapper json,
                                            MeterRegistry meters, int queueCapacity, int maxWorkers) {
        this(jdbc, json, meters, null, queueCapacity, maxWorkers);
    }

    public JdbcAdvisoryAssessmentRepository(NamedParameterJdbcTemplate jdbc, ObjectMapper json,
                                            MeterRegistry meters, PlatformTransactionManager txManager,
                                            int queueCapacity, int maxWorkers) {
        this.jdbc = Objects.requireNonNull(jdbc);
        this.json = Objects.requireNonNull(json);
        if (txManager != null) {
            var template = new TransactionTemplate(txManager);
            template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            template.setTimeout(2);
            this.writeTx = template;
        } else {
            this.writeTx = null;
        }
        MeterRegistry registry = meters == null ? new SimpleMeterRegistry() : meters;
        this.droppedCounter = registry.counter("banking.advisory.trace.dropped");
        this.failedCounter = registry.counter("banking.advisory.trace.failed");
        ThreadFactory factory = runnable -> {
            Thread thread = new Thread(runnable, "advisory-trace-writer");
            thread.setDaemon(true);
            return thread;
        };
        this.writerPool = new ThreadPoolExecutor(
                1,
                Math.max(1, maxWorkers),
                30L,
                TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(Math.max(1, queueCapacity)),
                factory,
                new ThreadPoolExecutor.AbortPolicy());
    }

    @Override
    public void recordAsync(TraceRecord record) {
        if (record == null) return;
        enqueue(record.evaluationPhase(), record.correlationId(), () -> insertRecord(record));
    }

    private void enqueue(String phase, String correlation, Runnable operation) {
        try {
            inFlight.incrementAndGet();
            writerPool.execute(() -> {
                try {
                    if (writeTx != null) {
                        writeTx.executeWithoutResult(status -> operation.run());
                    } else {
                        operation.run();
                    }
                } catch (RuntimeException ex) {
                    failedCounter.increment();
                    LOG.warn("ADVISORY_TRACE_WRITE_FAILED phase={} correlationId={} reason={}",
                            phase, correlation, ex.getClass().getSimpleName());
                } finally {
                    inFlight.decrementAndGet();
                }
            });
        } catch (RejectedExecutionException rejected) {
            inFlight.decrementAndGet();
            droppedCounter.increment();
            LOG.warn("ADVISORY_TRACE_DROPPED phase={} correlationId={}",
                    phase, correlation);
        }
    }

    void insertRecord(TraceRecord record) {
        String featureJson = writeJson(record.featureSnapshot());
        String reasonsJson = writeJson(record.ruleReasons());
        String policyJson = record.rulePolicySnapshot() == null ? null : writeJson(record.rulePolicySnapshot());
        String sourcesJson = writeJson(record.contributingSources());
        var params = new MapSqlParameterSource()
                .addValue("draftId", record.draftId())
                .addValue("evaluationPhase", record.evaluationPhase())
                .addValue("customerId", record.customerId())
                .addValue("actorUserId", record.actorUserId())
                .addValue("sourceAccountId", record.sourceAccountId())
                .addValue("destinationAccountId", record.destinationAccountId())
                .addValue("destinationSameCustomer", record.destinationSameCustomer())
                .addValue("amount", record.amount())
                .addValue("currency", record.currency())
                .addValue("purposeCategory", record.purposeCategory())
                .addValue("featureVersion", record.featureVersion())
                .addValue("featureSnapshot", featureJson)
                .addValue("ruleStatus", record.ruleStatus())
                .addValue("ruleReasons", reasonsJson)
                .addValue("rulePolicyVersion", record.rulePolicyVersion())
                .addValue("rulePolicySnapshot", policyJson)
                .addValue("classifierStatus", record.classifierStatus())
                .addValue("classifierModel", record.classifierModel())
                .addValue("promptVersion", record.promptVersion())
                .addValue("classifierConfigVersion", record.classifierConfigVersion())
                .addValue("classifierThreshold", record.classifierThreshold())
                .addValue("classifierRedThreshold", record.classifierRedThreshold())
                .addValue("classifierHttpStatus", record.classifierHttpStatus())
                .addValue("classifierScore", record.classifierScore())
                .addValue("ruleDurationMs", record.ruleDurationMs())
                .addValue("classifierDurationMs", record.classifierDurationMs())
                .addValue("totalDurationMs", record.totalDurationMs())
                .addValue("finalStatus", record.finalStatus())
                .addValue("contributingSources", sourcesJson)
                .addValue("correlationId", record.correlationId())
                .addValue("requestId", record.requestId())
                .addValue("assessedAt", Timestamp.from(record.assessedAt()))
                .addValue("warningLevel", record.warningLevel())
                .addValue("decisionSource", record.decisionSource());

        jdbc.update("""
                INSERT INTO banking.advisory_assessment (
                    draft_id, evaluation_phase, customer_id, actor_user_id,
                    source_account_id, destination_account_id, destination_same_customer,
                    amount, currency, purpose_category, purpose_self_declared,
                    feature_version, feature_snapshot,
                    rule_status, rule_reasons, rule_policy_version, rule_policy_snapshot,
                    classifier_status, classifier_model, prompt_version,
                    classifier_config_version, classifier_threshold, classifier_red_threshold,
                    classifier_http_status, classifier_score,
                    rule_duration_ms, classifier_duration_ms, total_duration_ms,
                    final_status, contributing_sources, correlation_id, request_id, assessed_at,
                    warning_level, decision_source
                ) VALUES (
                    :draftId, :evaluationPhase, :customerId, :actorUserId,
                    :sourceAccountId, :destinationAccountId, :destinationSameCustomer,
                    :amount, :currency, :purposeCategory, true,
                    :featureVersion, CAST(:featureSnapshot AS jsonb),
                    :ruleStatus, CAST(:ruleReasons AS jsonb), :rulePolicyVersion, CAST(:rulePolicySnapshot AS jsonb),
                    :classifierStatus, :classifierModel, :promptVersion,
                    :classifierConfigVersion, :classifierThreshold, :classifierRedThreshold,
                    :classifierHttpStatus, :classifierScore,
                    :ruleDurationMs, :classifierDurationMs, :totalDurationMs,
                    :finalStatus, CAST(:contributingSources AS jsonb), :correlationId, :requestId, :assessedAt,
                    :warningLevel, :decisionSource
                )
                """, params);
    }

    public boolean awaitIdle(Duration timeout) {
        long deadline = System.nanoTime() + timeout.toNanos();
        while ((inFlight.get() > 0 || !writerPool.getQueue().isEmpty()) && System.nanoTime() < deadline) {
            try {
                Thread.sleep(10);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return inFlight.get() == 0 && writerPool.getQueue().isEmpty();
    }

    public double droppedCount() {
        return droppedCounter.count();
    }

    public double failedCount() {
        return failedCounter.count();
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ApiPage<Summary> search(ApiPage.Window window, String sort, SearchFilter filter) {
        var params = new MapSqlParameterSource()
                .addValue("from", Timestamp.from(window.from()))
                .addValue("to", Timestamp.from(window.to()))
                .addValue("limit", window.size())
                .addValue("offset", window.offset());
        var conditions = new StringBuilder(" WHERE a.assessed_at >= :from AND a.assessed_at < :to");
        if (filter != null) {
            add(conditions, params, "a.final_status", "status", filter.status());
            add(conditions, params, "a.classifier_status", "classifierStatus", filter.classifierStatus());
            add(conditions, params, "a.evaluation_phase", "evaluationPhase", filter.evaluationPhase());
            add(conditions, params, "a.customer_id", "customerId", filter.customerId());
            add(conditions, params, "a.assessment_id", "assessmentId", filter.assessmentId());
            add(conditions, params, "a.draft_id", "draftId", filter.draftId());
            add(conditions, params, "a.correlation_id", "correlationId", filter.correlationId());
            add(conditions, params, "COALESCE(a.transfer_reference, linked.transfer_reference)",
                    "transferReference", filter.transferReference());
        }
        String order = switch (sort) {
            case "assessedAt,asc" -> "a.assessed_at ASC, a.assessment_id ASC";
            case "assessedAt,desc" -> "a.assessed_at DESC, a.assessment_id DESC";
            default -> throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        };
        long total = Objects.requireNonNull(jdbc.queryForObject(
                "SELECT count(*) " + ASSESSMENT_FROM + conditions, params, Long.class));
        var items = jdbc.query(SUMMARY_SELECT + conditions + " ORDER BY " + order + " LIMIT :limit OFFSET :offset",
                params, this::mapSummary);
        return ApiPage.of(items, total, window);
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Detail get(long assessmentId) {
        var detail = jdbc.query(DETAIL_SELECT + " WHERE a.assessment_id = :id",
                        Map.of("id", assessmentId), this::mapDetail)
                .stream().findFirst()
                .orElseThrow(() -> new BankingBusinessException(ErrorCode.NOT_FOUND));
        var siblings = jdbc.query(
                SUMMARY_SELECT + " WHERE a.customer_id = :customerId AND a.draft_id = :draftId"
                        + " AND a.assessment_id <> :id ORDER BY a.assessed_at ASC, a.assessment_id ASC",
                Map.of("customerId", Long.parseLong(detail.customerId()),
                        "draftId", detail.draftId(),
                        "id", assessmentId),
                this::mapSummary);
        return new Detail(
                detail.assessmentId(), detail.draftId(), detail.evaluationPhase(), detail.customerId(),
                detail.sourceAccountId(), detail.sourceAccountMasked(),
                detail.destinationAccountId(), detail.destinationAccountMasked(),
                detail.amount(), detail.currency(), detail.purposeCategory(), detail.purposeSelfDeclared(),
                detail.finalStatus(), detail.ruleStatus(), detail.ruleReasons(),
                detail.classifierStatus(), detail.classifierScore(), detail.contributingSources(),
                detail.totalDurationMs(), detail.assessedAt(), detail.correlationId(), detail.transferReference(),
                detail.actorUserId(), detail.requestId(), detail.destinationSameCustomer(),
                detail.featureVersion(), detail.featureSnapshot(),
                detail.rulePolicyVersion(), detail.rulePolicySnapshot(),
                detail.classifierModel(), detail.promptVersion(), detail.classifierConfigVersion(),
                detail.classifierThreshold(), detail.classifierRedThreshold(), detail.classifierHttpStatus(),
                detail.ruleDurationMs(), detail.classifierDurationMs(),
                detail.warningLevel(), detail.decisionSource(),
                detail.explanation(), siblings);
    }

    private static void add(StringBuilder conditions, MapSqlParameterSource params,
                            String column, String name, Object value) {
        if (value != null) {
            conditions.append(" AND ").append(column).append(" = :").append(name);
            params.addValue(name, value);
        }
    }

    private Summary mapSummary(ResultSet row, int index) throws SQLException {
        return new Summary(
                row.getString("assessment_id"),
                row.getString("draft_id"),
                row.getString("evaluation_phase"),
                row.getString("customer_id"),
                row.getString("source_account_id"),
                maskAccount(row.getString("source_last4")),
                row.getString("destination_account_id"),
                maskAccount(row.getString("destination_last4")),
                formatMoney(row.getBigDecimal("amount")),
                row.getString("currency"),
                row.getString("purpose_category"),
                row.getBoolean("purpose_self_declared"),
                row.getString("final_status"),
                row.getString("rule_status"),
                readStringList(row.getString("rule_reasons")),
                row.getString("classifier_status"),
                toDouble(row.getBigDecimal("classifier_score")),
                readStringList(row.getString("contributing_sources")),
                row.getInt("total_duration_ms"),
                row.getTimestamp("assessed_at").toInstant(),
                row.getString("correlation_id"),
                row.getString("transfer_reference"),
                row.getString("warning_level"),
                row.getString("decision_source"));
    }

    private Detail mapDetail(ResultSet row, int index) throws SQLException {
        Summary summary = mapSummary(row, index);
        Double threshold = toDouble(row.getBigDecimal("classifier_threshold"));
        var explanation = buildExplanation(summary, threshold, row.getString("feature_version"),
                readNullableMap(row.getString("rule_policy_snapshot")));
        return new Detail(
                summary.assessmentId(), summary.draftId(), summary.evaluationPhase(), summary.customerId(),
                summary.sourceAccountId(), summary.sourceAccountMasked(),
                summary.destinationAccountId(), summary.destinationAccountMasked(),
                summary.amount(), summary.currency(), summary.purposeCategory(), summary.purposeSelfDeclared(),
                summary.finalStatus(), summary.ruleStatus(), summary.ruleReasons(),
                summary.classifierStatus(), summary.classifierScore(), summary.contributingSources(),
                summary.totalDurationMs(), summary.assessedAt(), summary.correlationId(), summary.transferReference(),
                row.getString("actor_user_id"),
                row.getString("request_id"),
                row.getObject("destination_same_customer", Boolean.class),
                row.getString("feature_version"),
                readObjectMap(row.getString("feature_snapshot")),
                row.getObject("rule_policy_version", Integer.class),
                readNullableMap(row.getString("rule_policy_snapshot")),
                row.getString("classifier_model"),
                row.getString("prompt_version"),
                row.getObject("classifier_config_version", Integer.class),
                threshold,
                toDouble(row.getBigDecimal("classifier_red_threshold")),
                row.getObject("classifier_http_status", Integer.class),
                row.getInt("rule_duration_ms"),
                row.getObject("classifier_duration_ms", Integer.class),
                summary.warningLevel(),
                summary.decisionSource(),
                explanation,
                List.of());
    }

    static Explanation buildExplanation(Summary summary, Double threshold, String featureVersion,
            Map<String, Object> policySnapshot) {
        boolean v4 = summary.warningLevel() != null
                || summary.decisionSource() != null
                || (policySnapshot != null && "scenarios-v4".equals(policySnapshot.get("capability")));
        boolean v2 = "COMBINED".equals(summary.evaluationPhase())
                && ("scenarios-qa-v1".equals(featureVersion)
                || (policySnapshot != null && "scenarios-qa-v1".equals(policySnapshot.get("policyVersion"))));
        boolean ruleEvaluated = !"UNAVAILABLE".equals(summary.ruleStatus());
        boolean classifierParticipated = "SUCCESS".equals(summary.classifierStatus());
        boolean classifierTriggered = classifierParticipated
                && summary.classifierScore() != null
                && threshold != null
                && summary.classifierScore() >= threshold;
        if (v4) {
            String summaryCode = switch (summary.finalStatus()) {
                case "INSUFFICIENT_HISTORY" -> "RULE_INSUFFICIENT_HISTORY";
                case "UNAVAILABLE" -> "ASSESSMENT_UNAVAILABLE";
                case "WARNING" -> "PROVIDER".equals(summary.decisionSource())
                        ? ("RED".equals(summary.warningLevel()) ? "PROVIDER_RED_WARNING" : "PROVIDER_YELLOW_WARNING")
                        : "RULE_FALLBACK_WARNING";
                default -> "PROVIDER".equals(summary.decisionSource())
                        ? "PROVIDER_NO_WARNING"
                        : "RULE_FALLBACK_NO_WARNING";
            };
            String basis = switch (summaryCode) {
                case "RULE_INSUFFICIENT_HISTORY" -> "SENDER_HISTORY_BELOW_MINIMUM";
                case "ASSESSMENT_UNAVAILABLE" -> "POLICY_OR_BUDGET_UNAVAILABLE";
                case "PROVIDER_RED_WARNING" -> "PROVIDER_SCORE_AT_OR_ABOVE_RED_THRESHOLD";
                case "PROVIDER_YELLOW_WARNING" -> "PROVIDER_SCORE_IN_YELLOW_BAND";
                case "PROVIDER_NO_WARNING" -> "PROVIDER_SCORE_BELOW_YELLOW_THRESHOLD";
                case "RULE_FALLBACK_WARNING" -> "PROVIDER_UNAVAILABLE_FALLBACK_TO_RULE_WARNING";
                default -> "PROVIDER_UNAVAILABLE_FALLBACK_TO_RULE_NO_WARNING";
            };
            return new Explanation(
                    summaryCode,
                    ruleEvaluated,
                    summary.ruleReasons(),
                    classifierParticipated,
                    classifierTriggered,
                    basis);
        }
        String summaryCode = switch (summary.finalStatus()) {
            case "INSUFFICIENT_HISTORY" -> "RULE_INSUFFICIENT_HISTORY";
            case "UNAVAILABLE" -> "ASSESSMENT_UNAVAILABLE";
            case "WARNING" -> {
                boolean ruleWarn = "WARNING".equals(summary.ruleStatus());
                if (ruleWarn && classifierTriggered) yield "RULE_AND_CLASSIFIER_WARNING";
                if (ruleWarn) yield "RULE_WARNING_PRESERVED";
                yield "CLASSIFIER_WARNING";
            }
            default -> v2 ? classifierParticipated ? "SCENARIO_RULE_AND_SYSTEMONE_NO_CASE"
                    : "SCENARIO_RULE_NO_CASE" : classifierParticipated
                    ? "RULE_AND_CLASSIFIER_NO_WARNING" : "RULE_NO_WARNING";
        };
        String basis = switch (summaryCode) {
            case "RULE_INSUFFICIENT_HISTORY" -> "SENDER_HISTORY_BELOW_MINIMUM";
            case "ASSESSMENT_UNAVAILABLE" -> "POLICY_OR_BUDGET_UNAVAILABLE";
            case "RULE_AND_CLASSIFIER_WARNING" -> v2 ? "SCENARIO_RULE_WARNING_SYSTEMONE_CROSS_CHECKED"
                    : "OR_BOTH_RULE_AND_SYSTEMONE_TRIGGERED";
            case "RULE_WARNING_PRESERVED" -> v2 ? "SCENARIO_RULE_WARNING_SYSTEMONE_NOT_TRIGGERED"
                    : "OR_RULE_TRIGGERED_KEPT_INDEPENDENTLY";
            case "CLASSIFIER_WARNING" -> "OR_SYSTEMONE_SCORE_EXCEEDED_THRESHOLD";
            case "SCENARIO_RULE_AND_SYSTEMONE_NO_CASE" -> classifierTriggered
                    ? "SCENARIO_RULE_NO_CASE_SYSTEMONE_SCORE_ABOVE_THRESHOLD_NON_CONTRIBUTING"
                    : "SCENARIO_RULE_NO_CASE_SYSTEMONE_BELOW_THRESHOLD";
            case "SCENARIO_RULE_NO_CASE" -> "SCENARIO_RULE_NO_CASE_SYSTEMONE_" + summary.classifierStatus();
            case "RULE_AND_CLASSIFIER_NO_WARNING" -> "NEITHER_RULE_NOR_SYSTEMONE_TRIGGERED";
            default -> "RULE_CLEAR_CLASSIFIER_" + summary.classifierStatus();
        };
        return new Explanation(
                summaryCode,
                ruleEvaluated,
                summary.ruleReasons(),
                classifierParticipated,
                classifierTriggered,
                basis);
    }

    private static String maskAccount(String last4) {
        return last4 == null || last4.isBlank() ? null : "**** **** " + last4;
    }

    private static String formatMoney(BigDecimal value) {
        return value == null ? null : value.setScale(2, java.math.RoundingMode.UNNECESSARY).toPlainString();
    }

    private static Double toDouble(BigDecimal value) {
        return value == null ? null : value.doubleValue();
    }

    private String writeJson(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize advisory trace", ex);
        }
    }

    private List<String> readStringList(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        try {
            return json.readValue(raw, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Invalid advisory trace array", ex);
        }
    }

    private Map<String, Object> readObjectMap(String raw) {
        if (raw == null || raw.isBlank()) return Map.of();
        try {
            return json.readValue(raw, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Invalid advisory trace map", ex);
        }
    }

    private Map<String, Object> readNullableMap(String raw) {
        return raw == null || raw.isBlank() ? null : readObjectMap(raw);
    }

    @Override
    public void destroy() {
        writerPool.shutdown();
    }
}

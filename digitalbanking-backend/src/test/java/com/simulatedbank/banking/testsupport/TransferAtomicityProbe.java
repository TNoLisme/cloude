package com.simulatedbank.banking.testsupport;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zaxxer.hikari.HikariDataSource;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

/** Test-only, read-only observations. No SQL text, keys, tokens, hashes or account numbers are exported. */
public final class TransferAtomicityProbe implements AutoCloseable {
    private final JdbcTemplate observer;
    private final DataSource source;
    private final String name;
    private final List<Long> ids;
    private final java.util.concurrent.ScheduledExecutorService sampler = Executors.newSingleThreadScheduledExecutor();
    private final List<Map<String, Object>> samples = new ArrayList<>();
    private final List<Map<String, Object>> outcomes = java.util.Collections.synchronizedList(new ArrayList<>());
    private final Map<String, Object> report = new LinkedHashMap<>();
    private final Connection monitoring;
    private final JdbcTemplate activity;
    private int maxActive, maxWaiting;
    private long sampleCount;
    private String observationFailure;

    public TransferAtomicityProbe(JdbcTemplate observer, DataSource source, DataSource diagnostics, String name, List<Long> ids) throws Exception {
        this.observer = observer;
        this.source = source;
        this.name = name;
        this.ids = List.copyOf(ids);
        monitoring = diagnostics.getConnection();
        monitoring.setReadOnly(true);
        activity = new JdbcTemplate(new SingleConnectionDataSource(monitoring, true));
        assertThat(activity.queryForObject("SELECT pg_has_role(current_user,'pg_read_all_stats','MEMBER')", Boolean.class)).isTrue();
        report.put("observerRole", activity.queryForObject("SELECT current_user", String.class));
        report.put("before", snapshot(observer, ids));
        sampler.scheduleWithFixedDelay(this::sample, 0, 50, TimeUnit.MILLISECONDS);
    }

    private void sample() {
        try {
            var rows = activity.queryForList("""
                    SELECT pid, state, wait_event_type, wait_event,
                      cardinality(pg_blocking_pids(pid)) AS blockers,
                      COALESCE(extract(epoch FROM clock_timestamp()-xact_start)*1000,0)::bigint AS transaction_age_ms
                    FROM pg_stat_activity WHERE datname=current_database() AND usename='banking_app'
                    ORDER BY pid
                    """);
            if (source instanceof HikariDataSource hikari) {
                maxActive = Math.max(maxActive, hikari.getHikariPoolMXBean().getActiveConnections());
                maxWaiting = Math.max(maxWaiting, hikari.getHikariPoolMXBean().getThreadsAwaitingConnection());
                report.put("maximumPoolSize", hikari.getMaximumPoolSize());
            }
            sampleCount++;
            if (samples.size() < 100) samples.add(Map.of("sample", sampleCount, "connections", rows));
        } catch (Exception failure) {
            observationFailure = failure.getClass().getName();
        }
    }

    public void outcome(long id, long started, Integer status, Throwable failure) {
        var row = new LinkedHashMap<String, Object>();
        row.put("transferId", id);
        row.put("elapsedMs", TimeUnit.NANOSECONDS.toMillis(System.nanoTime()-started));
        row.put("httpStatus", status);
        var states = new ArrayList<String>();
        for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
            if (cause instanceof java.sql.SQLException sql && sql.getSQLState() != null) states.add(sql.getSQLState());
        }
        row.put("sqlStates", states);
        row.put("failureType", failure == null ? null : failure.getClass().getName());
        outcomes.add(row);
    }

    /** Check the complete pair against immutable Account evidence, including historical balanceAfter. */
    public static void assertPairs(JdbcTemplate observer, List<Long> ids) {
        String selected = selected(ids);
        assertThat(observer.queryForObject("""
                SELECT count(*) FROM banking.transfer t WHERE t.transfer_id IN (%s) AND (
                  (t.status='COMPLETED' AND (
                    (SELECT count(*) FROM banking.ledger_entry e WHERE e.transfer_id=t.transfer_id) <> 2 OR
                    NOT EXISTS (SELECT 1 FROM banking.account_transfer_movement m
                      JOIN banking.ledger_entry d ON d.transfer_id=m.transfer_id AND d.entry_seq=1
                      JOIN banking.ledger_entry c ON c.transfer_id=m.transfer_id AND c.entry_seq=2
                      WHERE m.transfer_id=t.transfer_id AND m.source_account_id=t.source_account_id
                        AND m.destination_account_id=t.destination_account_id AND m.amount=t.amount AND m.currency=t.currency
                        AND d.entry_type='DEBIT' AND d.account_id=t.source_account_id AND d.amount=t.amount
                        AND c.entry_type='CREDIT' AND c.account_id=t.destination_account_id AND c.amount=t.amount
                        AND d.currency=t.currency AND c.currency=t.currency
                        AND d.correlation_id=t.correlation_id AND c.correlation_id=t.correlation_id
                        AND d.balance_after=m.source_ledger_after AND c.balance_after=m.destination_ledger_after))) OR
                  (t.status <> 'COMPLETED' AND (EXISTS (SELECT 1 FROM banking.ledger_entry e WHERE e.transfer_id=t.transfer_id)
                    OR EXISTS (SELECT 1 FROM banking.account_transfer_movement m WHERE m.transfer_id=t.transfer_id))))
                """.formatted(selected), Long.class)).isZero();
    }

    public static String snapshot(JdbcTemplate observer, List<Long> ids) {
        String selected = selected(ids);
        // One statement snapshot from an independent observer connection after the tested transaction.
        return observer.queryForObject("""
                WITH t AS (SELECT * FROM banking.transfer WHERE transfer_id IN (%s)),
                a AS (SELECT account_id,available_balance::text,ledger_balance::text FROM banking.account
                      WHERE account_id IN (SELECT source_account_id FROM t UNION SELECT destination_account_id FROM t))
                SELECT jsonb_build_object('accounts',(SELECT jsonb_agg(to_jsonb(a) ORDER BY account_id) FROM a),
                  'transfers',(SELECT jsonb_agg(jsonb_build_object('id',transfer_id,'status',status,'failureCode',failure_code,
                    'amount',amount::text,'currency',currency,'sourceId',source_account_id,'destinationId',destination_account_id,
                    'attemptState',attempt_state,'ledger',(SELECT jsonb_agg(jsonb_build_object('seq',entry_seq,'side',entry_type,
                      'accountId',account_id,'amount',e.amount::text,'currency',e.currency,'balanceAfter',balance_after::text)
                      ORDER BY entry_seq) FROM banking.ledger_entry e WHERE e.transfer_id=t.transfer_id),
                    'idempotency',(SELECT status FROM banking.idempotency_record i WHERE i.transfer_id=t.transfer_id),
                    'reservation',(SELECT state FROM banking.limit_transfer_reservation r WHERE r.transfer_id=t.transfer_id),
                    'usageEffects',(SELECT count(*) FROM banking.limit_transfer_usage_effect u WHERE u.transfer_id=t.transfer_id),
                    'outbox',(SELECT count(*) FROM banking.notification n WHERE n.transfer_id=t.transfer_id),
                    'auditActions',(SELECT jsonb_agg(action ORDER BY audit_id) FROM banking.audit_log l
                      WHERE l.entity_id=t.reference_no AND l.entity_type='TRANSFER')) ORDER BY transfer_id) FROM t))::text
                """.formatted(selected), String.class);
    }

    public static void capture(JdbcTemplate observer, String name, List<Long> ids) throws Exception {
        save(name, Map.of("after", snapshot(observer, ids)));
    }

    private static String selected(List<Long> ids) {
        if (ids.isEmpty() || ids.stream().anyMatch(id -> id == null || id <= 0)) throw new IllegalArgumentException("IDs required");
        return ids.stream().map(String::valueOf).collect(java.util.stream.Collectors.joining(","));
    }

    private static void save(String name, Map<String, Object> report) throws Exception {
        String output = System.getenv("VP08_EVIDENCE_DIR");
        if (output == null) return;
        if (!name.matches("[a-zA-Z0-9_-]+")) throw new IllegalArgumentException("Invalid evidence label");
        var mapper = new ObjectMapper();
        var parsed = new LinkedHashMap<>(report);
        for (String phase : List.of("before", "after")) {
            if (parsed.get(phase) instanceof String text) parsed.put(phase, mapper.readTree(text));
        }
        Path directory = Path.of(output);
        Files.createDirectories(directory);
        Files.writeString(directory.resolve(name + ".json"), mapper.writerWithDefaultPrettyPrinter().writeValueAsString(parsed) + "\n");
    }

    @Override
    public void close() throws Exception {
        sampler.shutdown();
        if (!sampler.awaitTermination(5, TimeUnit.SECONDS)) throw new IllegalStateException("Probe did not stop");
        monitoring.close();
        report.put("after", snapshot(observer, ids));
        report.put("samples", samples);
        report.put("sampleCount", sampleCount);
        report.put("maxActiveConnections", maxActive);
        report.put("maxPoolWaiters", maxWaiting);
        report.put("outcomes", outcomes);
        report.put("observationFailure", observationFailure);
        save(name, report);
        assertThat(observationFailure).isNull();
    }
}

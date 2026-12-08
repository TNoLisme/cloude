package com.simulatedbank.banking.audit.adapter.out;

import com.simulatedbank.banking.audit.api.RetentionHoldCommand;
import com.simulatedbank.banking.audit.application.port.RetentionStore;
import com.simulatedbank.banking.common.error.*;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.*;

import java.util.List;

@Repository
@Transactional(propagation = Propagation.MANDATORY)
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = "app.audit.enabled",
        havingValue = "true",
        matchIfMissing = true)
public class JdbcRetentionStore implements RetentionStore {
    private final JdbcTemplate jdbc;

    public JdbcRetentionStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void lock() {
        jdbc.queryForObject("SELECT pg_advisory_xact_lock(7281946510321)", Object.class);
    }

    public boolean held() {
        return jdbc.queryForObject(
                "SELECT EXISTS(SELECT FROM banking.legal_hold WHERE status='ACTIVE')",
                Boolean.class);
    }

    public RetentionHoldCommand.Hold read(String ref, boolean lock) {
        var rows =
                jdbc.query(
                        "SELECT hold_ref,scope_type,scope_id,reason_code,status,version FROM"
                                + " banking.legal_hold WHERE hold_ref=?::uuid"
                                + (lock ? " FOR UPDATE" : ""),
                        (rs, n) ->
                                new RetentionHoldCommand.Hold(
                                        rs.getString(1),
                                        rs.getString(2),
                                        rs.getString(3),
                                        rs.getString(4),
                                        rs.getString(5),
                                        rs.getLong(6)),
                        ref);
        if (rows.isEmpty()) throw new BankingBusinessException(ErrorCode.APPROVAL_NOT_FOUND);
        return rows.getFirst();
    }

    public void validateApproval(RetentionHoldCommand.Approved c) {
        var values =
                jdbc.queryForList(
                        "SELECT payload::text FROM banking.approval_request WHERE approval_id=? AND"
                            + " maker_id=? AND request_type='RETENTION_HOLD' AND status='PENDING'"
                            + " FOR UPDATE",
                        String.class,
                        c.approvalId(),
                        c.makerId());
        try {
            if (values.size() != 1) throw new IllegalArgumentException();
            var p = new com.fasterxml.jackson.databind.ObjectMapper().readTree(values.getFirst());
            if (!c.operation().equals(p.path("operation").asText())
                    || !c.holdId().equals(p.path("holdId").asText())
                    || !c.scopeType().equals(p.path("scopeType").asText())
                    || !c.scopeId().equals(p.path("scopeId").asText())
                    || !c.reasonCode().equals(p.path("reasonCode").asText())
                    || c.expectedVersion() != p.path("expectedVersion").asLong(-1))
                throw new IllegalArgumentException();
        } catch (Exception invalid) {
            throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
        }
    }

    public void place(RetentionHoldCommand.Approved c) {
        jdbc.update(
                "INSERT INTO"
                    + " banking.legal_hold(hold_ref,scope_type,scope_id,reason_code,status,version,placed_approval_id,last_approval_id,placed_by)"
                    + " VALUES (?::uuid,?,?,?,'ACTIVE',1,?,?,?)",
                c.holdId(),
                c.scopeType(),
                c.scopeId(),
                c.reasonCode(),
                c.approvalId(),
                c.approvalId(),
                c.checkerId());
    }

    public void release(RetentionHoldCommand.Approved c) {
        if (jdbc.update(
                        "UPDATE banking.legal_hold SET"
                            + " status='RELEASED',version=version+1,last_approval_id=?,released_by=?,released_at=clock_timestamp()"
                            + " WHERE hold_ref=?::uuid AND status='ACTIVE' AND version=?",
                        c.approvalId(),
                        c.checkerId(),
                        c.holdId(),
                        c.expectedVersion())
                != 1) throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
    }

    public List<RetentionHoldCommand.Hold> holds() {
        return jdbc.query(
                "SELECT hold_ref,scope_type,scope_id,reason_code,status,version FROM"
                        + " banking.legal_hold ORDER BY placed_at DESC LIMIT 100",
                (rs, n) ->
                        new RetentionHoldCommand.Hold(
                                rs.getString(1),
                                rs.getString(2),
                                rs.getString(3),
                                rs.getString(4),
                                rs.getString(5),
                                rs.getLong(6)));
    }

    public List<Row> candidates() {
        // Select a bounded ordered prefix first, then stop at the first young row (never skip a
        // gap).
        var rows =
                jdbc.query(
                        "SELECT a.audit_id,a.record_hash,to_jsonb(a)::text,a.recorded_at FROM"
                                + " banking.audit_log a WHERE a.audit_id>COALESCE((SELECT"
                                + " max(through_audit_id) FROM banking.audit_archive_checkpoint),0)"
                                + " ORDER BY a.audit_id LIMIT 1000",
                        (rs, n) ->
                                new Row(
                                        rs.getLong(1),
                                        rs.getString(2),
                                        rs.getString(3),
                                        rs.getTimestamp(4).toInstant()));
        var cutoff =
                jdbc.queryForObject(
                                "SELECT clock_timestamp()-make_interval(years=>(SELECT"
                                        + " archive_after_years FROM banking.retention_policy WHERE"
                                        + " data_class='AUDIT_LOG'))",
                                java.sql.Timestamp.class)
                        .toInstant();
        var eligible = new java.util.ArrayList<Row>();
        long encodedBytes = 2;
        for (var row : rows) {
            if (!row.recordedAt().isBefore(cutoff)) break;
            long nextBytes =
                    row.json().getBytes(java.nio.charset.StandardCharsets.UTF_8).length + 1L;
            if (encodedBytes + nextBytes > 32L * 1024 * 1024) break;
            eligible.add(row);
            encodedBytes += nextBytes;
        }
        return java.util.List.copyOf(eligible);
    }

    public long archivedThrough() {
        return jdbc.queryForObject(
                "SELECT COALESCE(max(through_audit_id),0) FROM banking.audit_archive_checkpoint",
                Long.class);
    }

    public boolean verifyChain() {
        var status = new AuditChainJdbcVerifier(jdbc).verify().status();
        return status == com.simulatedbank.banking.audit.verification.AuditChainVerifier.Status.PASS
                || status
                        == com.simulatedbank.banking.audit.verification.AuditChainVerifier.Status
                                .EMPTY;
    }

    public Archived archive(String id) {
        var rows =
                jdbc.query(
                        "SELECT"
                            + " archive_id,after_audit_id,through_audit_id,through_record_hash,row_count,file_hash,manifest_json"
                            + " FROM banking.audit_archive_checkpoint WHERE archive_id=?::uuid",
                        (rs, n) ->
                                new Archived(
                                        rs.getString(1),
                                        rs.getLong(2),
                                        rs.getLong(3),
                                        rs.getString(4),
                                        rs.getInt(5),
                                        rs.getString(6),
                                        rs.getString(7)),
                        id);
        if (rows.isEmpty()) throw new BankingBusinessException(ErrorCode.APPROVAL_NOT_FOUND);
        return rows.getFirst();
    }

    public void checkpoint(Archived a) {
        Long current =
                jdbc.queryForObject(
                        "SELECT COALESCE(max(through_audit_id),0) FROM"
                                + " banking.audit_archive_checkpoint",
                        Long.class);
        if (current != a.afterId()) throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
        jdbc.update(
                "INSERT INTO"
                    + " banking.audit_archive_checkpoint(archive_id,after_audit_id,through_audit_id,through_record_hash,row_count,file_hash,manifest_json)"
                    + " VALUES (?::uuid,?,?,?,?,?,?)",
                a.id(),
                a.afterId(),
                a.throughId(),
                a.throughHash(),
                a.count(),
                a.fileHash(),
                a.manifest());
    }
}

package com.simulatedbank.qafixture;

import com.simulatedbank.banking.audit.api.AuditAction;
import com.simulatedbank.banking.audit.api.AuditActorType;
import com.simulatedbank.banking.audit.api.AuditEvent;
import com.simulatedbank.banking.audit.api.AuditModuleApi;
import com.simulatedbank.banking.audit.api.AuditOutcome;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Synthetic completed transfer history for the QA scenario bands C3 and C4.
 *
 * <p>The scenario projection needs at least three completed transfers on three distinct UTC days that are older
 * than 24 hours, plus recent activity inside the burst window. A freshly seeded QA database has neither, and no
 * supported API can backdate a transfer. This fixture therefore writes one internally consistent snapshot in the
 * caller's transaction: transfer rows, both ledger legs, the account movement witness, the settled Limit
 * reservation with its usage effect and usage counters, and the audit records.
 *
 * <p>Two windows expire as real time passes; they are never refreshed by editing timestamps:
 * <ul>
 *   <li>C3 needs both escalated transfers inside the 30-minute burst window.</li>
 *   <li>C4 needs its latest age within half the one-day baseline median gap.</li>
 * </ul>
 * {@link #expiries(List, Instant)} reports both deadlines so the caller can record them.
 *
 * <p>Audit rows are appended under the real seed clock. The historical transaction times travel inside the state
 * snapshot; the fixture never claims the audit record itself was written in the past.
 */
final class LocalQaHistoryFixture {

    /** Fixed references make a repeated seed a no-op rather than a duplicate. */
    static final String REFERENCE_PREFIX = "TXN20261207QAHIST";
    private static final String LEGACY_REFERENCE_PREFIX = "TXNQAHIST";
    static final int TRANSFER_COUNT = 9;

    private static final BigDecimal BASELINE_AMOUNT = new BigDecimal("100000.00");
    private static final BigDecimal ESCALATED_AMOUNT = new BigDecimal("1000000.00");
    private static final BigDecimal OPENING_BALANCE = new BigDecimal("20000000.00");
    private static final String CURRENCY = "VND";
    private static final String PURPOSE = "OTHER";
    private static final String DESCRIPTION = "QA history fixture";

    private static final Duration C3_WINDOW = Duration.ofMinutes(30);
    private static final Duration C4_WINDOW = Duration.ofHours(24);
    private static final Duration RECENT_GAP = Duration.ofMinutes(10);

    /** {@code firstDestination} selects the C3 or the C4 pair; {@code escalated} selects the recent band. */
    private record Leg(String suffix, boolean firstDestination, boolean escalated, Instant completedAt) {
        String reference() {
            return REFERENCE_PREFIX + suffix;
        }

        Instant createdAt() {
            return completedAt.minusSeconds(30);
        }

        BigDecimal amount() {
            return escalated ? ESCALATED_AMOUNT : BASELINE_AMOUNT;
        }
    }

    /** Deadlines reported so the operator knows when the fixture stops matching its intended band. */
    record Expiries(Instant c3ValidUntil, Instant c4ValidUntil) { }

    private LocalQaHistoryFixture() { }

    private static Expiries verifyExisting(JdbcTemplate jdbc, String prefix, Integer existing,
            long sourceCustomerId, long sourceAccountId, long firstDestination, long secondDestination,
            long initiatedByUserId, List<Leg> expectedLegs) {
        if (existing == null || existing != TRANSFER_COUNT) {
            throw new IllegalStateException("QA history fixture is partial; preserve existing data and investigate");
        }
        List<Leg> persisted = jdbc.query("""
                SELECT reference_no, completed_at FROM banking.transfer
                WHERE reference_no LIKE ? ORDER BY reference_no
                """, (row, index) -> {
                    String suffix = row.getString("reference_no").substring(prefix.length());
                    int number = Integer.parseInt(suffix);
                    return new Leg(suffix, number == 1 || number == 3 || number == 5 || number == 7 || number == 8,
                            number == 7 || number == 8, row.getTimestamp("completed_at").toInstant());
                }, prefix + "%");
        if (!persisted.stream().map(leg -> prefix + leg.suffix()).toList()
                .equals(expectedLegs.stream().map(leg -> prefix + leg.suffix()).toList())) {
            throw new IllegalStateException("QA history fixture references are not the expected set");
        }
        Integer matching = jdbc.queryForObject("""
                SELECT count(*) FROM banking.transfer
                WHERE reference_no LIKE ? AND customer_id = ? AND source_account_id = ?
                  AND initiated_by_user_id = ? AND status = 'COMPLETED' AND currency = 'VND'
                  AND destination_account_id = CASE WHEN right(reference_no, 4) IN ('0001','0003','0005','0007','0008')
                    THEN ? ELSE ? END
                  AND amount = CASE WHEN right(reference_no, 4) IN ('0007','0008')
                    THEN 1000000.00 ELSE 100000.00 END
                """, Integer.class, prefix + "%", sourceCustomerId, sourceAccountId,
                initiatedByUserId, firstDestination, secondDestination);
        if (matching == null || matching != TRANSFER_COUNT) {
            throw new IllegalStateException("QA history fixture identity or transfer shape does not match");
        }
        return expiries(persisted, persisted.get(7).completedAt().plus(Duration.ofMinutes(2)));
    }

    /**
     * Writes the snapshot once. A database that already holds the full fixture set is left untouched; a partial
     * set is rejected instead of being completed, because a half-written history has no trusted invariants.
     */
    static Expiries seed(JdbcTemplate jdbc, long sourceCustomerId, long sourceAccountId,
            long firstDestination, long secondDestination, long initiatedByUserId, AuditModuleApi audit,
            Instant now, ZoneId businessZone) {
        Objects.requireNonNull(now, "Seed clock is required");
        List<Leg> legs = legs(now);
        Expiries expiries = expiries(legs, now);

        Integer legacy = jdbc.queryForObject(
                "SELECT count(*) FROM banking.transfer WHERE reference_no LIKE ?", Integer.class,
                LEGACY_REFERENCE_PREFIX + "%");
        Integer existing = jdbc.queryForObject(
                "SELECT count(*) FROM banking.transfer WHERE reference_no LIKE ?", Integer.class,
                REFERENCE_PREFIX + "%");
        if (legacy != null && legacy > 0) {
            if (existing != null && existing > 0) throw new IllegalStateException("Mixed QA history fixture references");
            // Legacy references remain bound to their original audit records.
            return verifyExisting(jdbc, LEGACY_REFERENCE_PREFIX, legacy, sourceCustomerId, sourceAccountId,
                    firstDestination, secondDestination, initiatedByUserId, legs);
        }
        if (existing != null && existing > 0) {
            return verifyExisting(jdbc, REFERENCE_PREFIX, existing, sourceCustomerId, sourceAccountId,
                    firstDestination, secondDestination, initiatedByUserId, legs);
        }

        Integer activity = jdbc.queryForObject("""
                SELECT count(*) FROM banking.transfer
                WHERE source_account_id IN (?, ?, ?) OR destination_account_id IN (?, ?, ?)
                """, Integer.class, sourceAccountId, firstDestination, secondDestination,
                sourceAccountId, firstDestination, secondDestination);
        Integer nonzero = jdbc.queryForObject("""
                SELECT count(*) FROM banking.account WHERE account_id IN (?, ?, ?)
                  AND (available_balance <> 0 OR ledger_balance <> 0)
                """, Integer.class, sourceAccountId, firstDestination, secondDestination);
        if (activity == null || activity != 0 || nonzero == null || nonzero != 0) {
            throw new IllegalStateException("QA history snapshot requires untouched zero-balance fixture accounts");
        }

        Map<String, Object> limit = jdbc.queryForMap("""
                SELECT limit_id, version, per_transaction_limit, daily_limit
                FROM banking.limit_config
                WHERE customer_id = ? AND account_id IS NULL AND status = 'ACTIVE'
                ORDER BY version DESC LIMIT 1
                """, sourceCustomerId);

        setBalances(jdbc, sourceAccountId, OPENING_BALANCE, OPENING_BALANCE);
        setBalances(jdbc, firstDestination, BigDecimal.ZERO, BigDecimal.ZERO);
        setBalances(jdbc, secondDestination, BigDecimal.ZERO, BigDecimal.ZERO);

        BigDecimal sourceAvailable = OPENING_BALANCE;
        BigDecimal sourceLedger = OPENING_BALANCE;
        BigDecimal firstAvailable = BigDecimal.ZERO;
        BigDecimal firstLedger = BigDecimal.ZERO;
        BigDecimal secondAvailable = BigDecimal.ZERO;
        BigDecimal secondLedger = BigDecimal.ZERO;

        var ordered = new ArrayList<>(legs);
        ordered.sort(Comparator.comparing(Leg::completedAt));
        var audits = new ArrayList<Runnable>(TRANSFER_COUNT);

        for (Leg leg : ordered) {
            long destination = leg.firstDestination() ? firstDestination : secondDestination;
            sourceAvailable = sourceAvailable.subtract(leg.amount());
            sourceLedger = sourceLedger.subtract(leg.amount());
            if (leg.firstDestination()) {
                firstAvailable = firstAvailable.add(leg.amount());
                firstLedger = firstLedger.add(leg.amount());
            } else {
                secondAvailable = secondAvailable.add(leg.amount());
                secondLedger = secondLedger.add(leg.amount());
            }
            BigDecimal destinationAvailable = leg.firstDestination() ? firstAvailable : secondAvailable;
            BigDecimal destinationLedger = leg.firstDestination() ? firstLedger : secondLedger;

            long transferId = insertTransfer(jdbc, leg, sourceCustomerId, sourceAccountId, destination,
                    initiatedByUserId);
            insertLedger(jdbc, transferId, sourceAccountId, leg, sourceLedger, "DEBIT", 1);
            insertLedger(jdbc, transferId, destination, leg, destinationLedger, "CREDIT", 2);
            insertMovement(jdbc, transferId, sourceAccountId, destination, leg, sourceAvailable, sourceLedger,
                    destinationAvailable, destinationLedger);
            insertReservation(jdbc, transferId, leg, sourceCustomerId, sourceAccountId, businessZone);
            long usageId = accumulateUsage(jdbc, sourceCustomerId, leg, limit, businessZone);
            insertUsageEffect(jdbc, transferId, leg, usageId, limit);
            long destinationId = destination;
            audits.add(() -> appendAudit(audit, leg, sourceAccountId, destinationId, initiatedByUserId, now));
        }

        setBalances(jdbc, sourceAccountId, sourceAvailable, sourceLedger);
        setBalances(jdbc, firstDestination, firstAvailable, firstLedger);
        setBalances(jdbc, secondDestination, secondAvailable, secondLedger);
        // Audit takes the global chain lock; it must stay the last database phase of this transaction.
        audits.forEach(Runnable::run);
        return expiries;
    }

    /**
     * Six baselines spread over three UTC days (three per destination) plus three recent legs: two escalated
     * transfers for the C3 pair and one baseline transfer for the C4 pair.
     */
    static List<Leg> legs(Instant now) {
        LocalDate today = now.atZone(ZoneOffset.UTC).toLocalDate();
        var result = new ArrayList<Leg>(TRANSFER_COUNT);
        int index = 1;
        for (int daysAgo : new int[]{5, 4, 3}) {
            Instant at = today.minusDays(daysAgo).atTime(LocalTime.of(9, 0)).toInstant(ZoneOffset.UTC);
            result.add(new Leg(suffix(index++), true, false, at));
            result.add(new Leg(suffix(index++), false, false, at.plusSeconds(3600)));
        }
        result.add(new Leg(suffix(index++), true, true, now.minus(RECENT_GAP.plus(Duration.ofMinutes(4)))));
        result.add(new Leg(suffix(index++), true, true, now.minus(Duration.ofMinutes(2))));
        result.add(new Leg(suffix(index), false, false, now.minus(RECENT_GAP)));
        return result;
    }

    private static String suffix(int index) {
        return String.format("%04d", index);
    }

    static Expiries expiries(List<Leg> legs, Instant now) {
        Instant oldestEscalated = legs.stream().filter(Leg::escalated)
                .map(Leg::completedAt).min(Comparator.naturalOrder()).orElseThrow();
        Instant newestRecentBaseline = legs.stream().filter(leg -> !leg.escalated())
                .filter(leg -> !leg.completedAt().isBefore(now.minus(C4_WINDOW)))
                .map(Leg::completedAt).max(Comparator.naturalOrder()).orElseThrow();
        // Both burst transfers must remain in the window; C4 rhythm expires after half the baseline gap.
        return new Expiries(oldestEscalated.plus(C3_WINDOW), newestRecentBaseline.plus(C4_WINDOW.dividedBy(2)));
    }

    private static long insertTransfer(JdbcTemplate jdbc, Leg leg, long customerId, long sourceAccountId,
            long destinationAccountId, long initiatedByUserId) {
        Long id = jdbc.queryForObject("""
                INSERT INTO banking.transfer(reference_no, customer_id, initiated_by_user_id, source_account_id,
                    destination_account_id, amount, currency, description, status, correlation_id,
                    purpose_category, created_at, updated_at, completed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?)
                RETURNING transfer_id
                """, Long.class, leg.reference(), customerId, initiatedByUserId, sourceAccountId,
                destinationAccountId, leg.amount(), CURRENCY, DESCRIPTION, "qa-history-" + leg.reference(),
                PURPOSE, Timestamp.from(leg.createdAt()), Timestamp.from(leg.completedAt()),
                Timestamp.from(leg.completedAt()));
        if (id == null) throw new IllegalStateException("QA history transfer was not inserted");
        return id;
    }

    private static void insertLedger(JdbcTemplate jdbc, long transferId, long accountId, Leg leg,
            BigDecimal balanceAfter, String type, int sequence) {
        jdbc.update("""
                INSERT INTO banking.ledger_entry(transfer_id, account_id, entry_seq, entry_type, amount, currency,
                    balance_after, correlation_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, transferId, accountId, sequence, type, leg.amount(), CURRENCY, balanceAfter,
                "qa-history-" + leg.reference(), Timestamp.from(leg.completedAt()));
    }

    private static void insertMovement(JdbcTemplate jdbc, long transferId, long sourceAccountId, long destination,
            Leg leg, BigDecimal sourceAvailableAfter, BigDecimal sourceLedgerAfter,
            BigDecimal destinationAvailableAfter, BigDecimal destinationLedgerAfter) {
        jdbc.update("""
                INSERT INTO banking.account_transfer_movement(transfer_id, source_account_id, destination_account_id,
                    amount, currency, source_available_after, destination_available_after,
                    source_ledger_after, destination_ledger_after)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, transferId, sourceAccountId, destination, leg.amount(), CURRENCY, sourceAvailableAfter,
                destinationAvailableAfter, sourceLedgerAfter, destinationLedgerAfter);
    }

    private static void insertReservation(JdbcTemplate jdbc, long transferId, Leg leg, long customerId,
            long sourceAccountId, ZoneId businessZone) {
        jdbc.update("""
                INSERT INTO banking.limit_transfer_reservation(transfer_id, customer_id, source_account_id, amount,
                    currency, transfer_created_at, gate_at, t1_date, policy_version, state, terminal_at,
                    terminal_date, effect_count)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'qa-history-fixture', 'SETTLED', ?, ?, 1)
                """, transferId, customerId, sourceAccountId, leg.amount(), CURRENCY,
                Timestamp.from(leg.createdAt()), Timestamp.from(leg.createdAt()),
                leg.createdAt().atZone(businessZone).toLocalDate(), Timestamp.from(leg.completedAt()),
                leg.completedAt().atZone(businessZone).toLocalDate());
    }

    private static long accumulateUsage(JdbcTemplate jdbc, long customerId, Leg leg, Map<String, Object> limit,
            ZoneId businessZone) {
        LocalDate date = leg.completedAt().atZone(businessZone).toLocalDate();
        jdbc.update("""
                INSERT INTO banking.limit_usage(customer_id, account_id, usage_date, currency, used_amount,
                    transfer_count, updated_at)
                VALUES (?, NULL, ?, ?, ?, 1, now())
                ON CONFLICT (customer_id, usage_date) WHERE account_id IS NULL
                DO UPDATE SET used_amount = banking.limit_usage.used_amount + EXCLUDED.used_amount,
                    transfer_count = banking.limit_usage.transfer_count + 1, updated_at = now()
                """, customerId, date, CURRENCY, leg.amount());
        BigDecimal ceiling = (BigDecimal) limit.get("daily_limit");
        BigDecimal used = jdbc.queryForObject("""
                SELECT used_amount FROM banking.limit_usage
                WHERE customer_id = ? AND account_id IS NULL AND usage_date = ?
                """, BigDecimal.class, customerId, date);
        if (used != null && ceiling != null && used.compareTo(ceiling) > 0) {
            throw new IllegalStateException("QA history fixture exceeds the customer daily limit");
        }
        Long usageId = jdbc.queryForObject("""
                SELECT usage_id FROM banking.limit_usage
                WHERE customer_id = ? AND account_id IS NULL AND usage_date = ?
                """, Long.class, customerId, date);
        if (usageId == null) throw new IllegalStateException("QA history usage counter was not created");
        return usageId;
    }

    private static void insertUsageEffect(JdbcTemplate jdbc, long transferId, Leg leg, long usageId,
            Map<String, Object> limit) {
        jdbc.update("""
                INSERT INTO banking.limit_transfer_usage_effect(transfer_id, scope, usage_id, amount_delta,
                    count_delta, config_id, config_version, per_transaction_limit, daily_limit)
                VALUES (?, 'CUSTOMER', ?, ?, 1, ?, ?, ?, ?)
                """, transferId, usageId, leg.amount(), ((Number) limit.get("limit_id")).longValue(),
                ((Number) limit.get("version")).intValue(), limit.get("per_transaction_limit"),
                limit.get("daily_limit"));
    }

    /** Audit is appended under the real seed clock; the historical times stay inside the state snapshot. */
    private static void appendAudit(AuditModuleApi audit, Leg leg, long sourceAccountId, long destinationAccountId,
            long initiatedByUserId, Instant now) {
        var before = Map.<String, Object>of("status", "PENDING");
        var after = new LinkedHashMap<String, Object>();
        after.put("reference", leg.reference());
        after.put("status", "COMPLETED");
        after.put("sourceAccountId", Long.toString(sourceAccountId));
        after.put("destinationAccountId", Long.toString(destinationAccountId));
        after.put("amount", leg.amount().setScale(2).toPlainString());
        after.put("currency", CURRENCY);
        after.put("createdAt", leg.createdAt().toString());
        after.put("completedAt", leg.completedAt().toString());
        audit.recordInTransaction(new AuditEvent(AuditAction.TRANSFER_COMPLETED, AuditActorType.USER,
                initiatedByUserId, "CUSTOMER", "TRANSFER", leg.reference(), before, after, leg.amount(), CURRENCY,
                AuditOutcome.SUCCESS, "qa-history-" + leg.reference(), null, null, now));
    }

    private static void setBalances(JdbcTemplate jdbc, long accountId, BigDecimal available, BigDecimal ledger) {
        jdbc.update("""
                UPDATE banking.account SET available_balance = ?, ledger_balance = ?, updated_at = now()
                WHERE account_id = ?
                """, available, ledger, accountId);
    }
}

package com.simulatedbank.transfercandidate.web;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.fraud.api.AdvisoryAssessmentTracePort;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import com.simulatedbank.banking.transfer.application.TransactionHistory;
import com.simulatedbank.banking.transfer.application.TransferActor;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.Destination;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.DestinationType;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.OptionalDouble;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import org.springframework.dao.QueryTimeoutException;

/** Read-only advisory; source ownership is checked before history is accessed. */
public final class TransferRiskAssessment {
    /**
     * Total advisory budget. The remote classifier measurably needs 0.5-2 s per answer, so a shorter
     * budget would make SystemOne structurally unable to contribute. The confirm button is never
     * gated on this call, so a slower answer costs latency, not the user's ability to proceed.
     */
    static final Duration DEFAULT_BUDGET = Duration.ofMillis(2000);
    /** Tail kept back from the classifier so the rule answer can still be returned. */
    private static final Duration RESERVE = Duration.ofMillis(100);
    private static final PreTransferAdvisoryService.Result UNAVAILABLE = new PreTransferAdvisoryService.Result(
            PreTransferAdvisoryService.Status.UNAVAILABLE, OptionalDouble.empty(), List.of(), List.of());
    private final Semaphore capacity = new Semaphore(2);
    private final AccountQuery accounts;
    private final TransactionHistory history;
    private final Clock clock;
    private final PreTransferAdvisoryService advisory;
    private final Duration budget;
    private final AdvisoryAssessmentTracePort tracePort;

    public TransferRiskAssessment(AccountQuery accounts, TransactionHistory history, Clock clock,
                                 PreTransferAdvisoryService advisory) {
        this(accounts, history, clock, advisory, DEFAULT_BUDGET, AdvisoryAssessmentTracePort.NO_OP);
    }

    public TransferRiskAssessment(AccountQuery accounts, TransactionHistory history, Clock clock,
                                 PreTransferAdvisoryService advisory, Duration budget) {
        this(accounts, history, clock, advisory, budget, AdvisoryAssessmentTracePort.NO_OP);
    }

    public TransferRiskAssessment(AccountQuery accounts, TransactionHistory history, Clock clock,
                                 PreTransferAdvisoryService advisory, Duration budget,
                                 AdvisoryAssessmentTracePort tracePort) {
        this.accounts = Objects.requireNonNull(accounts);
        this.history = Objects.requireNonNull(history);
        this.clock = Objects.requireNonNull(clock);
        this.advisory = Objects.requireNonNull(advisory);
        this.budget = Objects.requireNonNull(budget);
        this.tracePort = Objects.requireNonNull(tracePort);
    }

    public PreTransferAdvisoryService.Result assess(TransferActor actor, String sourceId,
                                                    String destinationId, BigDecimal amount) {
        return assess(actor, sourceId, new Destination(DestinationType.ACCOUNT_ID, destinationId), amount);
    }

    public PreTransferAdvisoryService.Result assess(TransferActor actor, String sourceId,
                                                    Destination destination, BigDecimal amount) {
        return assess(actor, sourceId, destination, amount, true);
    }

    public PreTransferAdvisoryService.Result assess(TransferActor actor, String sourceId,
            Destination destination, BigDecimal amount, boolean includeClassifier) {
        return assess(actor, sourceId, destination, amount, includeClassifier, "UNKNOWN");
    }

    public PreTransferAdvisoryService.Result assess(TransferActor actor, String sourceId,
            Destination destination, BigDecimal amount, boolean includeClassifier, String purposeCategory) {
        return assess(actor, sourceId, destination, amount, includeClassifier, purposeCategory, null);
    }

    public PreTransferAdvisoryService.Result assess(TransferActor actor, String sourceId,
            Destination destination, BigDecimal amount, boolean includeClassifier, String purposeCategory,
            String draftId) {
        com.simulatedbank.banking.transfer.domain.TransferPurpose.valueOf(purposeCategory);
        if (actor.customerId() == null || !actor.hasAuthority("ROLE_CUSTOMER")
                || !actor.hasAuthority("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        long source = parseId(sourceId);
        if (amount == null || amount.signum() <= 0) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        String resolvedDraftId = (draftId == null || draftId.isBlank()) ? UUID.randomUUID().toString() : draftId;
        if (!capacity.tryAcquire()) return UNAVAILABLE;
        long deadline = System.nanoTime() + budget.toNanos();
        try {
            return assessWithinBudget(actor, source, destination, amount, deadline, includeClassifier,
                    purposeCategory, resolvedDraftId);
        } catch (QueryTimeoutException timeout) {
            return UNAVAILABLE;
        } finally {
            capacity.release();
        }
    }

    private PreTransferAdvisoryService.Result assessWithinBudget(TransferActor actor, long source,
            Destination destination, BigDecimal amount, long deadline, boolean includeClassifier,
            String purposeCategory, String draftId) {
        accounts.assertOwnership(source, actor.customerId(), actor.correlationId());
        if (deadline - System.nanoTime() <= 0) return UNAVAILABLE;
        var destinationAccount = lookup(destination)
                .orElseThrow(() -> new BankingBusinessException(ErrorCode.ACCOUNT_NOT_FOUND));
        long destinationId = destinationAccount.accountId();
        if (source == destinationId) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        if (destinationAccount.status() != AccountQuery.Status.ACTIVE) {
            throw new BankingBusinessException(ErrorCode.ACCOUNT_INACTIVE);
        }
        var now = clock.instant();
        Long ageDays = accounts.findAccountOpenedAt(destinationId)
                .filter(opened -> !opened.isAfter(now))
                .map(opened -> Duration.between(opened, now).toDays()).orElse(null);
        long remaining = deadline - System.nanoTime();
        if (remaining <= 0) return UNAVAILABLE;
        var facts = history.advisory(actor.customerId(), source, destinationId,
                now.minus(Duration.ofDays(90)), now, Duration.ofNanos(remaining));
        if (deadline - System.nanoTime() <= 0) return UNAVAILABLE;
        var activity = facts.activity();
        boolean sameCustomer = destinationAccount.customerId() == actor.customerId();
        var context = new PreTransferAdvisoryService.Context(sameCustomer,
                ageDays, activity == null ? null : activity.transfersToRecipient(),
                activity == null ? null : activity.amountToRecipient(),
                activity == null ? null : activity.incomingCount(),
                activity == null ? null : activity.distinctSenders(),
                activity == null ? null : activity.incomingAmount(),
                activity == null ? null : activity.customerCount10m(),
                activity == null ? null : activity.customerAmount10m(),
                activity == null ? null : activity.distinctRecipients10m(),
                activity == null ? null : activity.historicalMaxCount10m());
        var features = new PreTransferAdvisoryService.Features(amount, facts.medianAmount(),
                facts.historyCount(), facts.recipientTransferCount(), context, purposeCategory);
        // The classifier gets only what is left of the advisory budget, less a tail reserved for
        // building and returning the answer. Without the reserve, an external call that burns the
        // whole budget would report UNAVAILABLE even though the rule already had a warning.
        long classifierBudget = deadline - System.nanoTime() - RESERVE.toNanos();
        var detailed = advisory.assessDetailed(features, Duration.ofNanos(Math.max(0, classifierBudget)), includeClassifier);
        var result = detailed.result();
        if (deadline - System.nanoTime() <= 0) {
            recordTraceFailOpen(actor, source, destinationId, sameCustomer, amount, purposeCategory,
                    draftId, includeClassifier, features, UNAVAILABLE, detailed.trace(), now);
            return UNAVAILABLE;
        }
        recordTraceFailOpen(actor, source, destinationId, sameCustomer, amount, purposeCategory,
                draftId, includeClassifier, features, result, detailed.trace(), now);
        return result;
    }

    private void recordTraceFailOpen(TransferActor actor, long sourceId, long destinationId, boolean sameCustomer,
            BigDecimal amount, String purposeCategory, String draftId, boolean includeClassifier,
            PreTransferAdvisoryService.Features features, PreTransferAdvisoryService.Result result,
            PreTransferAdvisoryService.TraceDetails trace, java.time.Instant now) {
        try {
            var featureMap = new LinkedHashMap<String, Object>();
            featureMap.put("historyCount", features.historyCount());
            featureMap.put("historyMedianAmount", features.medianAmount());
            featureMap.put("recipientIsNew", features.recipientTransferCount() == 0);
            featureMap.put("priorRecipientTransfers", features.recipientTransferCount());
            featureMap.put("destinationIsSameCustomer", sameCustomer);
            featureMap.put("destinationAgeDays", features.context().destinationAgeDays());
            featureMap.put("transfersToRecipient24h", features.context().transfersToRecipient24h());
            featureMap.put("amountToRecipient24h", features.context().amountToRecipient24h());
            featureMap.put("recipientIncomingCount24h", features.context().incomingCount24h());
            featureMap.put("recipientDistinctSenders24h", features.context().distinctSenders24h());
            featureMap.put("recipientIncomingAmount24h", features.context().incomingAmount24h());
            featureMap.put("customerTransferCount10m", features.context().customerCount10m());
            featureMap.put("customerTransferAmount10m", features.context().customerAmount10m());
            featureMap.put("customerDistinctRecipients10m", features.context().distinctRecipients10m());
            featureMap.put("historicalMaxTransferCount10m", features.context().historicalMaxCount10m());

            Map<String, Object> policySnapshot = null;
            Integer policyVersion = null;
            if (trace.rulePolicy() != null) {
                var p = trace.rulePolicy();
                policyVersion = p.version();
                policySnapshot = new LinkedHashMap<>();
                policySnapshot.put("amountMultiplier", p.amountMultiplier());
                policySnapshot.put("minimumHistory", p.minimumHistory());
                policySnapshot.put("recipientCountThreshold", p.recipientCountThreshold());
                policySnapshot.put("burstMinimumCount", p.burstMinimumCount());
                policySnapshot.put("recipientWindowSeconds", 86400);
                policySnapshot.put("burstWindowSeconds", 600);
            }

            Double classifierScore = "SUCCESS".equals(trace.classifierStatus().name())
                    && result.systemOneScore().isPresent()
                    ? result.systemOneScore().getAsDouble()
                    : null;

            tracePort.recordAsync(new AdvisoryAssessmentTracePort.TraceRecord(
                    draftId,
                    includeClassifier ? "COMBINED" : "RULE_ONLY",
                    actor.customerId(),
                    actor.userId(),
                    sourceId,
                    destinationId,
                    sameCustomer,
                    amount,
                    "VND",
                    purposeCategory,
                    PreTransferAdvisoryService.FEATURE_VERSION,
                    featureMap,
                    trace.ruleStatus().name(),
                    trace.ruleReasons().stream().map(Enum::name).toList(),
                    policyVersion,
                    policySnapshot,
                    trace.classifierStatus().name(),
                    trace.classifierModel(),
                    trace.promptVersion(),
                    trace.classifierConfigVersion(),
                    trace.classifierThreshold(),
                    trace.classifierHttpStatus(),
                    classifierScore,
                    trace.ruleDurationMs(),
                    trace.classifierDurationMs(),
                    trace.totalDurationMs(),
                    result.status().name(),
                    result.sources(),
                    actor.correlationId() == null ? UUID.randomUUID().toString() : actor.correlationId(),
                    actor.requestId(),
                    now));
        } catch (RuntimeException ex) {
            org.slf4j.LoggerFactory.getLogger(TransferRiskAssessment.class)
                    .warn("ADVISORY_TRACE_PREPARE_FAILED reason={}", ex.getClass().getSimpleName(), ex);
            // Trace persistence is strictly fail-open and must never affect customer advisory or transfer.
        }
    }

    /** Advisory must not score a transfer the money path would reject for an inactive destination. */
    private java.util.Optional<AccountQuery.AccountSnapshot> lookup(Destination destination) {
        return destination.type() == DestinationType.ACCOUNT_ID
                ? accounts.findAccount(parseId(destination.value()))
                : accounts.resolveDestination(destination.value());
    }

    private static long parseId(String value) {
        try {
            long id = Long.parseLong(value);
            if (id > 0 && value.matches("[1-9][0-9]{0,18}")) return id;
        } catch (RuntimeException ignored) { }
        throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
    }
}

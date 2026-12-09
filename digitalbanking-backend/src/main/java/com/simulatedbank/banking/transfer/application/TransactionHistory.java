package com.simulatedbank.banking.transfer.application;

import com.simulatedbank.banking.common.config.ApiPage;
import com.simulatedbank.banking.transfer.domain.TransferStatus;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

/** Read-only history projection. The HTTP use case resolves scope before calling the port. */
public interface TransactionHistory {
    ApiPage<Item> list(Filter filter);

    /** Scope the statement timeout to this read using the remaining advisory budget. */
    AdvisoryFeatures advisory(long customerId, long sourceAccountId, long destinationAccountId,
                              Instant from, Instant to, Duration statementBudget);

    record AdvisoryFeatures(BigDecimal medianAmount, int historyCount, int recipientTransferCount,
                            AdvisoryActivity activity) {
        public AdvisoryFeatures(BigDecimal medianAmount, int historyCount, int recipientTransferCount) {
            this(medianAmount, historyCount, recipientTransferCount, null);
        }
        public AdvisoryFeatures {
            if (historyCount < 0 || recipientTransferCount < 0 || recipientTransferCount > historyCount
                    || (medianAmount != null && medianAmount.signum() <= 0)) {
                throw new IllegalArgumentException("Invalid advisory history");
            }
        }
    }

    /** Exact completed activity in the preceding 24 hours, excluding the current draft. */
    record AdvisoryActivity(int transfersToRecipient, BigDecimal amountToRecipient,
                            int incomingCount, int distinctSenders, BigDecimal incomingAmount,
                            int customerCount10m, BigDecimal customerAmount10m, int distinctRecipients10m,
                            int historicalMaxCount10m) {
        public AdvisoryActivity {
            if (transfersToRecipient < 0 || incomingCount < 0 || distinctSenders < 0
                    || distinctSenders > incomingCount || amountToRecipient == null || incomingAmount == null
                    || amountToRecipient.signum() < 0 || incomingAmount.signum() < 0
                    || customerCount10m < 0 || customerAmount10m == null || customerAmount10m.signum() < 0
                    || distinctRecipients10m < 0 || historicalMaxCount10m < 0) {
                throw new IllegalArgumentException("Invalid advisory activity");
            }
        }
    }

    /** Isolated shadow projection. Empty means not provided, not zero activity. */
    default java.util.Optional<PairShadowFeatures> advisoryPairShadow(long customerId, long sourceAccountId,
            long destinationAccountId, Instant from, Instant to, Duration budget) {
        return java.util.Optional.empty();
    }

    record PairShadowFeatures(int priorCount24h, BigDecimal priorSum24h, double weightedCount24h,
                              BigDecimal weightedSum24h, Long latestAgeSeconds, BigDecimal latestAmount,
                              int baselineCount, int baselineDays, BigDecimal baselineMedian) { }

    /** Candidate scenario projection: each bounded input records its own completeness. */
    default java.util.Optional<ScenarioFacts> advisoryScenarioFacts(long customerId, long sourceAccountId,
            long destinationAccountId, BigDecimal amount, Instant from, Instant to, Duration budget,
            Duration incomingWindow, Duration burstWindow, BigDecimal incomingTolerance) {
        return java.util.Optional.empty();
    }

    record ScenarioFacts(int sourceCount, int recipientCount, BigDecimal sourceMedian,
            boolean pairComplete, int pairRecentCount, BigDecimal pairRecentSum, Long latestAgeSeconds,
            BigDecimal latestAmount, int pairBaselineCount, int pairBaselineDays, BigDecimal pairMedian,
            Long pairMedianGapSeconds, int burstCount, BigDecimal burstSum,
            boolean incomingComplete, int incomingMatches, Boolean incomingSameCustomer,
            Boolean distinctCounterparty) { }

    /** Exact completed 24h recipient activity in W0 = [T - 24h, T) split by verified ownership. */
    record RecipientCurrentWindow24h(
            int externalIncomingCount24h,
            BigDecimal externalIncomingAmount24h,
            int externalDistinctSenders24h,
            int externalOutgoingCount24h,
            BigDecimal externalOutgoingAmount24h,
            int externalDistinctRecipients24h,
            int sameOwnerIncomingCount24h,
            int sameOwnerOutgoingCount24h) { }

    /** One eligible full 24h baseline window Wi = [T - (i+1)*24h, T - i*24h) where openedAt <= start(Wi). */
    record RecipientBaselineWindow24h(
            int windowIndex,
            int externalIncomingCount,
            BigDecimal externalIncomingAmount,
            int externalOutgoingCount,
            BigDecimal externalOutgoingAmount) { }

    /** Bounded projection for recipient W0 and up to 30 prior full 24h windows (read-only). */
    record RecipientActivityProjection(
            boolean currentWindowComplete,
            RecipientCurrentWindow24h currentWindow,
            boolean baselineQueryComplete,
            List<RecipientBaselineWindow24h> baselineWindows) { }

    /** Read-only recipient activity projection scoped to remaining advisory budget. */
    default java.util.Optional<RecipientActivityProjection> advisoryRecipientActivity(
            long recipientAccountId, long recipientOwnerId, Instant openedAt,
            Instant evaluationTime, Duration statementBudget) {
        return java.util.Optional.empty();
    }

    enum Direction { DEBIT, CREDIT, INTERNAL }

    record Counterparty(String displayName, String accountNumberMasked) {
        public static Counterparty withLast4(String last4) {
            return new Counterparty("Tài khoản •" + last4, "**** **** " + last4);
        }
    }

    record Item(String reference, Direction direction, String amount, String currency, String status,
                       Counterparty counterparty, String description, Instant createdAt, Instant completedAt,
                       String purposeCategory) {
        public Item(String reference, Direction direction, String amount, String currency, String status,
                    Counterparty counterparty, String description, Instant createdAt, Instant completedAt) {
            this(reference, direction, amount, currency, status, counterparty, description, createdAt, completedAt, "UNKNOWN");
        }
    }

    record Filter(Long customerId, Long accountId, TransferStatus status, Direction direction,
                         BigDecimal minAmount, BigDecimal maxAmount, boolean accountPerspective, String sort, ApiPage.Window window) {}

}

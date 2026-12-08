package com.simulatedbank.banking.fraud.api;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.OptionalDouble;

/** Fraud-owned evaluation of bank-derived draft features. Does not authorize payment. */
public interface PreTransferAdvisory {
    String FEATURE_VERSION = "internal-advisory-v2";

    DetailedResult assessDetailed(Features features, Duration remaining, boolean includeClassifier);

    enum Reason { NEW_RECIPIENT, AMOUNT_ABOVE_BASELINE, RECIPIENT_CUMULATIVE_AMOUNT,
        RECIPIENT_HIGH_FREQUENCY, UNUSUAL_TRANSFER_BURST }
    enum ClassifierStatus { DISABLED, SKIPPED, SUCCESS, TIMEOUT, HTTP_ERROR, INVALID_RESPONSE }

    record Features(BigDecimal amount, BigDecimal medianAmount, int historyCount,
                           int recipientTransferCount, Context context, String purposeCategory) {
        public Features(BigDecimal amount, BigDecimal medianAmount, int historyCount, int recipientTransferCount) {
            this(amount, medianAmount, historyCount, recipientTransferCount, Context.unknown(), "UNKNOWN");
        }

        public Features {
            Objects.requireNonNull(amount);
            Objects.requireNonNull(context);
            Objects.requireNonNull(purposeCategory);
            if (amount.signum() <= 0 || historyCount < 0 || recipientTransferCount < 0
                    || recipientTransferCount > historyCount
                    || (medianAmount != null && medianAmount.signum() <= 0)) {
                throw new IllegalArgumentException("Invalid advisory features");
            }
        }
    }

    /** Minimized bank-derived context. Null aggregates mean unknown, never zero activity. */
    record Context(Boolean sameCustomer, Long destinationAgeDays, Integer transfersToRecipient24h,
                          BigDecimal amountToRecipient24h, Integer incomingCount24h,
                          Integer distinctSenders24h, BigDecimal incomingAmount24h,
                          Integer customerCount10m, BigDecimal customerAmount10m, Integer distinctRecipients10m,
                          Integer historicalMaxCount10m) {
        public Context {
            if ((destinationAgeDays != null && destinationAgeDays < 0)
                    || (transfersToRecipient24h != null && transfersToRecipient24h < 0)
                    || (incomingCount24h != null && incomingCount24h < 0)
                    || (distinctSenders24h != null && distinctSenders24h < 0)
                    || (amountToRecipient24h != null && amountToRecipient24h.signum() < 0)
                    || (incomingAmount24h != null && incomingAmount24h.signum() < 0)
                    || (transfersToRecipient24h != null && amountToRecipient24h == null)
                    || (customerCount10m != null && (customerCount10m < 0 || customerAmount10m == null
                        || customerAmount10m.signum() < 0 || historicalMaxCount10m == null
                        || historicalMaxCount10m < 0))
                    || (distinctRecipients10m != null && distinctRecipients10m < 0)) {
                throw new IllegalArgumentException("Invalid advisory context");
            }
        }

        public static Context unknown() {
            return new Context(null, null, null, null, null, null, null, null, null, null, null);
        }
    }

    enum Status { WARNING, NO_WARNING, INSUFFICIENT_HISTORY, UNAVAILABLE }
    record Result(Status status, OptionalDouble systemOneScore, List<String> sources,
                         List<Reason> reasons) { }
    record TraceDetails(
            Status ruleStatus,
            List<Reason> ruleReasons,
            AdvisoryThresholdQuery.RulePolicy rulePolicy,
            ClassifierStatus classifierStatus,
            String classifierModel,
            String promptVersion,
            Integer classifierConfigVersion,
            Double classifierThreshold,
            Integer classifierHttpStatus,
            int ruleDurationMs,
            Integer classifierDurationMs,
            int totalDurationMs) { }
    record DetailedResult(Result result, TraceDetails trace) { }
}

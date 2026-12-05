package com.simulatedbank.banking.fraud.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Public Fraud API for recording pre-transfer advisory traces and deterministically binding them
 * to a confirmed transfer. Always fail-open for customer-facing paths.
 */
public interface AdvisoryAssessmentTracePort {

    AdvisoryAssessmentTracePort NO_OP = new AdvisoryAssessmentTracePort() {
        @Override
        public void recordAsync(TraceRecord record) { }

        @Override
        public void linkTransfer(TransferLinkCommand command) { }
    };

    void recordAsync(TraceRecord record);

    void linkTransfer(TransferLinkCommand command);

    record TraceRecord(
            String draftId,
            String evaluationPhase,
            long customerId,
            long actorUserId,
            long sourceAccountId,
            Long destinationAccountId,
            Boolean destinationSameCustomer,
            BigDecimal amount,
            String currency,
            String purposeCategory,
            String featureVersion,
            Map<String, Object> featureSnapshot,
            String ruleStatus,
            List<String> ruleReasons,
            Integer rulePolicyVersion,
            Map<String, Object> rulePolicySnapshot,
            String classifierStatus,
            String classifierModel,
            String promptVersion,
            Integer classifierConfigVersion,
            Double classifierThreshold,
            Integer classifierHttpStatus,
            Double classifierScore,
            int ruleDurationMs,
            Integer classifierDurationMs,
            int totalDurationMs,
            String finalStatus,
            List<String> contributingSources,
            String correlationId,
            String requestId,
            Instant assessedAt) { }

    record TransferLinkCommand(
            long customerId,
            String draftId,
            long sourceAccountId,
            long destinationAccountId,
            BigDecimal amount,
            String currency,
            String purposeCategory,
            long transferId,
            String transferReference) { }
}

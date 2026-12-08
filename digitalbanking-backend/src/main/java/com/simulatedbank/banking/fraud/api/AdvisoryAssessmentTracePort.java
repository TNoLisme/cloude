package com.simulatedbank.banking.fraud.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/** Fraud-owned asynchronous writer for advisory traces. */
@FunctionalInterface
public interface AdvisoryAssessmentTracePort {

    AdvisoryAssessmentTracePort NO_OP = record -> { };

    void recordAsync(TraceRecord record);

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
}

package com.simulatedbank.banking.fraud.application.port;

import com.simulatedbank.banking.common.config.ApiPage;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public interface AdvisoryAssessmentQuery {

    ApiPage<Summary> search(ApiPage.Window window, String sort, SearchFilter filter);

    Detail get(long assessmentId);

    record SearchFilter(
            String status,
            String classifierStatus,
            String evaluationPhase,
            Long customerId,
            Long assessmentId,
            String draftId,
            String correlationId,
            String transferReference) { }

    record Summary(
            String assessmentId,
            String draftId,
            String evaluationPhase,
            String customerId,
            String sourceAccountId,
            String sourceAccountMasked,
            String destinationAccountId,
            String destinationAccountMasked,
            String amount,
            String currency,
            String purposeCategory,
            boolean purposeSelfDeclared,
            String finalStatus,
            String ruleStatus,
            List<String> ruleReasons,
            String classifierStatus,
            Double classifierScore,
            List<String> contributingSources,
            int totalDurationMs,
            Instant assessedAt,
            String correlationId,
            String transferReference,
            String warningLevel,
            String decisionSource) {
        public Summary(
                String assessmentId,
                String draftId,
                String evaluationPhase,
                String customerId,
                String sourceAccountId,
                String sourceAccountMasked,
                String destinationAccountId,
                String destinationAccountMasked,
                String amount,
                String currency,
                String purposeCategory,
                boolean purposeSelfDeclared,
                String finalStatus,
                String ruleStatus,
                List<String> ruleReasons,
                String classifierStatus,
                Double classifierScore,
                List<String> contributingSources,
                int totalDurationMs,
                Instant assessedAt,
                String correlationId,
                String transferReference) {
            this(assessmentId, draftId, evaluationPhase, customerId, sourceAccountId, sourceAccountMasked,
                    destinationAccountId, destinationAccountMasked, amount, currency, purposeCategory,
                    purposeSelfDeclared, finalStatus, ruleStatus, ruleReasons, classifierStatus,
                    classifierScore, contributingSources, totalDurationMs, assessedAt, correlationId,
                    transferReference, null, null);
        }
    }

    record Explanation(
            String summaryCode,
            boolean ruleEvaluated,
            List<String> ruleMatchedReasons,
            boolean classifierParticipated,
            boolean classifierTriggered,
            String finalDecisionBasis) { }

    record Detail(
            String assessmentId,
            String draftId,
            String evaluationPhase,
            String customerId,
            String sourceAccountId,
            String sourceAccountMasked,
            String destinationAccountId,
            String destinationAccountMasked,
            String amount,
            String currency,
            String purposeCategory,
            boolean purposeSelfDeclared,
            String finalStatus,
            String ruleStatus,
            List<String> ruleReasons,
            String classifierStatus,
            Double classifierScore,
            List<String> contributingSources,
            int totalDurationMs,
            Instant assessedAt,
            String correlationId,
            String transferReference,
            String actorUserId,
            String requestId,
            Boolean destinationSameCustomer,
            String featureVersion,
            Map<String, Object> featureSnapshot,
            Integer rulePolicyVersion,
            Map<String, Object> rulePolicySnapshot,
            String classifierModel,
            String promptVersion,
            Integer classifierConfigVersion,
            Double classifierThreshold,
            Double classifierRedThreshold,
            Integer classifierHttpStatus,
            int ruleDurationMs,
            Integer classifierDurationMs,
            String warningLevel,
            String decisionSource,
            Explanation explanation,
            List<Summary> relatedPasses) { }
}

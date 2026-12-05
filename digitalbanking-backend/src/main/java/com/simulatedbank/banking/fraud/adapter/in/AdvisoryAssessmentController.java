package com.simulatedbank.banking.fraud.adapter.in;

import com.simulatedbank.banking.common.config.ApiPage;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.fraud.application.port.AdvisoryAssessmentQuery;
import com.simulatedbank.banking.fraud.domain.AdvisoryClassifier;
import com.simulatedbank.banking.fraud.domain.PreTransferAdvisoryService;
import java.time.Clock;
import java.time.Instant;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Read-only admin/ops/auditor trace endpoint for pre-transfer Rule + SystemOne advisory. */
@RestController
@RequestMapping("/api/v1/admin/advisory-assessments")
@ConditionalOnProperty(name = "app.fraud.enabled", havingValue = "true", matchIfMissing = true)
public class AdvisoryAssessmentController {
    private static final String TOKEN = "[A-Za-z0-9._:-]{1,64}";
    private static final String REFERENCE = "TXN[0-9]{8}[A-Z0-9]{8,20}";

    private final AdvisoryAssessmentQuery queries;
    private final Clock clock;

    public AdvisoryAssessmentController(AdvisoryAssessmentQuery queries, Clock clock) {
        this.queries = queries;
        this.clock = clock;
    }

    @GetMapping
    public ApiPage<AdvisoryAssessmentQuery.Summary> list(
            @RequestParam(required = false) PreTransferAdvisoryService.Status status,
            @RequestParam(required = false) AdvisoryClassifier.ClassifierStatus classifierStatus,
            @RequestParam(required = false) String evaluationPhase,
            @RequestParam(required = false) Long customerId,
            @RequestParam(required = false) Long assessmentId,
            @RequestParam(required = false) String draftId,
            @RequestParam(required = false) String correlationId,
            @RequestParam(required = false) String transferReference,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "assessedAt,desc") String sort) {
        if ((customerId != null && customerId <= 0)
                || (assessmentId != null && assessmentId <= 0)
                || (evaluationPhase != null && !("RULE_ONLY".equals(evaluationPhase) || "COMBINED".equals(evaluationPhase)))
                || (draftId != null && !draftId.matches(TOKEN))
                || (correlationId != null && !correlationId.matches(TOKEN))
                || (transferReference != null && !transferReference.matches(REFERENCE))) {
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        }
        return queries.search(
                ApiPage.Window.resolve(from, to, page, size, clock.instant()),
                sort,
                new AdvisoryAssessmentQuery.SearchFilter(
                        status == null ? null : status.name(),
                        classifierStatus == null ? null : classifierStatus.name(),
                        evaluationPhase,
                        customerId,
                        assessmentId,
                        draftId,
                        correlationId,
                        transferReference));
    }

    @GetMapping("/{id}")
    public AdvisoryAssessmentQuery.Detail get(@PathVariable long id) {
        if (id <= 0) {
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        }
        return queries.get(id);
    }
}

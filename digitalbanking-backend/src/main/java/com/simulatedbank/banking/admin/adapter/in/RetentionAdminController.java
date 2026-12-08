package com.simulatedbank.banking.admin.adapter.in;

import com.simulatedbank.banking.admin.application.*;
import com.simulatedbank.banking.admin.domain.ApprovalRequestType;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/retention/holds")
@ConditionalOnProperty(
        name = {"app.admin.enabled", "app.identity.enabled", "app.audit.enabled"},
        havingValue = "true",
        matchIfMissing = true)
public class RetentionAdminController {
    private final RetentionHoldProposalService proposals;
    private final ApprovalDecisionService decisions;

    public RetentionAdminController(
            RetentionHoldProposalService proposals, ApprovalDecisionService decisions) {
        this.proposals = proposals;
        this.decisions = decisions;
    }

    public record Hold(
            @NotBlank @Pattern(regexp = "PLACE|RELEASE") String operation,
            @Pattern(regexp = "[0-9a-fA-F-]{36}") String holdId,
            @NotBlank @Pattern(regexp = "CUSTOMER|ACCOUNT|TRANSFER|AUDIT_LOG|DATA_SCOPE")
                    String scopeType,
            @NotBlank @Size(max = 64) String scopeId,
            @NotBlank @Pattern(regexp = "INVESTIGATION|DISPUTE|LEGAL_REQUEST") String reasonCode) {}

    @PostMapping
    public org.springframework.http.ResponseEntity<?> propose(
            @Valid @RequestBody Hold body,
            @RequestHeader(name = "Idempotency-Key", required = false) String key,
            @RequestHeader(name = "X-Step-Up-Challenge", required = false) String challenge,
            HttpServletRequest request) {
        var result =
                proposals.propose(
                        new RetentionHoldProposalService.Command(
                                body.operation(),
                                body.holdId(),
                                body.scopeType(),
                                body.scopeId(),
                                body.reasonCode(),
                                key,
                                challenge,
                                AdminHttpSupport.correlation(request),
                                AdminHttpSupport.requestId(request)));
        return AdminHttpSupport.response(
                result.responseStatus(),
                result.responseBody(),
                result.replayed(),
                result.approvalId());
    }

    @PostMapping("/{id}/approve")
    public org.springframework.http.ResponseEntity<?> decide(
            @PathVariable String id,
            @RequestBody ApprovalDecisionHttpRequest body,
            @RequestHeader(name = "Idempotency-Key", required = false) String key,
            @RequestHeader(name = "X-Step-Up-Challenge", required = false) String challenge,
            HttpServletRequest request) {
        AdminHttpSupport.requiredBody(body);
        var result =
                decisions.decide(
                        new ApprovalDecisionService.DecisionCommand(
                                AdminHttpSupport.id(id),
                                ApprovalRequestType.RETENTION_HOLD,
                                AdminHttpSupport.decision(body.decision()),
                                body.decisionNote(),
                                challenge,
                                AdminHttpSupport.correlation(request),
                                AdminHttpSupport.requestId(request),
                                key));
        return AdminHttpSupport.response(
                result.responseStatus(), result.responseBody(), result.replayed(), null);
    }
}

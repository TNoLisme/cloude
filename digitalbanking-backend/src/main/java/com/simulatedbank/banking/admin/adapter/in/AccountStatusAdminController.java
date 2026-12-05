package com.simulatedbank.banking.admin.adapter.in;

import com.simulatedbank.banking.admin.application.*;
import com.simulatedbank.banking.admin.domain.ApprovalRequestType;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@ConditionalOnProperty(
        name = {
            "app.admin.enabled",
            "app.identity.enabled",
            "app.audit.enabled",
            "app.account.enabled"
        },
        havingValue = "true",
        matchIfMissing = true)
public class AccountStatusAdminController {
    private final AccountStatusProposalService proposals;
    private final ApprovalDecisionService decisions;

    public AccountStatusAdminController(
            AccountStatusProposalService proposals, ApprovalDecisionService decisions) {
        this.proposals = proposals;
        this.decisions = decisions;
    }

    public record Status(
            @NotBlank @Pattern(regexp = "ACTIVE|LOCKED|CLOSED") String status,
            @NotBlank @Pattern(regexp = "SECURITY_REVIEW|CUSTOMER_REQUEST|OPERATIONS")
                    String reasonCode) {}

    @PostMapping("/accounts/{accountId}/status")
    public org.springframework.http.ResponseEntity<?> propose(
            @PathVariable String accountId,
            @Valid @RequestBody Status body,
            @RequestHeader(name = "Idempotency-Key", required = false) String key,
            @RequestHeader(name = "X-Step-Up-Challenge", required = false) String challenge,
            HttpServletRequest request) {
        var result =
                proposals.propose(
                        new AccountStatusProposalService.Command(
                                AdminHttpSupport.id(accountId),
                                body.status(),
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

    @PostMapping("/account-status/{id}/approve")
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
                                ApprovalRequestType.ACCOUNT_STATUS_CHANGE,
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

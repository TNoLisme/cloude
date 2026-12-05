package com.simulatedbank.banking.admin.application;

import com.simulatedbank.banking.account.api.AccountStatusCommand;
import com.simulatedbank.banking.admin.application.port.ApprovalRequestStore;
import com.simulatedbank.banking.admin.application.stepup.AdminProposalStepUpBinding;
import com.simulatedbank.banking.admin.domain.*;
import com.simulatedbank.banking.common.error.*;
import com.simulatedbank.banking.identity.api.StepUpChallengePort;
import com.simulatedbank.banking.identity.api.StepUpChallengePort.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.util.Map;

@Service
@ConditionalOnProperty(
        name = {
            "app.admin.enabled",
            "app.identity.enabled",
            "app.audit.enabled",
            "app.account.enabled"
        },
        havingValue = "true",
        matchIfMissing = true)
public class AccountStatusProposalService {
    private final ApprovalRequestStore approvals;
    private final AdminAuthorization auth;
    private final StepUpChallengePort challenges;
    private final AdminProposalStepUpBinding binding;
    private final AdminIdempotencyService idempotency;
    private final AdminApprovalView view;
    private final AdminAuditPort audit;
    private final AccountStatusCommand accounts;
    private final Clock clock;
    private final TransactionTemplate tx;

    public AccountStatusProposalService(
            ApprovalRequestStore approvals,
            AdminAuthorization auth,
            StepUpChallengePort challenges,
            AdminProposalStepUpBinding binding,
            AdminIdempotencyService idempotency,
            AdminApprovalView view,
            AdminAuditPort audit,
            AccountStatusCommand accounts,
            Clock clock,
            PlatformTransactionManager manager) {
        this.approvals = approvals;
        this.auth = auth;
        this.challenges = challenges;
        this.binding = binding;
        this.idempotency = idempotency;
        this.view = view;
        this.audit = audit;
        this.accounts = accounts;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
    }

    public record Command(
            long accountId,
            String status,
            String reasonCode,
            String key,
            String challenge,
            String correlation,
            String requestId) {}

    public ApprovalProposalService.ProposalResult propose(Command c) {
        long maker = auth.requireAuthority("ACCOUNT_MANAGE");
        auth.requireAnyAuthority("ROLE_ADMIN", "ROLE_OPERATIONS");
        if (auth.requireSession().authorities().contains("ROLE_CUSTOMER"))
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        String key = AdminIdempotencyService.requireKey(c.key());
        String correlation = AdminText.required(c.correlation(), 64);
        // Client intent hash stays stable for idempotent replay; proof additionally binds the
        // snapshot.
        var client =
                new AccountStatusChangePayload(
                        c.accountId(), "ACTIVE", c.status(), c.reasonCode(), 0, null);
        String requestHash = binding.proposalRequestHash(client, maker);
        var scope =
                AdminIdempotencyScope.proposal(
                        maker, AdminIdempotencyOperation.CREATE_ACCOUNT_STATUS_PROPOSAL);
        var precheck = idempotency.precheck(scope, key, requestHash);
        if (precheck instanceof AdminIdempotencyService.Precheck.Replay replay)
            return replay(replay.record());
        var current = tx.execute(status -> accounts.snapshot(c.accountId()));
        if (current.status().equals("CLOSED") || current.status().equals(c.status()))
            throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
        var payload =
                new AccountStatusChangePayload(
                        c.accountId(),
                        current.status(),
                        c.status(),
                        c.reasonCode(),
                        current.version(),
                        null);
        String hash = binding.proposalRequestHash(payload, maker);
        if (c.challenge() == null || c.challenge().isBlank()) {
            var challenge =
                    challenges.requestChallenge(
                            new ChallengeRequest(
                                    ChallengePurpose.SENSITIVE_ACTION,
                                    maker,
                                    hash,
                                    binding.bindingKey(key),
                                    correlation));
            throw new BankingBusinessException(
                    ErrorCode.STEP_UP_REQUIRED,
                    ErrorCode.STEP_UP_REQUIRED.detail(),
                    Map.of("challenge", ApprovalStepUpService.publicChallenge(challenge)));
        }
        return tx.execute(
                status -> {
                    var claim = idempotency.claim(scope, key, requestHash);
                    if (claim instanceof AdminIdempotencyService.Claim.Existing existing)
                        return replay(existing.record());
                    long record = ((AdminIdempotencyService.Claim.Claimed) claim).recordId();
                    challenges.consumeVerified(
                            new ConsumeCommand(
                                    c.challenge(),
                                    maker,
                                    ChallengePurpose.SENSITIVE_ACTION,
                                    hash,
                                    binding.bindingKey(key)));
                    var persisted =
                            approvals.insert(
                                    ApprovalRequest.propose(
                                            payload, maker, correlation, clock.instant()));
                    var body =
                            idempotency.complete(
                                    record, 201, view.summary(persisted), persisted.approvalId());
                    audit.recordInTransaction(
                            AdminAuditPort.AdminAuditEvent.requested(
                                    persisted,
                                    maker,
                                    auth.actorRole(),
                                    correlation,
                                    c.requestId()));
                    return new ApprovalProposalService.ProposalResult(
                            201, body, false, persisted.approvalId());
                });
    }

    private ApprovalProposalService.ProposalResult replay(AdminIdempotencyRecord record) {
        return new ApprovalProposalService.ProposalResult(
                record.requiredResponseStatus(),
                record.requiredResponseBody(),
                true,
                record.approvalId());
    }
}

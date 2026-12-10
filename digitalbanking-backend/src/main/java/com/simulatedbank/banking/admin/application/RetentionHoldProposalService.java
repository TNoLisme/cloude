package com.simulatedbank.banking.admin.application;

import com.simulatedbank.banking.admin.application.port.ApprovalRequestStore;
import com.simulatedbank.banking.admin.application.stepup.AdminProposalStepUpBinding;
import com.simulatedbank.banking.admin.domain.*;
import com.simulatedbank.banking.audit.api.RetentionHoldCommand;
import com.simulatedbank.banking.common.error.*;
import com.simulatedbank.banking.identity.api.StepUpChallengePort;
import com.simulatedbank.banking.identity.api.StepUpChallengePort.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Map;
import java.util.UUID;

@Service
@ConditionalOnProperty(
        name = {"app.admin.enabled", "app.identity.enabled", "app.audit.enabled"},
        havingValue = "true",
        matchIfMissing = true)
public class RetentionHoldProposalService {
    private final ApprovalRequestStore approvals;
    private final AdminAuthorization auth;
    private final StepUpChallengePort challenges;
    private final AdminProposalStepUpBinding binding;
    private final AdminIdempotencyService idempotency;
    private final AdminApprovalView view;
    private final AdminAuditPort audit;
    private final RetentionHoldCommand holds;
    private final Clock clock;
    private final TransactionTemplate tx;

    public RetentionHoldProposalService(
            ApprovalRequestStore approvals,
            AdminAuthorization auth,
            StepUpChallengePort challenges,
            AdminProposalStepUpBinding binding,
            AdminIdempotencyService idempotency,
            AdminApprovalView view,
            AdminAuditPort audit,
            RetentionHoldCommand holds,
            Clock clock,
            PlatformTransactionManager manager) {
        this.approvals = approvals;
        this.auth = auth;
        this.challenges = challenges;
        this.binding = binding;
        this.idempotency = idempotency;
        this.view = view;
        this.audit = audit;
        this.holds = holds;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
    }

    public record Command(
            String operation,
            String holdId,
            String scopeType,
            String scopeId,
            String reasonCode,
            String key,
            String challenge,
            String correlation,
            String requestId) {}

    public ApprovalProposalService.ProposalResult propose(Command c) {
        long maker = auth.requireAuthority("RETENTION_MANAGE");
        auth.requireAuthority("ROLE_ADMIN");
        String key = AdminIdempotencyService.requireKey(c.key());
        String correlation = AdminText.required(c.correlation(), 64);
        String id =
                "PLACE".equals(c.operation())
                        ? UUID.nameUUIDFromBytes(
                                        ("HOLD-V1:" + maker + ":" + key)
                                                .getBytes(StandardCharsets.UTF_8))
                                .toString()
                        : c.holdId();
        var client =
                new RetentionHoldPayload(
                        c.operation(),
                        id,
                        c.scopeType(),
                        c.scopeId(),
                        c.reasonCode(),
                        "PLACE".equals(c.operation()) ? 0 : 1,
                        null);
        String requestHash = binding.proposalRequestHash(client, maker);
        var scope =
                AdminIdempotencyScope.proposal(
                        maker, AdminIdempotencyOperation.CREATE_RETENTION_HOLD_PROPOSAL);
        var precheck = idempotency.precheck(scope, key, requestHash);
        if (precheck instanceof AdminIdempotencyService.Precheck.Replay replay)
            return replay(replay.record());
        long version = 0;
        if ("RELEASE".equals(c.operation())) {
            var hold = tx.execute(status -> holds.read(id));
            if (!hold.status().equals("ACTIVE")
                    || !hold.scopeType().equals(c.scopeType())
                    || !hold.scopeId().equals(c.scopeId())
                    || !hold.reasonCode().equals(c.reasonCode()))
                throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
            version = hold.version();
        }
        var payload =
                new RetentionHoldPayload(
                        c.operation(),
                        id,
                        c.scopeType(),
                        c.scopeId(),
                        c.reasonCode(),
                        version,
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

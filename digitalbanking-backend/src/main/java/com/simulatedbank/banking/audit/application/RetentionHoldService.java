package com.simulatedbank.banking.audit.application;

import com.simulatedbank.banking.audit.api.*;
import com.simulatedbank.banking.audit.application.port.RetentionStore;
import com.simulatedbank.banking.common.error.*;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

import java.time.Clock;
import java.util.List;
import java.util.Map;

@Service
@Transactional(propagation = Propagation.MANDATORY)
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = "app.audit.enabled",
        havingValue = "true",
        matchIfMissing = true)
public class RetentionHoldService implements RetentionHoldCommand {
    private final RetentionStore store;
    private final Clock clock;

    public RetentionHoldService(RetentionStore store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    public Hold read(String ref) {
        return store.read(ref, false);
    }

    public List<Hold> holds() {
        return store.holds();
    }

    public AuditEvent apply(Approved c) {
        if (c.approvalId() <= 0
                || c.makerId() <= 0
                || c.checkerId() <= 0
                || c.makerId() == c.checkerId())
            throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
        var auth =
                org.springframework.security.core.context.SecurityContextHolder.getContext()
                        .getAuthentication();
        if (auth == null
                || !auth.isAuthenticated()
                || !(auth.getPrincipal()
                        instanceof
                        com.simulatedbank.banking.common.config.SessionAuthenticator.Session actor)
                || !actor.userId().equals(Long.toString(c.checkerId()))
                || !actor.authorities()
                        .containsAll(java.util.Set.of("ROLE_ADMIN", "RETENTION_MANAGE", "CHECKER")))
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        store.validateApproval(c);
        store.lock();
        if ("PLACE".equals(c.operation())) {
            if (c.expectedVersion() != 0)
                throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
            store.place(c);
        } else if ("RELEASE".equals(c.operation())) {
            var hold = store.read(c.holdId(), true);
            if (!hold.status().equals("ACTIVE")
                    || hold.version() != c.expectedVersion()
                    || !hold.scopeType().equals(c.scopeType())
                    || !hold.scopeId().equals(c.scopeId())
                    || !hold.reasonCode().equals(c.reasonCode()))
                throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
            store.release(c);
        } else throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        boolean placed = "PLACE".equals(c.operation());
        return new AuditEvent(
                placed ? AuditAction.LEGAL_HOLD_PLACED : AuditAction.LEGAL_HOLD_RELEASED,
                AuditActorType.USER,
                c.checkerId(),
                c.actorRole(),
                "LEGAL_HOLD",
                c.holdId(),
                null,
                Map.of(
                        "holdId",
                        c.holdId(),
                        "entityType",
                        c.scopeType(),
                        "entityId",
                        c.scopeId(),
                        "status",
                        placed ? "ACTIVE" : "RELEASED",
                        "reasonCode",
                        c.reasonCode()),
                null,
                null,
                AuditOutcome.SUCCESS,
                c.correlationId(),
                c.requestId(),
                null,
                clock.instant());
    }
}

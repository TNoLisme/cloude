package com.simulatedbank.banking.audit.adapter.in;

import com.simulatedbank.banking.audit.api.AccessDeniedAudit;
import com.simulatedbank.banking.audit.api.AuditAction;
import com.simulatedbank.banking.audit.api.AuditActorType;
import com.simulatedbank.banking.audit.api.AuditEvent;
import com.simulatedbank.banking.audit.api.AuditModuleApi;
import com.simulatedbank.banking.audit.api.AuditOutcome;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import java.time.Clock;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** In-service Limit denials are independent of the authorization-filter decision. */
@Component
@ConditionalOnProperty(name = "app.audit.enabled", havingValue = "true", matchIfMissing = true)
public class AccessDeniedAuditAdapter implements AccessDeniedAudit {
    private final AuditModuleApi audit;
    private final Clock clock;

    public AccessDeniedAuditAdapter(AuditModuleApi audit, Clock clock) {
        this.audit = audit;
        this.clock = clock;
    }

    @Override
    public void record(Event denial) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof SessionAuthenticator.Session session)
                || !session.userId().equals(denial.actorId())) {
            throw new BankingBusinessException(ErrorCode.AUDIT_WRITE_FAILED);
        }
        String role = session.authorities().stream().filter(value -> value.startsWith("ROLE_"))
                .map(value -> value.substring(5)).sorted().findFirst().orElse("UNKNOWN");
        String entityType = "ACCOUNT".equals(denial.resourceType()) ? "ACCOUNT" : "LIMIT_CONFIG";
        var event = new AuditEvent(AuditAction.SECURITY_ACCESS_DENIED, AuditActorType.USER,
                Long.valueOf(session.userId()), role, entityType,
                denial.resourceId() == null ? "UNKNOWN" : denial.resourceId(), null,
                Map.of("reasonCode", denial.reason()), null, null, AuditOutcome.REJECTED,
                denial.correlationId(), denial.requestId(), null, clock.instant());
        audit.recordStandalone(event).orElseThrow(() -> new BankingBusinessException(ErrorCode.AUDIT_WRITE_FAILED));
    }
}

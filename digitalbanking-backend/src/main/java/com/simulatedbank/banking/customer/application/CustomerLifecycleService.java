package com.simulatedbank.banking.customer.application;

import com.simulatedbank.banking.audit.api.*;
import com.simulatedbank.banking.common.context.RequestContextHolder;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.customer.api.CustomerActivationPolicy;
import com.simulatedbank.banking.customer.api.CustomerLifecycle;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.Map;
import java.util.UUID;

@Service
@ConditionalOnProperty(name = "app.customer.enabled", havingValue = "true", matchIfMissing = true)
public class CustomerLifecycleService implements CustomerLifecycle {
    private final CustomerProfileStore store;
    private final ObjectProvider<CustomerActivationPolicy> policies;
    private final AuditModuleApi audit;
    private final Clock clock;

    public CustomerLifecycleService(
            CustomerProfileStore store,
            ObjectProvider<CustomerActivationPolicy> policies,
            AuditModuleApi audit,
            Clock clock) {
        this.store = store;
        this.policies = policies;
        this.audit = audit;
        this.clock = clock;
    }

    @Override
    @Transactional
    @PreAuthorize("hasRole('ADMIN') and hasAuthority('CUSTOMER_MANAGE')")
    public void activate(long id) {
        if (id <= 0) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        var actor = com.simulatedbank.banking.common.config.RecentAuthentication.require(clock);
        var policy = policies.getIfUnique();
        if (policy == null) throw new BankingBusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        policy.lock(id);
        boolean changed = store.activate(id);
        policy.ensureDefaults(id);
        if (!changed) return;
        String trace = UUID.randomUUID().toString();
        var context = RequestContextHolder.current();
        audit.recordInTransaction(
                new AuditEvent(
                        AuditAction.CUSTOMER_STATUS_CHANGED,
                        AuditActorType.USER,
                        Long.parseLong(actor.userId()),
                        "ADMIN",
                        "CUSTOMER",
                        Long.toString(id),
                        Map.of("status", "INACTIVE"),
                        Map.of("status", "ACTIVE", "reasonCode", "ACTIVATION_WITH_DEFAULT"),
                        null,
                        null,
                        AuditOutcome.SUCCESS,
                        context.map(c -> c.correlationId()).orElse(trace),
                        context.map(c -> c.requestId()).orElse(trace),
                        null,
                        clock.instant()));
    }
}

package com.simulatedbank.banking.limit.application;

import com.simulatedbank.banking.audit.api.*;
import com.simulatedbank.banking.common.context.RequestContextHolder;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.customer.api.CustomerActivationPolicy;
import com.simulatedbank.banking.limit.application.port.LimitDefaultStore;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

/** Baseline policy application, never an approval impersonating two staff users. */
@Service
@ConditionalOnProperty(name = "app.limit.enabled", havingValue = "true", matchIfMissing = true)
@Transactional(propagation = Propagation.MANDATORY)
public class DefaultLimitProvisioner implements CustomerActivationPolicy {
    private final LimitDefaultStore store;
    private final AuditModuleApi audit;

    public DefaultLimitProvisioner(LimitDefaultStore store, AuditModuleApi audit) {
        this.store = store;
        this.audit = audit;
    }

    @Override
    public void lock(long customerId) {
        if (customerId <= 0) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        store.lockCustomer(customerId);
    }

    @Override
    public void ensureDefaults(long customerId) {
        lock(customerId);
        if (!store.activeCustomer(customerId))
            throw new BankingBusinessException(ErrorCode.CUSTOMER_NOT_FOUND);
        if (store.hasHistory(customerId)) {
            if (!store.hasEffectiveConfiguration(customerId))
                throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
            return;
        }
        provision(customerId);
    }

    public boolean backfill(long customerId) {
        lock(customerId);
        if (!store.activeCustomer(customerId) || store.hasHistory(customerId)) return false;
        provision(customerId);
        return true;
    }

    private void provision(long customerId) {
        long id = store.insertDefault(customerId);
        String request = UUID.randomUUID().toString();
        var context = RequestContextHolder.current();
        audit.recordInTransaction(
                new AuditEvent(
                        AuditAction.LIMIT_DEFAULT_PROVISIONED,
                        AuditActorType.SYSTEM,
                        null,
                        "SYSTEM",
                        "LIMIT_CONFIG",
                        Long.toString(id),
                        null,
                        Map.of(
                                "configId",
                                Long.toString(id),
                                "scopeType",
                                "CUSTOMER",
                                "scopeId",
                                Long.toString(customerId),
                                "perTransactionLimit",
                                "5000000.00",
                                "dailyLimit",
                                "20000000.00",
                                "status",
                                "ACTIVE",
                                "policyVersion",
                                1),
                        null,
                        null,
                        AuditOutcome.SUCCESS,
                        context.map(c -> c.correlationId()).orElse(request),
                        context.map(c -> c.requestId()).orElse(request),
                        null,
                        store.currentTime()));
    }
}

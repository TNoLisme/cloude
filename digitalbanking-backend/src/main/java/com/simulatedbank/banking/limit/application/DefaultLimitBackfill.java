package com.simulatedbank.banking.limit.application;

import com.simulatedbank.banking.limit.application.port.LimitDefaultStore;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;

/** Bounded, restartable operator/job batch; each customer is atomic with its C2 audit. */
@Service
@ConditionalOnProperty(name = "app.limit.enabled", havingValue = "true", matchIfMissing = true)
public class DefaultLimitBackfill {
    private final LimitDefaultStore store;
    private final DefaultLimitProvisioner provisioner;
    private final TransactionTemplate transaction;

    public DefaultLimitBackfill(
            LimitDefaultStore store,
            DefaultLimitProvisioner provisioner,
            PlatformTransactionManager manager) {
        this.store = store;
        this.provisioner = provisioner;
        transaction = new TransactionTemplate(manager);
        transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public record Result(
            List<String> customerIds, int applied, String nextCustomerId, boolean dryRun) {}

    @Transactional(readOnly = true)
    public List<Long> preview(long after, int size) {
        if (after < 0 || size < 1 || size > 100)
            throw new IllegalArgumentException("Invalid bounded batch");
        return store.missingCustomers(after, size);
    }

    public Result run(long after, int size, boolean dryRun) {
        if (after < 0 || size < 1 || size > 100)
            throw new IllegalArgumentException("Invalid bounded batch");
        List<Long> ids = transaction.execute(status -> store.missingCustomers(after, size));
        int applied = 0;
        if (!dryRun) {
            for (long id : ids) {
                if (Boolean.TRUE.equals(transaction.execute(status -> provisioner.backfill(id))))
                    applied++;
            }
        }
        return new Result(
                ids.stream().map(String::valueOf).toList(),
                applied,
                Long.toString(ids.isEmpty() ? after : ids.getLast()),
                dryRun);
    }
}

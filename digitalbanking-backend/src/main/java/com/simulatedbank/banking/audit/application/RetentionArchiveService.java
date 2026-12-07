package com.simulatedbank.banking.audit.application;

import com.simulatedbank.banking.audit.api.*;
import com.simulatedbank.banking.audit.application.port.*;
import com.simulatedbank.banking.common.error.*;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.util.*;

@Service
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = "app.audit.enabled",
        havingValue = "true",
        matchIfMissing = true)
public class RetentionArchiveService {
    private final RetentionStore store;
    private final ObjectProvider<ArchiveStorage> storage;
    private final AuditModuleApi audit;
    private final Clock clock;
    private final TransactionTemplate tx;

    public RetentionArchiveService(
            RetentionStore store,
            ObjectProvider<ArchiveStorage> storage,
            AuditModuleApi audit,
            Clock clock,
            PlatformTransactionManager manager) {
        this.store = store;
        this.storage = storage;
        this.audit = audit;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
    }

    public record Result(String status, String archiveId, int rowCount) {}

    private record Batch(long after, List<RetentionStore.Row> rows) {}

    public Result archive() {
        var backend = storage.getIfUnique();
        if (backend == null) throw new BankingBusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        Batch batch =
                tx.execute(
                        status -> {
                            store.lock();
                            checkHold();
                            if (!store.verifyChain())
                                throw new BankingBusinessException(ErrorCode.AUDIT_WRITE_FAILED);
                            return new Batch(store.archivedThrough(), store.candidates());
                        });
        if (batch.rows().isEmpty()) return new Result("NO_ELIGIBLE_DATA", null, 0);
        // External I/O outside the business DB transaction; a hold appearing now aborts
        // finalization.
        var artifact = backend.write(batch.after(), batch.rows());
        backend.verify(artifact);
        tx.executeWithoutResult(
                status -> {
                    store.lock();
                    checkHold();
                    backend.verify(artifact);
                    store.checkpoint(artifact);
                    String trace = UUID.randomUUID().toString();
                    audit.recordInTransaction(
                            new AuditEvent(
                                    AuditAction.RETENTION_ARCHIVED,
                                    AuditActorType.SYSTEM,
                                    null,
                                    "SYSTEM",
                                    "RETENTION_POLICY",
                                    "AUDIT_LOG",
                                    null,
                                    Map.of(
                                            "dataClass",
                                            "AUDIT_LOG",
                                            "checkpointId",
                                            artifact.id(),
                                            "fileHash",
                                            artifact.fileHash(),
                                            "rowCount",
                                            artifact.count()),
                                    null,
                                    null,
                                    AuditOutcome.SUCCESS,
                                    trace,
                                    trace,
                                    null,
                                    clock.instant()));
                });
        return new Result("ARCHIVED", artifact.id(), artifact.count());
    }

    public void verify(String id) {
        var backend = storage.getIfUnique();
        if (backend == null) throw new BankingBusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        var artifact = tx.execute(status -> store.archive(id));
        backend.verify(artifact);
    }

    public List<RetentionHoldCommand.Hold> holds() {
        return tx.execute(status -> store.holds());
    }

    private void checkHold() {
        if (store.held()) throw new BankingBusinessException(ErrorCode.LEGAL_HOLD_ACTIVE);
    }
}

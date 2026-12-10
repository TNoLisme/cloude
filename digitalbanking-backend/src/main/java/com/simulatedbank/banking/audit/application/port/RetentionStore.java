package com.simulatedbank.banking.audit.application.port;

import com.simulatedbank.banking.audit.api.RetentionHoldCommand;

import java.time.Instant;
import java.util.List;

public interface RetentionStore {
    record Archived(
            String id,
            long afterId,
            long throughId,
            String throughHash,
            int count,
            String fileHash,
            String manifest) {}

    record Row(long id, String hash, String json, Instant recordedAt) {}

    void lock();

    boolean held();

    RetentionHoldCommand.Hold read(String ref, boolean lock);

    void validateApproval(RetentionHoldCommand.Approved command);

    void place(RetentionHoldCommand.Approved command);

    void release(RetentionHoldCommand.Approved command);

    List<Row> candidates();

    List<RetentionHoldCommand.Hold> holds();

    long archivedThrough();

    boolean verifyChain();

    Archived archive(String id);

    void checkpoint(Archived archive);
}

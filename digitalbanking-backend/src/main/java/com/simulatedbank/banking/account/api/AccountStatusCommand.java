package com.simulatedbank.banking.account.api;

/** Account-owned lifecycle contract; snapshot and apply JOIN the caller transaction. No PII. */
public interface AccountStatusCommand {
    record Snapshot(long accountId, String status, long version) {}

    record Approved(
            long approvalId,
            long makerId,
            long checkerId,
            long accountId,
            String previousStatus,
            String status,
            String reasonCode,
            long expectedVersion) {}

    /**
     * Non-sensitive facts; Admin records ACCOUNT_STATUS_CHANGED C2 after its final business writes.
     */
    record Changed(
            long accountId,
            String previousStatus,
            String status,
            long version,
            String reasonCode) {}

    Snapshot snapshot(long accountId);

    Changed apply(Approved command);
}

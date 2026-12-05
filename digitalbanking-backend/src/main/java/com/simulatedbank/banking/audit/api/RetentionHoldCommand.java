package com.simulatedbank.banking.audit.api;

/** Admin orchestrates maker-checker; Audit alone mutates holds. All methods JOIN. */
public interface RetentionHoldCommand {
    record Hold(
            String holdId,
            String scopeType,
            String scopeId,
            String reasonCode,
            String status,
            long version) {}

    record Approved(
            long approvalId,
            long makerId,
            long checkerId,
            String operation,
            String holdId,
            String scopeType,
            String scopeId,
            String reasonCode,
            long expectedVersion,
            String actorRole,
            String correlationId,
            String requestId) {}

    Hold read(String holdId);

    /** Returns the C2 descriptor; caller records it after all business writes. */
    AuditEvent apply(Approved command);
}

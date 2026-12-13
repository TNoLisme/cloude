package com.simulatedbank.banking.identity.application;

import java.time.Instant;
import java.util.Optional;

public interface TransactionPinRepository {
    record Pin(String hash, int failedAttempts, Instant lockedUntil) {
        @Override
        public String toString() {
            return "Pin[redacted]";
        }
    }

    record Proof(long userId, String bindingHash, Instant expiresAt) {
        @Override
        public String toString() {
            return "Proof[redacted]";
        }
    }

    Optional<Pin> findPin(long userId);

    Optional<Pin> lockPin(long userId);

    boolean insertPin(long userId, String hash);

    void replacePin(long userId, String hash);

    void updateAttempts(long userId, int attempts, Instant lockedUntil);

    void insertProof(String tokenHash, long userId, String bindingHash, Instant createdAt, Instant expiresAt);

    Optional<Proof> findProof(String tokenHash);

    void deleteProofs(long userId);
}

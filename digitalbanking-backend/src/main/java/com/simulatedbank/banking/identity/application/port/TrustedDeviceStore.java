package com.simulatedbank.banking.identity.application.port;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface TrustedDeviceStore {
    record Registration(String id, String options, String name) {
        @Override
        public String toString() {
            return "Registration[redacted]";
        }
    }

    record Device(
            String deviceRef, String name, String status, boolean trusted, Instant trustedUntil) {}

    String lockOwner(long userId, long sessionId);

    List<String> credentialIds(long userId);

    boolean mayEnroll(long userId);

    boolean hasCapacity(long userId);

    Registration begin(long userId, long sessionId, String name, String options);

    Optional<Registration> lockRegistration(long userId, long sessionId, String id);

    String complete(
            long userId,
            String registrationId,
            String name,
            String credentialId,
            String key,
            String handle,
            long counter);

    List<Device> list(long userId);

    /** Owner-scoped revocation, including all bound sessions; returns empty for no transition. */
    Optional<String> revoke(long userId, String deviceRef);
}

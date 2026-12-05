package com.simulatedbank.banking.customer.application;

import com.simulatedbank.banking.audit.api.*;
import com.simulatedbank.banking.common.config.RecentAuthentication;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.context.RequestContextHolder;
import com.simulatedbank.banking.common.error.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.*;

/**
 * Self-service optional identifier storage, never an identity/KYC verification or full-ID
 * disclosure API.
 */
@Service
@ConditionalOnProperty(
        name = {"app.customer.enabled", "app.audit.enabled"},
        havingValue = "true",
        matchIfMissing = true)
public class CustomerNationalIdService {
    public record View(String nationalIdMasked) {}

    public record Row(long customerId, byte[] encrypted) {
        public Row {
            encrypted = encrypted == null ? null : encrypted.clone();
        }

        @Override
        public byte[] encrypted() {
            return encrypted == null ? null : encrypted.clone();
        }

        @Override
        public String toString() {
            return "NationalIdRow[redacted]";
        }
    }

    public interface Store {
        Optional<Row> findByUser(long userId, boolean lock);

        void replace(long customerId, byte[] ciphertext);
    }

    private final Store store;
    private final CustomerPiiProtection protection;
    private final AuditModuleApi audit;
    private final Clock clock;

    public CustomerNationalIdService(
            Store store, CustomerPiiProtection protection, AuditModuleApi audit, Clock clock) {
        this.store = store;
        this.protection = protection;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public View read() {
        var actor = actor(false);
        return view(decrypt(row(actor, false)));
    }

    @Transactional
    public View replace(String nationalId) {
        var actor = actor(true);
        if (nationalId == null || !nationalId.matches("[0-9]{12}"))
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        var row = row(actor, true);
        String previous = decrypt(row);
        if (nationalId.equals(previous)) return view(previous);
        final byte[] ciphertext;
        try {
            ciphertext = protection.encrypt(nationalId, context(row.customerId()));
        } catch (RuntimeException failure) {
            throw unavailable();
        }
        store.replace(row.customerId(), ciphertext);
        var context = RequestContextHolder.current();
        audit.recordInTransaction(
                new AuditEvent(
                        AuditAction.CUSTOMER_NATIONAL_ID_CHANGED,
                        AuditActorType.USER,
                        Long.parseLong(actor.userId()),
                        "CUSTOMER",
                        "CUSTOMER",
                        Long.toString(row.customerId()),
                        null,
                        Map.of(
                                "customerId",
                                Long.toString(row.customerId()),
                                "reasonCode",
                                "NATIONAL_ID_UPDATED"),
                        null,
                        null,
                        AuditOutcome.SUCCESS,
                        context.map(c -> c.correlationId())
                                .orElseGet(() -> UUID.randomUUID().toString()),
                        context.map(c -> c.requestId()).orElse(null),
                        null,
                        clock.instant()));
        return view(nationalId);
    }

    private SessionAuthenticator.Session actor(boolean fresh) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof SessionAuthenticator.Session actor))
            throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        if (!actor.authorities().containsAll(Set.of("ROLE_CUSTOMER", "ACCOUNT_READ_SELF"))
                || actor.authorities().stream()
                        .anyMatch(
                                Set.of("ROLE_ADMIN", "ROLE_OPERATIONS", "ROLE_AUDITOR")::contains))
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        return fresh ? RecentAuthentication.require(clock) : actor;
    }

    private Row row(SessionAuthenticator.Session actor, boolean lock) {
        return store.findByUser(Long.parseLong(actor.userId()), lock)
                .orElseThrow(() -> new BankingBusinessException(ErrorCode.CUSTOMER_NOT_FOUND));
    }

    private String decrypt(Row row) {
        byte[] ciphertext = row.encrypted();
        if (ciphertext == null) return null;
        try {
            String value = protection.decrypt(ciphertext, context(row.customerId()));
            if (value == null || !value.matches("[0-9]{12}")) throw new IllegalStateException();
            return value;
        } catch (RuntimeException failure) {
            throw unavailable();
        }
    }

    private static byte[] context(long customerId) {
        return ("CUSTOMER_NATIONAL_ID:v1:" + customerId)
                .getBytes(java.nio.charset.StandardCharsets.UTF_8);
    }

    private static View view(String value) {
        return new View(value == null ? null : "********" + value.substring(8));
    }

    private static BankingBusinessException unavailable() {
        return new BankingBusinessException(ErrorCode.SERVICE_UNAVAILABLE);
    }
}

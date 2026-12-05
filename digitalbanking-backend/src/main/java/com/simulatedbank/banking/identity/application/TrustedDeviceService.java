package com.simulatedbank.banking.identity.application;

import com.simulatedbank.banking.audit.api.*;
import com.simulatedbank.banking.common.config.RecentAuthentication;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.context.RequestContextHolder;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.identity.application.port.FidoRegistrationVerifier;
import com.simulatedbank.banking.identity.application.port.TrustedDeviceStore;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class TrustedDeviceService {
    private final com.simulatedbank.banking.common.config.RequestRateLimiter limiter;
    private final TrustedDeviceStore store;
    private final ObjectProvider<FidoRegistrationVerifier> verifier;
    private final AuditModuleApi audit;
    private final Clock clock;

    public TrustedDeviceService(
            TrustedDeviceStore store,
            ObjectProvider<FidoRegistrationVerifier> verifier,
            AuditModuleApi audit,
            Clock clock,
            com.simulatedbank.banking.common.config.RequestRateLimiter limiter) {
        this.limiter = limiter;
        this.store = store;
        this.verifier = verifier;
        this.audit = audit;
        this.clock = clock;
    }

    public record Begun(String registrationId, String publicKeyOptions) {
        @Override
        public String toString() {
            return "Begun[redacted]";
        }
    }

    @Transactional
    public Begun begin(String name) {
        var actor = RecentAuthentication.require(clock);
        rate(actor);
        String handle =
                store.lockOwner(Long.parseLong(actor.userId()), Long.parseLong(actor.sessionId()));
        var provider = provider();
        if (!store.mayEnroll(Long.parseLong(actor.userId())))
            throw new BankingBusinessException(ErrorCode.RATE_LIMITED);
        var options = provider.begin(handle, store.credentialIds(Long.parseLong(actor.userId())));
        var begun =
                store.begin(
                        Long.parseLong(actor.userId()),
                        Long.parseLong(actor.sessionId()),
                        name,
                        options.stored());
        return new Begun(begun.id(), options.browser());
    }

    @Transactional
    public String finish(String id, String credential) {
        var actor = RecentAuthentication.require(clock);
        rate(actor);
        String handle =
                store.lockOwner(Long.parseLong(actor.userId()), Long.parseLong(actor.sessionId()));
        var registration =
                store.lockRegistration(
                                Long.parseLong(actor.userId()),
                                Long.parseLong(actor.sessionId()),
                                id)
                        .orElseThrow(
                                () ->
                                        new BankingBusinessException(
                                                ErrorCode.AUTH_DEVICE_NOT_TRUSTED));
        if (!store.hasCapacity(Long.parseLong(actor.userId())))
            throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        var verified = provider().finish(registration.options(), credential);
        if (!handle.equals(verified.userHandle()))
            throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        String ref =
                store.complete(
                        Long.parseLong(actor.userId()),
                        id,
                        registration.name(),
                        verified.credentialId(),
                        verified.publicKeyCose(),
                        verified.userHandle(),
                        verified.counter());
        record(actor, AuditAction.AUTH_DEVICE_REGISTERED, ref, "ACTIVE");
        return ref;
    }

    @Transactional(readOnly = true)
    public List<TrustedDeviceStore.Device> list() {
        return store.list(Long.parseLong(actor().userId()));
    }

    @Transactional
    public void revoke(String ref) {
        var actor = RecentAuthentication.require(clock);
        store.lockOwner(Long.parseLong(actor.userId()), Long.parseLong(actor.sessionId()));
        if (store.revoke(Long.parseLong(actor.userId()), ref).isPresent())
            record(actor, AuditAction.AUTH_DEVICE_REVOKED, ref, "REVOKED");
    }

    private void rate(SessionAuthenticator.Session actor) {
        try {
            if (limiter.acquire(
                            "device-registration",
                            actor.userId(),
                            20,
                            java.time.Duration.ofMinutes(5))
                    != 0) throw new BankingBusinessException(ErrorCode.RATE_LIMITED);
        } catch (
                com.simulatedbank.banking.common.config.RequestRateLimiter.CapacityExceededException
                        full) {
            throw new BankingBusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        }
    }

    private FidoRegistrationVerifier provider() {
        var p = verifier.getIfUnique();
        if (p == null) throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        return p;
    }

    private SessionAuthenticator.Session actor() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof SessionAuthenticator.Session a))
            throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        return a;
    }

    private void record(
            SessionAuthenticator.Session actor, AuditAction action, String ref, String status) {
        String trace = UUID.randomUUID().toString();
        var context = RequestContextHolder.current();
        audit.recordInTransaction(
                new AuditEvent(
                        action,
                        AuditActorType.USER,
                        Long.parseLong(actor.userId()),
                        actor.authorities().contains("ROLE_CUSTOMER") ? "CUSTOMER" : "STAFF",
                        "DEVICE",
                        ref,
                        null,
                        Map.of(
                                "status",
                                status,
                                "reasonCode",
                                action == AuditAction.AUTH_DEVICE_REGISTERED
                                        ? "WEBAUTHN_UV_VERIFIED"
                                        : "OWNER_REVOKED"),
                        null,
                        null,
                        AuditOutcome.SUCCESS,
                        context.map(c -> c.correlationId()).orElse(trace),
                        context.map(c -> c.requestId()).orElse(trace),
                        null,
                        clock.instant()));
    }
}

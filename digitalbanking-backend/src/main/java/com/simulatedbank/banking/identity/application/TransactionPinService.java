package com.simulatedbank.banking.identity.application;

import com.simulatedbank.banking.common.config.AppProperties;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.identity.api.TransactionPinPort;
import com.simulatedbank.banking.identity.application.AuthAuditPort.AuditClass;
import com.simulatedbank.banking.identity.application.AuthAuditPort.AuthAction;
import com.simulatedbank.banking.identity.application.AuthAuditPort.AuthAuditEvent;
import com.simulatedbank.banking.identity.application.AuthAuditPort.ChallengeStateEvidence;
import com.simulatedbank.banking.identity.application.TransactionPinRepository.Pin;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class TransactionPinService implements TransactionPinPort {
    private static final Pattern PROOF_TOKEN = Pattern.compile("[A-Za-z0-9._:-]{16,255}");
    private final AppProperties.Security.TransactionPin policy;
    private final TransactionPinRepository pins;
    private final PasswordHasher hasher;
    private final UserAccountRepository accounts;
    private final AuthAuditPort audit;
    private final Clock clock;
    private final TransactionTemplate transactions;
    private final SecureRandom random = new SecureRandom();

    public TransactionPinService(AppProperties properties, TransactionPinRepository pins, PasswordHasher hasher,
            UserAccountRepository accounts, AuthAuditPort audit, Clock clock, PlatformTransactionManager manager) {
        this.policy = properties.security().transactionPin();
        this.pins = pins;
        this.hasher = hasher;
        this.accounts = accounts;
        this.audit = audit;
        this.clock = clock;
        transactions = new TransactionTemplate(manager);
        transactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public record Status(boolean enabled, boolean configured, boolean locked, Instant lockedUntil,
            int remainingAttempts, int maxAttempts) {}

    public record Verification(String pinToken, Instant expiresAt) {
        @Override
        public String toString() {
            return "TransactionPinVerification[redacted]";
        }
    }

    @Override
    public boolean isEnabled() {
        return policy.enabled();
    }

    public Status getStatus(long userId) {
        return status(isEnabled() ? pins.findPin(userId).orElse(null) : null);
    }

    public Status upsertPin(long userId, char[] newPin, char[] currentPin, char[] currentPassword,
            String correlationId) {
        try {
            requireEnabled();
            requirePin(newPin);
            if ((currentPin == null) == (currentPassword == null)) {
                throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
            }
            if (currentPin != null) {
                requirePin(currentPin);
            } else {
                verifyPassword(userId, currentPassword, correlationId);
            }
            String newHash = hasher.hash(newPin);
            PinFailure failure = transactions.execute(tx -> {
                var existing = pins.lockPin(userId);
                if (existing.isEmpty()) {
                    if (currentPin != null || !pins.insertPin(userId, newHash)) {
                        throw new BankingBusinessException(ErrorCode.INVALID_STATE_TRANSITION);
                    }
                } else {
                    if (currentPin != null) {
                        PinFailure rejected = checkPin(userId, existing.get(), currentPin);
                        if (rejected != null) return rejected;
                        if (Arrays.equals(newPin, currentPin)) {
                            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
                        }
                    }
                    pins.replacePin(userId, newHash);
                    pins.deleteProofs(userId);
                }
                recordSuccess(userId, correlationId, "TRANSACTION_PIN_UPDATED");
                return null;
            });
            reject(userId, failure, correlationId);
            return new Status(true, true, false, null, policy.maxFailedAttempts(), policy.maxFailedAttempts());
        } finally {
            erase(newPin);
            erase(currentPin);
            erase(currentPassword);
        }
    }

    public Verification verifyForTransfer(long userId, char[] pin, TransferBinding binding, String correlationId) {
        try {
            requireEnabled();
            requirePin(pin);
            var result = transactions.execute(tx -> {
                Pin state = pins.lockPin(userId)
                        .orElseThrow(() -> new BankingBusinessException(ErrorCode.INVALID_STATE_TRANSITION));
                PinFailure failure = checkPin(userId, state, pin);
                if (failure != null) return new VerificationAttempt(null, failure);

                byte[] bytes = new byte[32];
                random.nextBytes(bytes);
                String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
                Arrays.fill(bytes, (byte) 0);
                Instant now = clock.instant();
                Instant expiresAt = now.plusSeconds(policy.proofTtlSeconds());
                pins.updateAttempts(userId, 0, null);
                pins.insertProof(tokenHash(token), userId, TransactionPinPort.computeBindingHash(userId, binding),
                        now, expiresAt);
                recordSuccess(userId, correlationId, "TRANSACTION_PIN_VERIFIED");
                return new VerificationAttempt(new Verification(token, expiresAt), null);
            });
            reject(userId, result.failure(), correlationId);
            return result.verification();
        } finally {
            erase(pin);
        }
    }

    @Override
    public void requireValidTransferProof(long actorUserId, TransferBinding binding, String rawProofToken) {
        if (!isEnabled()) return;
        if (rawProofToken == null || !PROOF_TOKEN.matcher(rawProofToken).matches()) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        var proof = pins.findProof(tokenHash(rawProofToken)).filter(value -> value.userId() == actorUserId)
                .orElseThrow(() -> new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN));
        if (!proof.bindingHash().equals(TransactionPinPort.computeBindingHash(actorUserId, binding))) {
            throw new BankingBusinessException(ErrorCode.STEP_UP_CHALLENGE_MISMATCH);
        }
        if (!proof.expiresAt().isAfter(clock.instant())) {
            throw new BankingBusinessException(ErrorCode.AUTH_CHALLENGE_EXPIRED);
        }
    }

    private Status status(Pin pin) {
        boolean locked = pin != null && pin.lockedUntil() != null && pin.lockedUntil().isAfter(clock.instant());
        int remaining = locked ? 0 : policy.maxFailedAttempts() - (pin == null || pin.lockedUntil() != null
                ? 0 : pin.failedAttempts());
        return new Status(isEnabled(), pin != null, locked, locked ? pin.lockedUntil() : null,
                Math.max(0, remaining), policy.maxFailedAttempts());
    }

    /** Return credential failures so the lockout update commits before returning an HTTP error. */
    private PinFailure checkPin(long userId, Pin state, char[] pin) {
        Instant now = clock.instant();
        if (state.lockedUntil() != null && state.lockedUntil().isAfter(now)) {
            return new PinFailure(state.failedAttempts(), state.lockedUntil(), false);
        }
        if (hasher.matches(state.hash(), pin)) return null;

        int count = state.lockedUntil() == null ? state.failedAttempts() + 1 : 1;
        Instant lockedUntil = count >= policy.maxFailedAttempts()
                ? clock.instant().plus(policy.lockDurationMinutes(), ChronoUnit.MINUTES) : null;
        pins.updateAttempts(userId, count, lockedUntil);
        return new PinFailure(count, lockedUntil, true);
    }

    private void reject(long userId, PinFailure failure, String correlationId) {
        if (failure == null) return;
        if (failure.lockedUntil() != null) {
            if (failure.recordAttempt()) {
                audit.recordStandalone(event(userId, AuthAction.AUTH_CHALLENGE_LOCKED, AuditClass.C3,
                        "TRANSACTION_PIN_LOCKED", "LOCKED", failure.attempts()), correlationId);
            }
            throw new BankingBusinessException(ErrorCode.AUTH_CHALLENGE_LOCKED, "Mã PIN giao dịch đang tạm khóa.",
                    Map.of("lockedUntil", failure.lockedUntil(), "remainingAttempts", 0));
        }
        audit.recordStandalone(event(userId, AuthAction.AUTH_STEP_UP_FAILED, AuditClass.C3,
                "TRANSACTION_PIN_INVALID", "FAILED", failure.attempts()), correlationId);
        throw new BankingBusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS, "Mã PIN giao dịch không đúng.",
                Map.of("remainingAttempts", policy.maxFailedAttempts() - failure.attempts()));
    }

    private void verifyPassword(long userId, char[] password, String correlationId) {
        if (password.length == 0 || password.length > 128) {
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        }
        var user = accounts.findById(userId)
                .filter(account -> "ACTIVE".equals(account.status()) && "CUSTOMER".equals(account.userType()))
                .orElseThrow(() -> new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN));
        if (!hasher.matches(user.passwordHash(), password)) {
            audit.recordStandalone(event(userId, AuthAction.AUTH_STEP_UP_FAILED, AuditClass.C3,
                    "TRANSACTION_PIN_PASSWORD_INVALID", "FAILED", 0), correlationId);
            throw new BankingBusinessException(ErrorCode.AUTH_INVALID_CREDENTIALS);
        }
    }

    private void recordSuccess(long userId, String correlationId, String reason) {
        audit.recordInTransaction(event(userId, AuthAction.AUTH_STEP_UP_VERIFIED, AuditClass.C2,
                reason, "VERIFIED", 0), correlationId);
    }

    private static AuthAuditEvent event(long userId, AuthAction action, AuditClass auditClass, String reason,
            String status, int attempts) {
        String ref = UUID.randomUUID().toString();
        return new AuthAuditEvent(action, auditClass, userId, null, "AUTH_CHALLENGE:" + ref, reason, null,
                new ChallengeStateEvidence(ref, "TRANSFER_STEP_UP", "PASSCODE", status, attempts), "CUSTOMER");
    }

    private void requireEnabled() {
        if (!isEnabled()) throw new BankingBusinessException(ErrorCode.INVALID_STATE_TRANSITION);
    }

    private static void requirePin(char[] pin) {
        if (pin == null || pin.length != 6) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        for (char digit : pin) {
            if (digit < '0' || digit > '9') throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        }
    }

    private static void erase(char[] secret) {
        if (secret != null) Arrays.fill(secret, '\0');
    }

    private static String tokenHash(String token) {
        return HmacService.sha256Hex(token.getBytes(StandardCharsets.US_ASCII));
    }

    private record PinFailure(int attempts, Instant lockedUntil, boolean recordAttempt) {}

    private record VerificationAttempt(Verification verification, PinFailure failure) {}
}

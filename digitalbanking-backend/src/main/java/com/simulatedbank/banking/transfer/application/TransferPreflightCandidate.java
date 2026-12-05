package com.simulatedbank.banking.transfer.application;

import com.simulatedbank.banking.common.context.RequestContext;
import com.simulatedbank.banking.transfer.domain.IdempotencyDecision;
import com.simulatedbank.banking.transfer.domain.IdempotencyStatus;
import com.simulatedbank.banking.transfer.domain.TransferAmount;
import com.simulatedbank.banking.transfer.domain.TransferStatus;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.Destination;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.DestinationType;
import java.util.Objects;
import java.util.Optional;
import java.util.OptionalLong;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Coordinates primary lookup, Account preflight, T1 and post-commit settlement. */
public final class TransferPreflightCandidate {
    private final Ports ports;
    private final TransferRequestHash hasher;
    private final TransferTelemetry telemetry;

    public TransferPreflightCandidate(Ports ports, TransferRequestHash hasher) {
        this(ports, hasher, TransferTelemetry.DISABLED);
    }

    public TransferPreflightCandidate(Ports ports, TransferRequestHash hasher, TransferTelemetry telemetry) {
        this.telemetry = Objects.requireNonNull(telemetry);
        this.ports = Objects.requireNonNull(ports, "ports");
        this.hasher = Objects.requireNonNull(hasher, "hasher");
    }

    public Result create(Request request) {
        Objects.requireNonNull(request, "request");
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("Transfer orchestration requires no outer transaction");
        }
        Payload payload = request.payload();
        String requestHash = hasher.hash(request.customerId(), payload.sourceAccountId(),
                payload.destination(), payload.amount(), payload.description(), payload.purposeCategory());
        Optional<Stored> existing = lookup(request);
        if (existing.isPresent()) return classify(request, requestHash, existing.get());

        var ineligible = ports.checkCustomer(request);
        if (ineligible.isPresent()) {
            return rejectAfterRecheck(request, requestHash, ineligible.get());
        }
        OptionalLong resolved = payload.destination().type() == DestinationType.ACCOUNT_ID
                ? OptionalLong.of(Long.parseLong(payload.destination().value()))
                : Objects.requireNonNull(ports.resolveAccountNumber(payload.destination().value()), "account resolution");
        if (resolved.isEmpty()) return rejectAfterRecheck(request, requestHash, RejectionReason.ACCOUNT_NOT_FOUND);
        long destinationId = resolved.getAsLong();
        if (destinationId <= 0) throw new IllegalStateException("Invalid resolved account ID");
        Preflight preflight = Objects.requireNonNull(ports.preflight(request, requestHash, destinationId), "preflight result");
        if (preflight instanceof Rejected rejected) {
            return rejectAfterRecheck(request, requestHash, rejected.reason());
        }
        TransferIntentCandidate.Command command = ((Accepted) preflight).command();
        verifyCommandBinding(request, requestHash, destinationId, command);
        TransferIntentCandidate.Result intent;
        try {
            intent = Objects.requireNonNull(ports.createIntent(command), "T1 result");
        } catch (TransferIntentCandidate.CommitUncertain uncertain) {
            // Never hand off settlement without a confirmed commit from this invocation.
            Stored stored = lookup(request).orElseThrow(() -> uncertain);
            return classify(request, requestHash, stored);
        }
        if (intent instanceof TransferIntentCandidate.ChallengeRequired challenge) {
            // Challenge dispatch must occur after the guard transaction has returned; the hash binds T0.
            return new ChallengeRequired(challenge.policyVersion(), requestHash);
        }
        if (intent instanceof TransferIntentCandidate.Existing) {
            // T1 has ended before looking up a concurrent winner and any replay body.
            Stored winner = lookup(request).orElseThrow(() ->
                    new IllegalStateException("Idempotency record unavailable after T1"));
            return classify(request, requestHash, winner);
        }
        long transferId = ((TransferIntentCandidate.Created) intent).transferId();
        if (transferId <= 0) throw new IllegalStateException("Invalid T1 transfer ID");
        telemetry.idempotency(IdempotencyDecision.NEW);
        // The settlement adapter must claim a durable fence and return only after T2 commit.
        Settlement settlement = Objects.requireNonNull(ports.settleCreated(transferId), "T2 settlement");
        String linkedReference = settlement.committed() != null
                ? settlement.committed().reference()
                : (settlement.receipt() != null ? settlement.receipt().reference() : null);
        if (request.advisoryDraftId() != null && linkedReference != null) {
            try {
                ports.linkAdvisoryTrace(request, destinationId, transferId, linkedReference);
            } catch (RuntimeException ignored) {
                // Advisory trace linking is strictly fail-open.
            }
        }
        return new Settled(transferId, settlement);
    }

    private Optional<Stored> lookup(Request request) {
        return Objects.requireNonNull(ports.findExistingOnPrimary(request.idempotencyKey()), "lookup result");
    }

    private Result rejectAfterRecheck(Request request, String requestHash, RejectionReason reason) {
        Optional<Stored> existing = lookup(request);
        return existing.isPresent() ? classify(request, requestHash, existing.get()) : new PreflightDenied(reason);
    }

    private Result classify(Request request, String requestHash, Stored stored) {
        IdempotencyDecision decision = IdempotencyDecision.classify(request.actorId(), request.customerId(),
                requestHash, Optional.of(stored.identity()));
        telemetry.idempotency(decision);
        return switch (decision) {
            case CONFLICT -> new Conflict();
            case IN_PROGRESS -> new InProgress();
            case REPLAY -> new Replay(stored.response().orElseThrow(() ->
                    new IllegalStateException("Terminal replay response unavailable")));
            case NEW -> throw new IllegalStateException("Expected an existing record");
        };
    }

    private static void verifyCommandBinding(Request request, String requestHash, long destinationId,
                                             TransferIntentCandidate.Command command) {
        Objects.requireNonNull(command, "T1 command");
        if (command.identity().initiatedByUserId() != request.actorId()
                || command.identity().customerId() != request.customerId()
                || !command.idempotencyKey().equals(request.idempotencyKey())
                || (request.correlationId() != null && !request.correlationId().equals(command.correlationId()))
                || !command.requestHash().equals(requestHash)
                || command.identity().sourceAccountId() != request.payload().sourceAccountId()
                || command.identity().destinationAccountId() != destinationId
                || !command.amount().equals(request.payload().amount())
                || !command.purposeCategory().equals(request.payload().purposeCategory())
                || !Objects.toString(command.description(), "").equals(request.payload().description())) {
            throw new IllegalStateException("Preflight command binding mismatch");
        }
    }

    /** Lookup errors must throw; Optional.empty means a successful primary read found no record. */
    public interface Ports {
        Optional<Stored> findExistingOnPrimary(String key);
        /** Eligibility for a new intent. Existing keys are classified before this lookup. */
        default Optional<RejectionReason> checkCustomer(Request request) {
            return Optional.empty();
        }
        /** Delegate only to Account's trusted number lookup; absence differs from provider errors. */
        OptionalLong resolveAccountNumber(String accountNumber);
        /** Validate ownership/status and build T1 using the exact request, hash and resolved account. */
        Preflight preflight(Request request, String requestHash, long destinationId);
        /** Returns after T1 commit or rollback; errors propagate. */
        TransferIntentCandidate.Result createIntent(TransferIntentCandidate.Command command);
        /** Claim a durable attempt and execute T2; return the terminal outcome and masked receipt only
         * after commit. Unknown commit and other errors propagate. */
        Settlement settleCreated(long transferId);
        default void linkAdvisoryTrace(Request request, long destinationId, long transferId, String transferReference) { }
    }

    public record Payload(long sourceAccountId, Destination destination, TransferAmount amount, String description,
                          String purposeCategory) {
        public Payload(long sourceAccountId, Destination destination, TransferAmount amount, String description) {
            this(sourceAccountId, destination, amount, description, "UNKNOWN");
        }

        public Payload {
            com.simulatedbank.banking.transfer.domain.TransferPurpose.valueOf(purposeCategory);
            if (sourceAccountId <= 0) throw new IllegalArgumentException("Invalid source account");
            Objects.requireNonNull(destination, "destination");
            Objects.requireNonNull(amount, "amount");
            if (description != null && (description.codePointCount(0, description.length()) > 255
                    || description.codePoints().anyMatch(Character::isISOControl))) {
                throw new IllegalArgumentException("Invalid description");
            }
            description = description == null ? "" : description.trim();
        }
        @Override public String toString() { return "Payload[redacted]"; }
    }

    public record Request(long actorId, long customerId, String idempotencyKey, Payload payload,
                          String correlationId, String advisoryDraftId) {
        public Request(long actorId, long customerId, String idempotencyKey, Payload payload) {
            this(actorId, customerId, idempotencyKey, payload, null, null);
        }

        public Request(long actorId, long customerId, String idempotencyKey, Payload payload, String correlationId) {
            this(actorId, customerId, idempotencyKey, payload, correlationId, null);
        }

        public Request {
            if (actorId <= 0 || customerId <= 0 || idempotencyKey == null
                    || !idempotencyKey.matches("[A-Za-z0-9._:~\\-]{1,255}")) {
                throw new IllegalArgumentException("Invalid transfer request binding");
            }
            Objects.requireNonNull(payload, "payload");
            if (correlationId != null && !RequestContext.isValidCorrelationId(correlationId)) {
                throw new IllegalArgumentException("Invalid transfer request correlation");
            }
            if (advisoryDraftId != null && !advisoryDraftId.matches("[A-Za-z0-9._:-]{1,64}")) {
                throw new IllegalArgumentException("Invalid advisory draft ID");
            }
        }
        @Override public String toString() { return "Request[redacted]"; }
    }

    /** Loaded together in a consistent primary snapshot; terminal body must already be safe/masked. */
    public record Stored(IdempotencyDecision.Existing identity, Optional<ReplayResponse> response) {
        public Stored {
            Objects.requireNonNull(identity, "identity");
            Objects.requireNonNull(response, "response");
            IdempotencyStatus status = identity.status();
            boolean terminal = status == IdempotencyStatus.COMPLETED || status == IdempotencyStatus.FAILED;
            if (terminal != response.isPresent()) throw new IllegalArgumentException("Invalid stored response state");
            if (terminal && response.orElseThrow().httpStatus() != (status == IdempotencyStatus.COMPLETED ? 201 : 422)) {
                throw new IllegalArgumentException("Invalid terminal replay status");
            }
        }
        @Override public String toString() { return "Stored[redacted]"; }
    }

    public record ReplayResponse(int httpStatus, String safeBody) {
        public ReplayResponse {
            if ((httpStatus != 201 && httpStatus != 422) || safeBody == null) {
                throw new IllegalArgumentException("Invalid stored replay response");
            }
        }
        @Override public String toString() { return "ReplayResponse[redacted]"; }
    }

    public sealed interface Preflight permits Accepted, Rejected { }
    public record Accepted(TransferIntentCandidate.Command command) implements Preflight {
        public Accepted { Objects.requireNonNull(command, "command"); }
    }
    /** Internal reasons require an explicit API catalog mapping by the eventual adapter. */
    public enum RejectionReason { ACCOUNT_NOT_FOUND, ACCOUNT_INACTIVE, SOURCE_NOT_OWNED, CUSTOMER_INACTIVE, SAME_ACCOUNT, INSUFFICIENT_BALANCE, LIMIT_EXCEEDED }
    public record Rejected(RejectionReason reason) implements Preflight {
        public Rejected { Objects.requireNonNull(reason, "reason"); }
    }

    public sealed interface Result permits Conflict, InProgress, Replay, PreflightDenied, ChallengeRequired, Settled { }
    public record Conflict() implements Result { }
    public record InProgress() implements Result { }
    public record Replay(ReplayResponse response) implements Result {
        public Replay { Objects.requireNonNull(response, "response"); }
    }
    public record PreflightDenied(RejectionReason reason) implements Result { }
    /** Carries the canonical hash so T0 can bind the challenge; never exposed to the HTTP boundary. */
    public record ChallengeRequired(String policyVersion, String requestHash) implements Result {
        public ChallengeRequired {
            Objects.requireNonNull(policyVersion, "policyVersion");
            if (requestHash == null || !requestHash.matches("[0-9a-f]{64}")) {
                throw new IllegalArgumentException("Invalid challenge request hash");
            }
        }
        @Override public String toString() { return "ChallengeRequired[redacted]"; }
    }
    public record Settled(long transferId, Settlement settlement) implements Result {
        public Settled { Objects.requireNonNull(settlement, "settlement"); }
    }

    /** Terminal T2 outcome paired with the masked receipt stored for replay; the two must agree. */
    public record Settlement(TransferSettlementCandidate.Outcome outcome, TransferView receipt,
                             TransferCreateOutcome.Committed committed) {
        public Settlement(TransferSettlementCandidate.Outcome outcome, TransferView receipt) {
            this(outcome, Objects.requireNonNull(receipt, "receipt"), null);
        }

        public Settlement(TransferSettlementCandidate.Outcome outcome, TransferCreateOutcome.Committed committed) {
            this(outcome, null, Objects.requireNonNull(committed, "committed"));
        }

        public Settlement {
            Objects.requireNonNull(outcome, "outcome");
            boolean failed = outcome.failure().isPresent();
            if ((receipt == null) == (committed == null)) {
                throw new IllegalArgumentException("One settlement response is required");
            }
            TransferStatus expected = failed ? TransferStatus.FAILED : TransferStatus.COMPLETED;
            if (committed != null && committed.response().httpStatus() != (failed ? 422 : 201)
                    || receipt != null && receipt.status() != expected) {
                throw new IllegalArgumentException("Settlement receipt status does not match the outcome");
            }
            if (receipt != null && failed && !receipt.failureCode().name().equals(outcome.failure().orElseThrow().name())) {
                throw new IllegalArgumentException("Settlement receipt failure code does not match the outcome");
            }
        }
    }
}

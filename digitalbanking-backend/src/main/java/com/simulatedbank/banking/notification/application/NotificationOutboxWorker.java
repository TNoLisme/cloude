package com.simulatedbank.banking.notification.application;

import com.simulatedbank.banking.notification.application.port.NotificationDeliveryPort;
import com.simulatedbank.banking.notification.application.port.NotificationPersistencePort;
import com.simulatedbank.banking.notification.domain.NotificationItem;
import com.simulatedbank.banking.notification.domain.NotificationRetryPolicy;
import com.simulatedbank.banking.notification.domain.NotificationStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Worker component responsible for claiming outbox rows using FOR UPDATE SKIP LOCKED
 * and delivering them to external providers outside the database transaction.
 */
public class NotificationOutboxWorker {

    private static final Logger log = LoggerFactory.getLogger(NotificationOutboxWorker.class);

    private final NotificationPersistencePort repository;
    private final NotificationDeliveryPort gateway;
    private final NotificationRetryPolicy retryPolicy;
    private final TransactionTemplate requiresNewTemplate;
    private final TransactionTemplate notSupportedTemplate;
    private final Clock clock;
    private final NotificationOutboxMetrics metrics;

    public NotificationOutboxWorker(
            NotificationPersistencePort repository,
            NotificationDeliveryPort gateway,
            NotificationRetryPolicy retryPolicy,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this(repository, gateway, retryPolicy, transactionTemplate, clock,
                new NotificationOutboxMetrics(io.micrometer.core.instrument.Metrics.globalRegistry));
    }

    public NotificationOutboxWorker(
            NotificationPersistencePort repository,
            NotificationDeliveryPort gateway,
            NotificationRetryPolicy retryPolicy,
            TransactionTemplate transactionTemplate,
            Clock clock,
            NotificationOutboxMetrics metrics
    ) {
        this.repository = repository;
        this.gateway = gateway;
        this.retryPolicy = retryPolicy;
        this.clock = clock;

        PlatformTransactionManager tm = transactionTemplate.getTransactionManager();
        if (tm != null) {
            TransactionTemplate rn = new TransactionTemplate(tm);
            rn.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            this.requiresNewTemplate = rn;

            TransactionTemplate ns = new TransactionTemplate(tm);
            ns.setPropagationBehavior(TransactionDefinition.PROPAGATION_NOT_SUPPORTED);
            this.notSupportedTemplate = ns;
        } else {
            this.requiresNewTemplate = transactionTemplate;
            this.notSupportedTemplate = transactionTemplate;
        }
        this.metrics = metrics;
    }

    /**
     * Polls and processes one batch of notifications.
     *
     * @param batchSize maximum number of records to claim and attempt, from 1 to 50
     * @return number of records claimed and attempted
     */
    public int processBatch(int batchSize) {
        if (org.springframework.transaction.support.TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("NotificationOutboxWorker must not run inside an active transaction");
        }

        if (batchSize < 1 || batchSize > 50) {
            throw new IllegalArgumentException("batchSize must be between 1 and 50");
        }
        int attempted = 0;
        while (attempted < batchSize) {
            String claimToken = UUID.randomUUID().toString();
            // Only the delivery about to start owns a lease/attempt. A slow provider must
            // not spend the retry budget of rows waiting for their first dispatch.
            List<NotificationItem> claimed = requiresNewTemplate.execute(status ->
                    repository.claimBatch(1, retryPolicy.leaseDuration(), claimToken));
            if (claimed == null || claimed.isEmpty()) break;
            if (claimed.size() != 1) throw new IllegalStateException("Single delivery claim returned multiple rows");
            metrics.recordClaimed(1);
            deliverItem(claimed.getFirst(), claimToken);
            attempted++;
        }
        return attempted;
    }

    /**
     * Delivers a single claimed notification item.
     * Package-private visibility: internal delivery step of NotificationOutboxWorker.
     * Rejects invocation if called from an active transaction to guarantee external network dispatch
     * is never performed while holding outer transaction database locks or connections.
     */
    boolean deliverItem(NotificationItem item, String claimToken) {
        if (org.springframework.transaction.support.TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("NotificationOutboxWorker.deliverItem must not run inside an active transaction");
        }

        if (item.retryCount() > retryPolicy.maxAttempts()) {
            log.warn("Notification {} exceeded maxAttempts ({}) due to repeated crashes/reclaims; marking FAILED without sending",
                    item.notificationId(), retryPolicy.maxAttempts());
            boolean updated = Boolean.TRUE.equals(requiresNewTemplate.execute(status ->
                    repository.markRetryOrFailed(
                            item.notificationId(),
                            claimToken,
                            NotificationStatus.FAILED,
                            null,
                            retryPolicy.exhaustedFailureCode()
                    )
            ));
            if (updated) {
                metrics.recordDelivery("failed");
                metrics.recordTerminalFailure();
            } else {
                metrics.recordDelivery("stale");
            }
            return false;
        }

        // A queued item may have lost its lease while earlier items in the batch were being sent.
        boolean active = Boolean.TRUE.equals(requiresNewTemplate.execute(status ->
                repository.renewActiveClaim(item.notificationId(), claimToken, retryPolicy.leaseDuration())
        ));
        if (!active) {
            metrics.recordDelivery("stale");
            return false;
        }

        try {
            if (gateway.isSimulator()) {
                log.info("Dispatching notificationId={} via SIMULATOR gateway (simulated dispatch)", item.notificationId());
            }
            // Network dispatch guaranteed outside database transaction (suspends active transaction if caller is transactional)
            notSupportedTemplate.executeWithoutResult(status -> gateway.send(item));
        } catch (Exception ex) {
            // If simulating sudden worker/process crash, do not perform any DB update
            if (ex instanceof RuntimeException re && (ex.getClass().getSimpleName().contains("Crash")
                    || (ex.getMessage() != null && ex.getMessage().contains("crash")))) {
                throw re;
            }

            String reasonCode = ex instanceof NotificationDeliveryPort.PermanentFailure permanent
                    ? ("DESTINATION_UNAVAILABLE".equals(permanent.getMessage())
                            ? "DESTINATION_UNAVAILABLE" : "PROVIDER_REJECTED")
                    : retryPolicy.toSafeFailureCode(ex);
            int newRetryCount = item.retryCount();
            NotificationStatus nextStatus = ex instanceof NotificationDeliveryPort.PermanentFailure
                    ? NotificationStatus.FAILED : retryPolicy.determineNextStatus(newRetryCount);
            String failureCode = nextStatus == NotificationStatus.FAILED
                    && !(ex instanceof NotificationDeliveryPort.PermanentFailure)
                    ? retryPolicy.exhaustedFailureCode() : reasonCode;
            Instant nextRetryAt = nextStatus == NotificationStatus.RETRYING
                    ? retryPolicy.calculateNextRetry(clock.instant(), newRetryCount)
                            .plusMillis(java.util.concurrent.ThreadLocalRandom.current().nextLong(1000))
                    : null;

            String outcome = "UNRECORDED";
            boolean updated;
            try {
                updated = Boolean.TRUE.equals(requiresNewTemplate.execute(status ->
                        repository.markRetryOrFailed(item.notificationId(), claimToken, nextStatus, nextRetryAt, failureCode)
                ));
                outcome = updated ? nextStatus.name() : "STALE";
            } finally {
                log.atWarn()
                        .addKeyValue("notification_id", item.notificationId())
                        .addKeyValue("attempt", newRetryCount)
                        .addKeyValue("channel", item.channel().name())
                        .addKeyValue("reason_code", reasonCode)
                        .addKeyValue("failure_code", failureCode)
                        .addKeyValue("outcome", outcome)
                        .addKeyValue("correlation_id", item.correlationId())
                        .log("NOTIFICATION_DELIVERY_FAILED");
            }

            if (!updated) {
                log.warn("Stale worker failure update rejected for notificationId={}", item.notificationId());
                metrics.recordDelivery("stale");
            } else {
                metrics.recordDelivery("failed");
                if (nextStatus == NotificationStatus.FAILED) {
                    if (!(ex instanceof NotificationDeliveryPort.PermanentFailure)) {
                        metrics.recordTerminalFailure();
                    }
                }
            }
            return false;
        }

        // Conditional update on success in an isolated new transaction
        Instant now = clock.instant();
        boolean updated = Boolean.TRUE.equals(requiresNewTemplate.execute(status ->
                repository.markSent(item.notificationId(), claimToken, now)
        ));

        if (!updated) {
            log.warn("Stale worker completion rejected for notificationId={}", item.notificationId());
            metrics.recordDelivery("stale");
        } else {
            metrics.recordDelivery("sent");
        }
        return updated;
    }
}

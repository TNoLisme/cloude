package com.simulatedbank.banking.common.config;

import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.encoder.EncoderBase;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.context.RequestContext;
import com.simulatedbank.banking.common.context.SecurityAuditFallbackLog;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import org.slf4j.event.KeyValuePair;

/** Fail-closed stdout boundary: never serialize arbitrary messages, arguments, MDC or throwables. */
public final class SafeJsonLogEncoder extends EncoderBase<ILoggingEvent> {
    private final ObjectMapper mapper = new ObjectMapper();
    private String service = "digital-banking-backend";
    private static final String ACCOUNT_AUDIT_LOGGER = "com.simulatedbank.banking.account.AUDIT";
    private static final Set<String> AUDIT_LOGGERS = Set.of(
            "com.simulatedbank.banking.common.AUDIT",
            "com.simulatedbank.banking.customer.AUDIT",
            ACCOUNT_AUDIT_LOGGER,
            "com.simulatedbank.banking.admin.AUDIT");
    private static final Set<String> AUDIT_EVENTS = Set.of(
            "SECURITY_AUDIT", "SECURITY_AUDIT_WRITE_FAILED");
    private static final Set<String> AUDIT_ENTITY_TYPES = Set.of(
            "CUSTOMER", "ACCOUNT", "TRANSFER", "LIMIT_CONFIG", "AUDIT_LOG",
            "APPROVAL_REQUEST", "FRAUD_FLAG", "AUTH_CHALLENGE", "SESSION", "UNKNOWN");
    /** Admin approval catalog actions (design/01 §5.3) reachable through the C2/C3 adapter. */
    private static final Set<String> ADMIN_AUDIT_ACTIONS = Set.of(
            "LIMIT_CHANGE_REQUESTED", "LIMIT_CHANGE_APPROVED", "LIMIT_CHANGE_REJECTED",
            "ROLE_CHANGE_REQUESTED", "ROLE_CHANGE_APPROVED", "ROLE_CHANGE_REJECTED");
    private static final Set<String> APPROVAL_REQUEST_TYPES = Set.of("LIMIT_CHANGE", "ROLE_CHANGE");
    /** BE-ADM-OPS-01 workflow facts: logger + message pair, bounded key catalog only. */
    private static final String WORKFLOW_LOGGER = "com.simulatedbank.banking.admin.WORKFLOW";
    private static final String WORKFLOW_EVENT = "ADMIN_APPROVAL_WORKFLOW";
    private static final Set<String> WORKFLOW_DECISIONS = Set.of("APPROVE", "REJECT");
    private static final Set<String> WORKFLOW_PROVIDERS = Set.of("IDENTITY", "LIMIT", "AUDIT");
    private static final Set<String> WORKFLOW_OUTCOMES = Set.of(
            "SUCCESS", "FAILURE", "REJECTED", "REPLAYED", "CONFLICT", "EXHAUSTED", "ERROR",
            "PROVIDER_FAILURE", "VERSION_CONFLICT", "AUDIT_FAILURE", "STEP_UP_FAILURE", "TECHNICAL_FAILURE");
    private static final Set<String> WORKFLOW_AGE_BUCKETS = Set.of(
            "LT_5M", "5M_30M", "30M_1H", "1H_6H", "6H_24H", "GT_24H");
    private static final Set<String> RECOVERY_REASONS = Set.of("CONTEXT_INVALID", "CLAIM_UNCERTAIN", "FENCE_UNSAFE",
            "EVIDENCE_UNSAFE", "OUTCOME_UNCERTAIN", "RETRY_EXHAUSTED");
    private static final Set<String> NOTIFICATION_REASONS = Set.of("UNKNOWN_ERROR", "GATEWAY_TIMEOUT",
            "PROVIDER_UNAVAILABLE", "PROVIDER_TEMPORARY_ERROR", "DESTINATION_UNAVAILABLE", "PROVIDER_REJECTED",
            "DELIVERY_EXHAUSTED");
    private static final Set<String> OTP_REASONS = Set.of("TIMEOUT", "UNAVAILABLE", "THROTTLED", "REJECTED",
            "INVALID_RESPONSE", "UNCONFIGURED", "AMBIGUOUS");
    private static final Set<String> DELIVERY_OUTCOMES = Set.of("RETRYING", "FAILED", "STALE", "UNRECORDED");
    private static final Set<String> OTP_OUTCOMES = Set.of("RETRYABLE", "FAILED");
    private static final Set<String> CHANNELS = Set.of("SMS", "EMAIL", "IN_APP");
    private String environment = "local";

    public void setService(String service) { this.service = service; }
    public void setEnvironment(String environment) { this.environment = environment; }
    @Override public byte[] headerBytes() { return null; }
    @Override public byte[] footerBytes() { return null; }

    @Override
    public byte[] encode(ILoggingEvent event) {
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("timestamp", Instant.ofEpochMilli(event.getTimeStamp()).toString());
        fields.put("level", event.getLevel().toString());
        fields.put("service", service);
        fields.put("environment", environment);
        fields.put("logger", event.getLoggerName());
        String correlation = event.getMDCPropertyMap().get("correlationId");
        String request = event.getMDCPropertyMap().get("requestId");
        fields.put("correlation_id", RequestContext.isValidCorrelationId(correlation) ? correlation : null);
        fields.put("request_id", request != null && request.matches("[0-9a-f-]{36}") ? request : null);
        // Only the fixed completion event can contribute HTTP fields. Other log content is omitted.
        boolean completion = event.getLoggerName().equals("com.simulatedbank.banking.common.context.HttpRequestLog")
                && event.getMessage().equals("HTTP_REQUEST_COMPLETED");
        boolean securityAudit = AUDIT_LOGGERS.contains(event.getLoggerName())
                && AUDIT_EVENTS.contains(event.getMessage());
        boolean securityGap = SecurityAuditGapLogger.class.getName().equals(event.getLoggerName())
                && "SECURITY_AUDIT_GAP".equals(event.getMessage());
        boolean securityFallback = SecurityAuditFallbackLog.class.getName().equals(event.getLoggerName())
                && SecurityAuditFallbackLog.EVENT.equals(event.getMessage());
        boolean workflow = WORKFLOW_LOGGER.equals(event.getLoggerName())
                && WORKFLOW_EVENT.equals(event.getMessage());
        boolean fraudEngineError = "com.simulatedbank.banking.fraud.adapter.out.JdbcFraudEvaluation".equals(event.getLoggerName())
                && "FRAUD_ENGINE_ERROR".equals(event.getMessage());
        boolean recoveryIncident = "com.simulatedbank.banking.transfer.adapter.out.integration.TransferRecoveryAdapter"
                .equals(event.getLoggerName()) && "TRANSFER_RECOVERY_INCIDENT".equals(event.getMessage());
        boolean recoveryScanFailed = "com.simulatedbank.transfercandidate.recovery.TransferRecoveryJob"
                .equals(event.getLoggerName()) && "TRANSFER_RECOVERY_SCAN_FAILED".equals(event.getMessage());
        boolean notificationFailure = "com.simulatedbank.banking.notification.application.NotificationOutboxWorker"
                .equals(event.getLoggerName()) && "NOTIFICATION_DELIVERY_FAILED".equals(event.getMessage());
        boolean otpFailure = "com.simulatedbank.banking.identity.application.OtpDispatchService"
                .equals(event.getLoggerName()) && "OTP_DELIVERY_FAILED".equals(event.getMessage());
        fields.put("event", completion ? "HTTP_REQUEST_COMPLETED"
                : securityGap ? "SECURITY_AUDIT_GAP"
                : securityFallback ? SecurityAuditFallbackLog.EVENT
                : securityAudit ? event.getMessage()
                : workflow ? WORKFLOW_EVENT
                : recoveryIncident || recoveryScanFailed || notificationFailure || otpFailure ? event.getMessage()
                : fraudEngineError ? "FRAUD_ENGINE_ERROR" : "APPLICATION_LOG");
        if (recoveryIncident && event.getKeyValuePairs() != null) {
            for (KeyValuePair pair : event.getKeyValuePairs()) {
                if (("reason".equals(pair.key) && pair.value instanceof String reason && RECOVERY_REASONS.contains(reason))
                        || ("transfer_id".equals(pair.key) && pair.value instanceof String id && id.matches("[1-9][0-9]{0,18}"))) {
                    fields.put(pair.key, pair.value);
                }
            }
        }
        if (fraudEngineError && event.getKeyValuePairs() != null) {
            for (KeyValuePair pair : event.getKeyValuePairs()) {
                if (("category".equals(pair.key)
                            && ("ENGINE_SQL".equals(pair.value) || "EVIDENCE_ENCODING".equals(pair.value)
                                || "EVALUATION_BUDGET".equals(pair.value)))
                        || ("fallback".equals(pair.key) && "ALLOW".equals(pair.value))
                        || ("correlation_id".equals(pair.key) && pair.value instanceof String id
                            && RequestContext.isValidCorrelationId(id))) {
                    fields.put(pair.key, pair.value);
                }
            }
        }
        if ((completion || securityGap || securityFallback) && event.getKeyValuePairs() != null) {
            for (KeyValuePair pair : event.getKeyValuePairs()) {
                Object value = pair.value;
                boolean allowed = switch (pair.key) {
                    case "route" -> completion && value instanceof String s && s.length() <= 256
                            && s.matches("[A-Za-z0-9/{}_.:*?-]+");
                    case "method" -> completion && value instanceof String s && s.matches("GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|OTHER");
                    case "status" -> completion && value instanceof Integer n && n >= 100 && n <= 599;
                    case "latency_ms" -> completion && value instanceof Long n && n >= 0;
                    case "user_id" -> value instanceof String s && s.matches("sha256:[0-9a-f]{64}");
                    case "action" -> (completion && "HTTP_REQUEST".equals(value))
                            || (securityGap && "SECURITY_ACCESS_DENIED".equals(value))
                            || (securityFallback && ("SECURITY_ACCESS_DENIED".equals(value)
                                    || "SECURITY_IDEMPOTENCY_CONFLICT".equals(value)));
                    case "outcome" -> completion && ("SUCCESS".equals(value) || "CLIENT_ERROR".equals(value) || "SERVER_ERROR".equals(value))
                            || securityGap && "REJECTED".equals(value)
                            || securityFallback && "REJECTED".equals(value);
                    case "error_code" -> completion && value instanceof String s && isErrorCode(s);
                    default -> false;
                };
                if (allowed) fields.put(pair.key, value);
            }
        } else if (securityAudit) {
            addSecurityAuditFields(fields, event);
        } else if (workflow) {
            addWorkflowFields(fields, event);
        }
        if (notificationFailure || otpFailure) {
            addDeliveryFields(fields, event, otpFailure);
        }
        if (event.getThrowableProxy() != null && !workflow && !notificationFailure && !otpFailure) {
            fields.put("exception_type", event.getThrowableProxy().getClassName());
        }
        try {
            return (mapper.writeValueAsString(fields) + "\n").getBytes(StandardCharsets.UTF_8);
        } catch (Exception failure) {
            // No fallback to raw data, even if encoding fails.
            return "{\"event\":\"LOG_ENCODING_FAILED\"}\n".getBytes(StandardCharsets.UTF_8);
        }
    }

    private static void addDeliveryFields(Map<String, Object> fields, ILoggingEvent event, boolean otp) {
        if (event.getKeyValuePairs() == null) return;
        for (KeyValuePair pair : event.getKeyValuePairs()) {
            Object value = pair.value;
            boolean allowed = switch (pair.key) {
                case "notification_id" -> !otp && value instanceof Long id && id > 0;
                case "challenge_id" -> otp && value instanceof Long id && id > 0;
                case "attempt" -> value instanceof Integer count && count > 0;
                case "channel" -> value instanceof String s && CHANNELS.contains(s);
                case "reason_code" -> value instanceof String s && (otp ? OTP_REASONS : NOTIFICATION_REASONS).contains(s);
                case "failure_code" -> !otp && value instanceof String s && NOTIFICATION_REASONS.contains(s);
                case "outcome" -> value instanceof String s && (otp ? OTP_OUTCOMES : DELIVERY_OUTCOMES).contains(s);
                case "correlation_id" -> value instanceof String s && RequestContext.isValidCorrelationId(s);
                default -> false;
            };
            if (allowed) fields.put(pair.key, value);
        }
    }

    private static void addSecurityAuditFields(Map<String, Object> fields, ILoggingEvent event) {
        if (event.getKeyValuePairs() == null) {
            return;
        }
        for (KeyValuePair pair : event.getKeyValuePairs()) {
            Object value = pair.value;
            boolean allowed = switch (pair.key) {
                case "action" -> isAuditAction(value);
                case "audit_class" -> "C2".equals(value) || "C3".equals(value);
                case "outcome" -> "REJECTED".equals(value) || "WRITE_FAILED".equals(value)
                        || "SUCCESS".equals(value);
                case "actor_user_id" -> value == null || value instanceof Long id && id > 0;
                case "actor_customer_id" -> ACCOUNT_AUDIT_LOGGER.equals(event.getLoggerName())
                        && value instanceof Long id && id > 0;
                case "actor_roles" -> value instanceof String roles && roles.length() <= 128
                        && roles.matches("(?:[A-Z][A-Z0-9_]*(?:,[A-Z][A-Z0-9_]*)*)?");
                case "entity_type" -> value instanceof String type && AUDIT_ENTITY_TYPES.contains(type);
                case "entity_id" -> value == null
                        || value instanceof String id && id.matches("[1-9][0-9]{0,18}");
                case "request_type" -> value == null
                        || value instanceof String type && APPROVAL_REQUEST_TYPES.contains(type);
                case "reason_code" -> value == null || value instanceof String code && isErrorCode(code);
                case "correlation_id" -> value instanceof String id && RequestContext.isValidCorrelationId(id);
                case "request_id" -> value instanceof String id && id.matches("[0-9a-f-]{36}");
                default -> false;
            };
            if (allowed) {
                fields.put(pair.key, value);
            }
        }
    }

    private static void addWorkflowFields(Map<String, Object> fields, ILoggingEvent event) {
        if (event.getKeyValuePairs() == null) {
            return;
        }
        for (KeyValuePair pair : event.getKeyValuePairs()) {
            Object value = pair.value;
            boolean allowed = switch (pair.key) {
                case "stage" -> value instanceof String stage && stage.matches("[A-Z][A-Z0-9_]{0,31}");
                case "request_type" -> value instanceof String type && APPROVAL_REQUEST_TYPES.contains(type);
                case "decision" -> value instanceof String decision && WORKFLOW_DECISIONS.contains(decision);
                case "provider" -> value instanceof String provider && WORKFLOW_PROVIDERS.contains(provider);
                case "operation" -> value instanceof String operation
                        && operation.matches("[A-Z][A-Z0-9_]{0,63}");
                case "outcome" -> value instanceof String outcome && WORKFLOW_OUTCOMES.contains(outcome);
                case "error_code" -> value instanceof String code && isErrorCode(code);
                case "attempts" -> value instanceof Integer count && count >= 0 && count <= 1_000_000
                        || value instanceof String digits && digits.matches("[0-9]{1,7}");
                case "age_bucket" -> value instanceof String bucket && WORKFLOW_AGE_BUCKETS.contains(bucket);
                case "approval_id" -> value instanceof String id && id.matches("[1-9][0-9]{0,18}");
                case "correlation_id" -> value instanceof String id && RequestContext.isValidCorrelationId(id);
                case "request_id" -> value instanceof String id && id.matches("[0-9a-f-]{36}");
                default -> false;
            };
            if (allowed) {
                fields.put(pair.key, value);
            }
        }
    }

    private static boolean isAuditAction(Object value) {
        return "SECURITY_ACCESS_DENIED".equals(value)
                || value instanceof String action && ADMIN_AUDIT_ACTIONS.contains(action);
    }

    private static boolean isErrorCode(String value) {
        try {
            com.simulatedbank.banking.common.error.ErrorCode.valueOf(value);
            return true;
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }
}

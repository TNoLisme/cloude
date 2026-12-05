package com.simulatedbank.banking.common.config;

import com.simulatedbank.banking.common.context.CorrelationAndRequestIdFilter;
import com.simulatedbank.banking.common.context.RequestContext;
import com.simulatedbank.banking.common.context.RequestContextHolder;

import io.micrometer.core.instrument.MeterRegistry;

import jakarta.servlet.http.HttpServletRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.security.authorization.event.AuthorizationDeniedEvent;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Audit C3 cho các lượt truy cập bị từ chối ở security chain dùng chung (`SECURITY_ACCESS_DENIED`,
 * design/01. audit-traceability.md §5.2/§5.3/§5.6 — outcome `REJECTED`, best-effort, không bao giờ
 * đổi response 403 thành 500 hay rollback gì cả).
 *
 * <p>Nguồn sự kiện: {@code AuthorizationDeniedEvent} mà Spring Security phát mặc định cho các quyết
 * định DENY của {@code AuthorizationFilter} (cấu hình trong {@link
 * SecurityFilterChainConfig#securityFilterChain}). Mọi deny hợp lệ có security log và metric. Deny
 * trên các route đọc BE-INT-03 còn phát {@link ReadAccessDenied} cho Audit.
 *
 * <p>Ranh giới: KHÔNG import module nghiệp vụ (BE-CON-08/18); entity type suy ra bằng bảng ánh xạ
 * đóng tĩnh theo tài nguyên trong path (`customers` → `CUSTOMER`, …), không suy diễn gì thêm; không
 * log PII, token, ciphertext hay user-agent. `actor_user_id` là ID số của principal tin cậy
 * (snapshot {@link SessionAuthenticator.Session} do {@code SessionAuthenticationFilter} đặt). Sự
 * kiện 401 và các lỗi validation không phát sự kiện này (design/01 §5.7).
 */
@Component
public class SecurityAccessDeniedAuditor {

    private static final Logger LOG =
            LoggerFactory.getLogger("com.simulatedbank.banking.common.AUDIT");

    /** Bảng ánh xạ đóng: tài nguyên REST → `entity_type` theo design/01 §6.3. */
    private static final Map<String, String> ENTITY_TYPES =
            Map.ofEntries(
                    Map.entry("customers", "CUSTOMER"),
                    Map.entry("users", "APP_USER"),
                    Map.entry("accounts", "ACCOUNT"),
                    Map.entry("transfers", "TRANSFER"),
                    Map.entry("transactions", "TRANSFER"),
                    Map.entry("limits", "LIMIT_CONFIG"),
                    Map.entry("audit", "AUDIT_LOG"),
                    Map.entry("approvals", "APPROVAL_REQUEST"),
                    Map.entry("fraud-flags", "FRAUD_FLAG"),
                    Map.entry("challenges", "AUTH_CHALLENGE"),
                    Map.entry("session", "SESSION"));

    /**
     * Tài nguyên ghi của Admin (`POST /api/v1/admin/limits|roles|approvals[/{id}][/approve]`). Theo
     * design/01 §6.3, entity cho limit/role change là {@code APPROVAL_REQUEST} với `entity_id =
     * approval_id`; không có entity `ROLE` trong catalog nên không được phát ra.
     */
    private static final Set<String> ADMIN_APPROVAL_RESOURCES =
            Set.of("limits", "roles", "approvals");

    private static final Pattern CUSTOMER_DETAIL =
            Pattern.compile("/api/v1/admin/customers/([^/]+)");
    private static final Pattern CUSTOMER_ACCOUNTS =
            Pattern.compile("/api/v1/admin/customers/([^/]+)/accounts");
    private static final Pattern CUSTOMER_ACTIVATE =
            Pattern.compile("/api/v1/admin/customers/([^/]+)/activate");
    private static final Pattern ACCOUNT_DETAIL = Pattern.compile("/api/v1/accounts/([^/]+)");
    private static final Pattern APPROVAL_DETAIL =
            Pattern.compile("/api/v1/admin/approvals/([^/]+)");
    private static final Pattern AUDIT_DETAIL = Pattern.compile("/api/v1/audit/([^/]+)");
    private static final Pattern FRAUD_REVIEW =
            Pattern.compile("/api/v1/fraud-flags/([^/]+)/review");
    private static final Pattern ADMIN_WRITE =
            Pattern.compile("/api/v1/admin/(?:limits|roles)(?:/([^/]+)/approve)?");

    private final MeterRegistry meterRegistry;
    private final ApplicationEventPublisher events;

    public SecurityAccessDeniedAuditor(
            MeterRegistry meterRegistry, ApplicationEventPublisher events) {
        this.meterRegistry = meterRegistry;
        this.events = events;
    }

    @EventListener
    public void onAuthorizationDenied(AuthorizationDeniedEvent<?> event) {
        try {
            record(event);
        } catch (RuntimeException failure) {
            // C3 best-effort: sự kiện audit không được làm hỏng response 403 của chain, nhưng không
            // được im lặng —
            // metric failure + security log thay cho audit record (design/01 §5.2).
            recordFailure();
        }
    }

    private void record(AuthorizationDeniedEvent<?> event) {
        // Chỉ audit 403 sau xác thực: principal phải là snapshot Session tin cậy. Deny cho caller
        // vô danh (→ 401 entry point) và mọi lỗi trước AuthorizationFilter không thuộc sự kiện này
        // (design/01 §5.7: 401 không audit; validation error chỉ technical log).
        Authentication authentication = event.getAuthentication().get();
        if (authentication == null
                || !(authentication.getPrincipal()
                        instanceof SessionAuthenticator.Session session)) {
            return;
        }
        Long actorUserId = Long.parseLong(session.userId());
        String actorRoles = rolesOf(session.authorities());
        HttpServletRequest request =
                event.getObject() instanceof HttpServletRequest servlet ? servlet : null;
        String[] entity =
                request != null
                        ? resolveEntity(request.getRequestURI())
                        : new String[] {"UNKNOWN", null};
        RequestContext context =
                request != null
                                && request.getAttribute(
                                                CorrelationAndRequestIdFilter.CONTEXT_ATTRIBUTE)
                                        instanceof RequestContext snapshot
                        ? snapshot
                        : null;
        logDenial(
                actorUserId,
                actorRoles,
                entity[0],
                entity[1],
                context != null ? context.correlationId() : null,
                context != null ? context.requestId() : null);
        if (request != null && context != null) {
            var target =
                    durableTarget(
                            request.getMethod(),
                            request.getRequestURI().substring(request.getContextPath().length()));
            if (target != null) {
                events.publishEvent(
                        new ReadAccessDenied(
                                actorUserId,
                                actorRoles,
                                target[0],
                                target[1],
                                context.correlationId()));
            }
        }
    }

    public void recordReadDenial(
            SessionAuthenticator.Session actor,
            String entityType,
            long entityId,
            String correlationId) {
        recordResourceDenial(actor, entityType, Long.toString(entityId), correlationId);
    }

    public void recordResourceDenial(
            SessionAuthenticator.Session actor,
            String entityType,
            String entityId,
            String correlationId) {
        try {
            long userId = Long.parseLong(actor.userId());
            String roles = rolesOf(actor.authorities());
            String requestId =
                    RequestContextHolder.current().map(RequestContext::requestId).orElse(null);
            logDenial(userId, roles, entityType, entityId, correlationId, requestId);
            events.publishEvent(
                    new ReadAccessDenied(userId, roles, entityType, entityId, correlationId));
        } catch (RuntimeException failure) {
            recordFailure();
        }
    }

    private void logDenial(
            long actorUserId,
            String actorRoles,
            String entityType,
            String entityId,
            String correlationId,
            String requestId) {
        counter(
                "security.audit.events",
                "action",
                "SECURITY_ACCESS_DENIED",
                "outcome",
                "REJECTED",
                "entity_type",
                entityType);
        LOG.atInfo()
                .addKeyValue("action", "SECURITY_ACCESS_DENIED")
                .addKeyValue("outcome", "REJECTED")
                .addKeyValue("actor_user_id", actorUserId)
                .addKeyValue("actor_roles", actorRoles)
                .addKeyValue("entity_type", entityType)
                .addKeyValue("entity_id", entityId)
                .addKeyValue("reason_code", "AUTH_FORBIDDEN")
                .addKeyValue("correlation_id", correlationId)
                .addKeyValue("request_id", requestId)
                .log("SECURITY_AUDIT");
    }

    private void recordFailure() {
        counter(
                "security.audit.failures",
                "action",
                "SECURITY_ACCESS_DENIED",
                "outcome",
                "WRITE_FAILED");
        LOG.atError()
                .addKeyValue("action", "SECURITY_ACCESS_DENIED")
                .addKeyValue("outcome", "WRITE_FAILED")
                .log("SECURITY_AUDIT_WRITE_FAILED");
    }

    private static String[] durableTarget(String method, String path) {
        if ("/api/v1/customers/me/national-id".equals(path)
                && (method.equals("GET") || method.equals("POST")))
            return new String[] {"CUSTOMER", null};
        if (path.startsWith("/api/v1/admin/retention/")
                && (method.equals("GET") || method.equals("POST")))
            return new String[] {"LEGAL_HOLD", null};
        if ("POST".equals(method) && path.matches("/api/v1/admin/accounts/[^/]+/status"))
            return new String[] {"ACCOUNT", safeId(path.split("/")[5])};
        if ("POST".equals(method) && path.matches("/api/v1/admin/account-status/[^/]+/approve"))
            return new String[] {"APPROVAL_REQUEST", safeId(path.split("/")[5])};
        if ("POST".equals(method)) {
            if ("/api/v1/admin/limits/default-backfill".equals(path))
                return new String[] {"LIMIT_CONFIG", null};
            var activation = CUSTOMER_ACTIVATE.matcher(path);
            if (activation.matches()) return new String[] {"CUSTOMER", safeId(activation.group(1))};
            var adminWrite = ADMIN_WRITE.matcher(path);
            if (adminWrite.matches()) {
                return new String[] {"APPROVAL_REQUEST", safeId(adminWrite.group(1))};
            }
            var fraudReview = FRAUD_REVIEW.matcher(path);
            return fraudReview.matches()
                    ? new String[] {"FRAUD_FLAG", safeId(fraudReview.group(1))}
                    : null;
        }
        if (!"GET".equals(method)) {
            return null;
        }
        if ("/api/v1/limits".equals(path)) return new String[] {"LIMIT_CONFIG", null};
        if ("/api/v1/admin/users".equals(path)) return new String[] {"APP_USER", null};
        if ("/api/v1/fraud-flags".equals(path)) return new String[] {"FRAUD_FLAG", null};
        if ("/api/v1/admin/approvals".equals(path)) return new String[] {"APPROVAL_REQUEST", null};
        if ("/api/v1/audit".equals(path) || "/api/v1/audit/export".equals(path))
            return new String[] {"AUDIT_LOG", null};
        var approval = APPROVAL_DETAIL.matcher(path);
        if (approval.matches()) return new String[] {"APPROVAL_REQUEST", safeId(approval.group(1))};
        var audit = AUDIT_DETAIL.matcher(path);
        if (audit.matches()) return new String[] {"AUDIT_LOG", safeId(audit.group(1))};
        if ("/api/v1/customers/me".equals(path)) {
            return new String[] {"CUSTOMER", null};
        }
        if ("/api/v1/accounts".equals(path)) {
            return new String[] {"ACCOUNT", null};
        }
        var customer = CUSTOMER_DETAIL.matcher(path);
        if (customer.matches()) {
            return new String[] {"CUSTOMER", safeId(customer.group(1))};
        }
        var customerAccounts = CUSTOMER_ACCOUNTS.matcher(path);
        if (customerAccounts.matches()) {
            return new String[] {"CUSTOMER", safeId(customerAccounts.group(1))};
        }
        var account = ACCOUNT_DETAIL.matcher(path);
        return account.matches() ? new String[] {"ACCOUNT", safeId(account.group(1))} : null;
    }

    private static String safeId(String segment) {
        return segment != null && segment.matches("[1-9][0-9]{0,18}") ? segment : null;
    }

    private static String rolesOf(Set<String> authorities) {
        Set<String> roles = new LinkedHashSet<>();
        for (String authority : authorities) {
            if (authority.startsWith("ROLE_")) {
                roles.add(authority.substring("ROLE_".length()));
            }
        }
        return String.join(",", roles);
    }

    /**
     * Phân rã path cuối cùng của URI (không chứa query/header): segment số dương là `entity_id`,
     * segment đứng trước là tài nguyên ánh xạ qua {@link #ENTITY_TYPES}; tài nguyên không nằm trong
     * bảng ánh xạ → `UNKNOWN` (label metric phải bounded, không bao giờ chứa input client).
     *
     * <p>Nhánh Admin (`/api/v1/admin/{limits|roles|approvals}[/{approvalId}][/approve]`) luôn trả
     * `APPROVAL_REQUEST` + `approval_id` đúng design/01 §6.3, kể cả khi path kết thúc bằng
     * `approve`; không phát entity `ROLE`/`UNKNOWN` cho các lượt deny của workflow duyệt.
     */
    private static String[] resolveEntity(String requestUri) {
        if (requestUri == null || requestUri.isBlank()) {
            return new String[] {"UNKNOWN", null};
        }
        String path =
                requestUri.indexOf('?') >= 0
                        ? requestUri.substring(0, requestUri.indexOf('?'))
                        : requestUri;
        String[] segments = path.split("/");
        if (segments.length < 2) {
            return new String[] {"UNKNOWN", null};
        }
        if (isAdminApprovalPath(segments)) {
            return new String[] {"APPROVAL_REQUEST", lastNumericSegment(segments)};
        }
        String last = segments[segments.length - 1];
        String entityId = safeId(last);
        String resource = entityId != null ? segments[segments.length - 2] : last;
        return new String[] {ENTITY_TYPES.getOrDefault(resource, "UNKNOWN"), entityId};
    }

    /** `/api/v1/admin/{limits|roles|approvals}…` — workflow duyệt Admin (design/01 §6.3). */
    private static boolean isAdminApprovalPath(String[] segments) {
        return segments.length > 4
                && "api".equals(segments[1])
                && "v1".equals(segments[2])
                && "admin".equals(segments[3])
                && ADMIN_APPROVAL_RESOURCES.contains(segments[4]);
    }

    private static String lastNumericSegment(String[] segments) {
        for (int index = segments.length - 1; index > 3; index--) {
            if (safeId(segments[index]) != null) {
                return segments[index];
            }
        }
        return null;
    }

    private void counter(String name, String... tags) {
        try {
            meterRegistry.counter(name, tags).increment();
        } catch (RuntimeException metricsFailure) {
            LOG.error("AUDIT_METRIC_WRITE_FAILED meter={}", name);
        }
    }
}

package com.simulatedbank.banking.common.error;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.context.CorrelationAndRequestIdFilter;
import com.simulatedbank.banking.common.context.RequestContext;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Shared MVC/filter/security formatter. IMP-03 supplies a validated request attribute
 * correlationId.
 */
@Component
public class ProblemWriter {

    private static final Logger LOG = LoggerFactory.getLogger(ProblemWriter.class);
    private final Clock clock;
    private final ObjectMapper objectMapper;

    public ProblemWriter(Clock clock, ObjectMapper objectMapper) {
        this.clock = clock;
        this.objectMapper = objectMapper;
    }

    public ProblemResponse create(
            ErrorCode code,
            String safeDetail,
            HttpServletRequest request,
            List<ProblemResponse.FieldError> errors,
            Map<String, Object> safeExtensions) {
        Object attribute = request.getAttribute("correlationId");
        String correlationId =
                attribute instanceof String value && RequestContext.isValidCorrelationId(value)
                        ? value
                        : UUID.randomUUID().toString();
        request.setAttribute("correlationId", correlationId);
        request.setAttribute(
                com.simulatedbank.banking.common.context.HttpRequestLog.ERROR_ATTRIBUTE,
                code.name());
        return new ProblemResponse(
                code.type(),
                code.title(),
                code.httpStatus(),
                safeDetail,
                request.getRequestURI(),
                code.name(),
                correlationId,
                clock.instant(),
                code.retryable(),
                errors,
                safeExtensions);
    }

    public ResponseEntity<ProblemResponse> response(
            ProblemResponse problem, HttpServletRequest request) {
        log(problem);
        HttpHeaders headers = headers(problem);
        // MVC appends entity headers. The servlet filter already owns this header on a traced
        // request.
        if (request.getAttribute(CorrelationAndRequestIdFilter.CONTEXT_ATTRIBUTE)
                instanceof RequestContext) {
            headers.remove(CorrelationAndRequestIdFilter.HEADER);
        }
        return ResponseEntity.status(problem.status()).headers(headers).body(problem);
    }

    public void write(HttpServletResponse response, ProblemResponse problem) throws IOException {
        write(response, problem, null);
    }

    /** Rate limiter supplies the actual remaining window; other errors keep existing defaults. */
    public void write(HttpServletResponse response, ProblemResponse problem, Long retryAfterSeconds)
            throws IOException {
        if (retryAfterSeconds != null
                && (retryAfterSeconds <= 0 || !problem.code().equals("RATE_LIMITED"))) {
            throw new IllegalArgumentException(
                    "Retry override requires a positive rate-limit window");
        }
        if (response.isCommitted()) {
            return;
        }
        byte[] body = objectMapper.writeValueAsBytes(problem);
        // resetBuffer does not release a selected Writer/OutputStream. Servlet 6.1 enforces
        // that exclusivity; reset the uncommitted response and retain security/CORS/cookie headers.
        Map<String, List<String>> preservedHeaders = new LinkedHashMap<>();
        for (String name : response.getHeaderNames()) {
            preservedHeaders.put(name, List.copyOf(response.getHeaders(name)));
        }
        response.reset();
        preservedHeaders.forEach(
                (name, values) -> values.forEach(value -> response.addHeader(name, value)));
        response.setStatus(problem.status());
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        HttpHeaders headers = headers(problem);
        if (retryAfterSeconds != null) {
            headers.set(HttpHeaders.RETRY_AFTER, retryAfterSeconds.toString());
        }
        headers.forEach((name, values) -> response.setHeader(name, values.getFirst()));
        response.setContentLength(body.length);
        response.getOutputStream().write(body);
        log(problem);
    }

    private HttpHeaders headers(ProblemResponse problem) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        headers.set(CorrelationAndRequestIdFilter.HEADER, problem.correlationId());
        if (problem.status() == 401) {
            headers.set(HttpHeaders.WWW_AUTHENTICATE, "Bearer realm=\"digital-banking\"");
        }
        ErrorCode code = ErrorCode.valueOf(problem.code());
        Object retry = problem.extensions().get("retryAfterSeconds");
        if (code == ErrorCode.RATE_LIMITED
                && retry instanceof Long retrySeconds
                && retrySeconds > 0) {
            // 07 §2.8/BE-API-12: giá trị thật từ limiter; lỗi khác giữ fallback 2s mặc định.
            headers.set(HttpHeaders.RETRY_AFTER, retrySeconds.toString());
        } else if (code == ErrorCode.IDEMPOTENCY_IN_PROGRESS
                || code == ErrorCode.RATE_LIMITED
                || code == ErrorCode.SERVICE_UNAVAILABLE) {
            // 2 seconds is within design/02 §7.10's proposed 1–5 second range.
            headers.set(HttpHeaders.RETRY_AFTER, "2");
        }
        return headers;
    }

    private void log(ProblemResponse problem) {
        // No throwable, raw path, validation message/value or owner extension enters the log.
        LOG.warn(
                "HTTP failure code={} status={} correlationId={}",
                problem.code(),
                problem.status(),
                problem.correlationId());
    }
}

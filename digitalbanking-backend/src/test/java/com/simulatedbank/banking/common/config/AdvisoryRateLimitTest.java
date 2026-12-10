package com.simulatedbank.banking.common.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.error.ProblemWriter;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/**
 * The advisory endpoint must not consume the transfer creation quota: a review screen can render
 * several times, while POST /transfers keeps its own limit.
 */
class AdvisoryRateLimitTest {
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(HttpSecurityComponentsTest.Properties.class)
            .withPropertyValues("app.security.rate-limit.transfer-per-customer-per-minute=1");

    @Test
    void advisoryUsesItsOwnBucketAndNeverExhaustsTheTransferQuota() throws Exception {
        runner.run(context -> {
            var filter = filter(context.getBean(AppProperties.class));
            var accepted = new AtomicInteger();
            var customer = new SessionAuthenticator.Session("1", "11", Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "a".repeat(64));
            assertThat(send(filter, "/api/v1/transfer-risk-assessment", customer, accepted).getStatus()).isEqualTo(200);
            var limited = send(filter, "/api/v1/transfer-risk-assessment", customer, accepted);
            assertThat(limited.getStatus()).isEqualTo(429);
            assertThat(limited.getContentAsString()).contains("RATE_LIMITED");
            assertThat(send(filter, "/api/v1/transfers", customer, accepted).getStatus()).isEqualTo(200);
            assertThat(accepted.get()).isEqualTo(2);
        });
    }

    @Test
    void advisoryRendersDoNotConsumeTheSharedUserQuota() throws Exception {
        runner.withPropertyValues("app.security.rate-limit.read-per-user-per-minute=1",
                "app.security.rate-limit.transfer-per-customer-per-minute=5").run(context -> {
            var filter = filter(context.getBean(AppProperties.class));
            var accepted = new AtomicInteger();
            var customer = new SessionAuthenticator.Session("1", "11", Set.of("ROLE_CUSTOMER", "TRANSFER_CREATE"), "a".repeat(64));
            assertThat(send(filter, "/api/v1/transfer-risk-assessment", customer, accepted).getStatus()).isEqualTo(200);
            assertThat(send(filter, "/api/v1/transfer-risk-assessment", customer, accepted).getStatus()).isEqualTo(200);
            // The dedicated bucket still has room; a shared read token would have returned 429 here.
            assertThat(send(filter, "/api/v1/transfers", customer, accepted).getStatus()).isEqualTo(200);
        });
    }

    @Test
    void anonymousAdvisoryRequestsStillUseTheSharedIpQuota() throws Exception {
        runner.withPropertyValues("app.security.rate-limit.read-per-user-per-minute=1").run(context -> {
            var filter = filter(context.getBean(AppProperties.class));
            var accepted = new AtomicInteger();
            assertThat(send(filter, "/api/v1/transfer-risk-assessment", null, accepted).getStatus()).isEqualTo(200);
            assertThat(send(filter, "/api/v1/transfer-risk-assessment", null, accepted).getStatus()).isEqualTo(429);
        });
    }

    @Test
    void advisoryWithoutCustomerIdentityIsRejectedBeforeTheOwnerRuns() throws Exception {
        runner.run(context -> {
            var filter = filter(context.getBean(AppProperties.class));
            var accepted = new AtomicInteger();
            var staff = new SessionAuthenticator.Session("4", null, Set.of("TRANSACTION_READ"), "b".repeat(64));
            var denied = send(filter, "/api/v1/transfer-risk-assessment", staff, accepted);
            assertThat(denied.getStatus()).isEqualTo(403);
            assertThat(denied.getContentAsString()).contains("AUTH_FORBIDDEN");
            assertThat(accepted.get()).isZero();
        });
    }

    private RequestRateLimitFilter filter(AppProperties properties) {
        Clock clock = Clock.fixed(Instant.EPOCH, ZoneOffset.UTC);
        return new RequestRateLimitFilter(
                new RequestRateLimiter(clock, properties, new io.micrometer.core.instrument.simple.SimpleMeterRegistry()),
                properties, new ProblemWriter(clock, new ObjectMapper().findAndRegisterModules()));
    }

    private MockHttpServletResponse send(RequestRateLimitFilter filter, String path,
            SessionAuthenticator.Session session, AtomicInteger accepted) throws Exception {
        var request = new MockHttpServletRequest("POST", path);
        request.setRemoteAddr("203.0.113.9");
        request.setAttribute(SessionAuthenticationFilter.SESSION, session);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, (req, res) -> accepted.incrementAndGet());
        return response;
    }
}

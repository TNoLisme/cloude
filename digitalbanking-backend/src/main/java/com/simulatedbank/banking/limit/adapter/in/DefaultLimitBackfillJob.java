package com.simulatedbank.banking.limit.adapter.in;

import com.simulatedbank.banking.limit.application.DefaultLimitBackfill;

import io.micrometer.core.instrument.MeterRegistry;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Explicit opt-in; default bootstrap on creation is synchronous and does not depend on this job.
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(
        name = {"app.limit.enabled", "app.limit.default-backfill.enabled"},
        havingValue = "true")
public class DefaultLimitBackfillJob {
    private final DefaultLimitBackfill service;
    private final MeterRegistry metrics;

    public DefaultLimitBackfillJob(DefaultLimitBackfill service, MeterRegistry metrics) {
        this.service = service;
        this.metrics = metrics;
    }

    @Scheduled(fixedDelayString = "${app.limit.default-backfill.interval-ms:60000}")
    public void run() {
        try {
            var result = service.run(0, 100, false);
            metrics.counter("banking.limit.default.provisioned").increment(result.applied());
        } catch (RuntimeException failure) {
            metrics.counter("banking.limit.default.backfill.failures").increment();
        }
    }
}

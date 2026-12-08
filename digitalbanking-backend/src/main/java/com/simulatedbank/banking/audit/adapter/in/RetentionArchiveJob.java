package com.simulatedbank.banking.audit.adapter.in;

import com.simulatedbank.banking.audit.application.RetentionArchiveService;

import io.micrometer.core.instrument.MeterRegistry;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.*;

@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "app.audit.retention.archive.job-enabled", havingValue = "true")
public class RetentionArchiveJob {
    private final RetentionArchiveService service;
    private final MeterRegistry metrics;

    public RetentionArchiveJob(
            RetentionArchiveService service,
            MeterRegistry metrics,
            org.springframework.beans.factory.ObjectProvider<
                            com.simulatedbank.banking.audit.application.port.ArchiveStorage>
                    storage) {
        if (storage.getIfUnique() == null)
            throw new IllegalArgumentException("Archive job requires configured archive storage");
        this.service = service;
        this.metrics = metrics;
    }

    @Scheduled(fixedDelayString = "${app.audit.retention.archive.interval-ms:86400000}")
    public void run() {
        try {
            var result = service.archive();
            metrics.counter("audit.retention.archive.runs", "outcome", result.status()).increment();
        } catch (com.simulatedbank.banking.common.error.BankingBusinessException failure) {
            metrics.counter(
                            "audit.retention.archive.runs",
                            "outcome",
                            failure.code()
                                            == com.simulatedbank.banking.common.error.ErrorCode
                                                    .LEGAL_HOLD_ACTIVE
                                    ? "HELD"
                                    : "FAILED")
                    .increment();
        } catch (RuntimeException failure) {
            metrics.counter("audit.retention.archive.runs", "outcome", "FAILED").increment();
        }
    }
}

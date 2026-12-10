package com.simulatedbank.banking.limit.adapter.in;

import com.simulatedbank.banking.limit.application.DefaultLimitBackfill;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@ConditionalOnProperty(name = "app.limit.enabled", havingValue = "true", matchIfMissing = true)
@PreAuthorize("hasRole('ADMIN') and hasAuthority('LIMIT_MANAGE')")
public class DefaultLimitController {
    private final DefaultLimitBackfill backfill;
    private final java.time.Clock clock;

    public DefaultLimitController(DefaultLimitBackfill backfill, java.time.Clock clock) {
        this.backfill = backfill;
        this.clock = clock;
    }

    public record Request(
            @jakarta.validation.constraints.NotBlank
                    @jakarta.validation.constraints.Pattern(regexp = "0|[1-9][0-9]{0,18}")
                    String afterCustomerId,
            @Min(1) @Max(100) int maxRows,
            @jakarta.validation.constraints.NotNull Boolean dryRun) {}

    @PostMapping("/api/v1/admin/limits/default-backfill")
    public DefaultLimitBackfill.Result apply(@Valid @RequestBody Request request) {
        com.simulatedbank.banking.common.config.RecentAuthentication.require(clock);
        long after;
        try {
            after = Long.parseLong(request.afterCustomerId());
        } catch (NumberFormatException invalid) {
            throw new com.simulatedbank.banking.common.error.BankingBusinessException(
                    com.simulatedbank.banking.common.error.ErrorCode.VALIDATION_ERROR);
        }
        return backfill.run(after, request.maxRows(), request.dryRun());
    }
}

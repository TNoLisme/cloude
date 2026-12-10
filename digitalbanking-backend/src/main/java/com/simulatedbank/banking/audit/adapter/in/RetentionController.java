package com.simulatedbank.banking.audit.adapter.in;

import com.simulatedbank.banking.audit.application.RetentionArchiveService;
import com.simulatedbank.banking.common.config.RecentAuthentication;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Clock;
import java.util.Map;

@org.springframework.validation.annotation.Validated
@RestController
@RequestMapping("/api/v1/admin/retention")
@PreAuthorize("hasRole('ADMIN') and hasAuthority('RETENTION_MANAGE')")
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = "app.audit.enabled",
        havingValue = "true",
        matchIfMissing = true)
public class RetentionController {
    private final RetentionArchiveService service;
    private final Clock clock;

    public RetentionController(RetentionArchiveService service, Clock clock) {
        this.service = service;
        this.clock = clock;
    }

    @GetMapping("/holds")
    public Object holds() {
        return service.holds();
    }

    @GetMapping("/policy")
    public Object policy() {
        return Map.of(
                "minimumCalendarYears",
                5,
                "archiveAfterCalendarYears",
                4,
                "purgeEnabled",
                false,
                "holdBehavior",
                "BLOCK_ALL_ARCHIVE",
                "archiveDataClass",
                "AUDIT_LOG");
    }

    @PostMapping("/archive")
    public Object archive() {
        RecentAuthentication.require(clock);
        return service.archive();
    }

    @PostMapping("/archives/{id}/verify")
    public ResponseEntity<Void> verify(
            @PathVariable
                    @jakarta.validation.constraints.Pattern(
                            regexp =
                                    "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
                    String id) {
        RecentAuthentication.require(clock);
        service.verify(java.util.UUID.fromString(id).toString());
        return ResponseEntity.noContent().build();
    }
}

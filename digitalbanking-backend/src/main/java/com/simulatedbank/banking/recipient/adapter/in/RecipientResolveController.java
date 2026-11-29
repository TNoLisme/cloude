package com.simulatedbank.banking.recipient.adapter.in;

import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.context.RequestContextHolder;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.recipient.application.RecipientResolveService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = {"app.customer.enabled", "app.account.enabled", "app.recipient.enabled"},
        havingValue = "true", matchIfMissing = true)
@RestController
@RequestMapping("/api/v1/transfer-recipients")
public class RecipientResolveController {
    private final RecipientResolveService service;

    public RecipientResolveController(RecipientResolveService service) { this.service = service; }

    @PostMapping(path = "/resolve", consumes = "application/json")
    public ResponseEntity<RecipientResolveService.Recipient> resolve(
            @Valid @RequestBody ResolveRequest input, HttpServletRequest request) {
        Object snapshot = request.getAttribute(
                "com.simulatedbank.banking.common.config.SessionAuthenticationFilter.session");
        if (!(snapshot instanceof SessionAuthenticator.Session actor)) {
            throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        }
        String correlation = RequestContextHolder.current().orElseThrow().correlationId();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.resolve(actor, input.accountNumber(), request.getRemoteAddr(), correlation));
    }

    public record ResolveRequest(@NotNull @Pattern(regexp = "[0-9]{6,20}") String accountNumber) {
        @Override public String toString() { return "ResolveRequest[redacted]"; }
    }
}

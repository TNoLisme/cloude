package com.simulatedbank.banking.identity.adapter.in;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.context.RequestContext;
import com.simulatedbank.banking.common.context.RequestContextHolder;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.identity.api.TransactionPinPort.TransferBinding;
import com.simulatedbank.banking.identity.application.TransactionPinService;
import java.util.Arrays;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/transaction-pin")
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class TransactionPinController {
    private final TransactionPinService pins;

    public TransactionPinController(TransactionPinService pins) {
        this.pins = pins;
    }

    @GetMapping
    public ResponseEntity<TransactionPinService.Status> status(@AuthenticationPrincipal SessionAuthenticator.Session session) {
        return noStore(pins.getStatus(userId(session)));
    }

    @PostMapping
    public ResponseEntity<TransactionPinService.Status> upsert(@RequestBody Upsert request,
            @AuthenticationPrincipal SessionAuthenticator.Session session) {
        try {
            return noStore(pins.upsertPin(userId(session), request.newPin(), request.currentPin(),
                    request.currentPassword(), correlationId()));
        } finally {
            erase(request.newPin());
            erase(request.currentPin());
            erase(request.currentPassword());
        }
    }

    @PostMapping("/verify")
    public ResponseEntity<TransactionPinService.Verification> verify(@RequestBody Verify request,
            @AuthenticationPrincipal SessionAuthenticator.Session session) {
        try {
            return noStore(pins.verifyForTransfer(userId(session), request.pin(), request.binding(), correlationId()));
        } finally {
            erase(request.pin());
        }
    }

    private static <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }

    private static long userId(SessionAuthenticator.Session session) {
        if (session == null) throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        return Long.parseLong(session.userId());
    }

    private static String correlationId() {
        return RequestContextHolder.current().map(RequestContext::correlationId).orElseThrow();
    }

    private static BankingBusinessException invalid() {
        return new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
    }

    private static void erase(char[] secret) {
        if (secret != null) Arrays.fill(secret, '\0');
    }

    public record Upsert(
            @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
            @JsonDeserialize(using = StepUpVerificationRequest.OtpDeserializer.class) char[] newPin,
            @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
            @JsonDeserialize(using = StepUpVerificationRequest.OtpDeserializer.class) char[] currentPin,
            @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
            @JsonDeserialize(using = StepUpVerificationRequest.OtpDeserializer.class) char[] currentPassword) {
        @Override
        public String toString() {
            return "TransactionPinUpsert[redacted]";
        }
    }

    public record Verify(
            @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
            @JsonDeserialize(using = StepUpVerificationRequest.OtpDeserializer.class) char[] pin,
            @JsonDeserialize(using = StrictStringDeserializer.class) String idempotencyKey,
            @JsonDeserialize(using = StrictStringDeserializer.class) String sourceAccountId,
            Destination destination,
            @JsonDeserialize(using = StrictStringDeserializer.class) String amount,
            @JsonDeserialize(using = StrictStringDeserializer.class) String currency) {
        TransferBinding binding() {
            if (idempotencyKey == null || !idempotencyKey.matches("[A-Za-z0-9._:~-]{1,255}")
                    || amount == null || !amount.matches("(0|[1-9][0-9]{0,16})\\.[0-9]{2}")
                    || !"VND".equals(currency) || destination == null) {
                throw invalid();
            }
            long sourceId = accountId(sourceAccountId);
            if (destination.accountId() != null && destination.accountNumber() == null) {
                if (sourceId == accountId(destination.accountId())) throw invalid();
                return new TransferBinding(idempotencyKey, sourceId, "ACCOUNT_ID", destination.accountId(), amount,
                        currency);
            }
            if (destination.accountId() == null && destination.accountNumber() != null
                    && destination.accountNumber().matches("[0-9]{6,20}")) {
                return new TransferBinding(idempotencyKey, sourceId, "ACCOUNT_NUMBER", destination.accountNumber(),
                        amount, currency);
            }
            throw invalid();
        }

        private static long accountId(String value) {
            if (value == null || !value.matches("[1-9][0-9]{0,18}")) throw invalid();
            try {
                return Long.parseLong(value);
            } catch (NumberFormatException outOfRange) {
                throw invalid();
            }
        }

        @Override
        public String toString() {
            return "TransactionPinVerify[redacted]";
        }
    }

    public record Destination(
            @JsonDeserialize(using = StrictStringDeserializer.class) String accountId,
            @JsonDeserialize(using = StrictStringDeserializer.class) String accountNumber) {
        @Override
        public String toString() {
            return "TransactionPinDestination[redacted]";
        }
    }
}

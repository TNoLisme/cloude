package com.simulatedbank.banking.recipient.application;

import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.customer.api.CustomerQuery;
import com.simulatedbank.banking.customer.api.RecipientNameQuery;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = {"app.customer.enabled", "app.account.enabled", "app.recipient.enabled"},
        havingValue = "true", matchIfMissing = true)
@Service
public class RecipientResolveService {
    private final AccountQuery accounts;
    private final CustomerQuery customers;
    private final RecipientNameQuery names;
    private final RecipientQuota quota;

    public RecipientResolveService(AccountQuery accounts, CustomerQuery customers,
            RecipientNameQuery names, RecipientQuota quota) {
        this.accounts = accounts;
        this.customers = customers;
        this.names = names;
        this.quota = quota;
    }

    @Transactional(readOnly = true)
    public Recipient resolve(SessionAuthenticator.Session actor, String number, String remoteAddress,
            String correlationId) {
        if (actor == null || actor.customerId() == null
                || !actor.authorities().contains("ROLE_CUSTOMER")
                || !actor.authorities().contains("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        if (number == null || !number.matches("[0-9]{6,20}")) {
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        }
        var identity = customers.findByUserId(Long.parseLong(actor.userId()));
        if (identity.isEmpty() || identity.get().status() != CustomerQuery.Status.ACTIVE
                || identity.get().customerId() != Long.parseLong(actor.customerId())) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        long retry = quota.acquire(actor.userId(), remoteAddress);
        if (retry > 0) {
            throw new BankingBusinessException(ErrorCode.RATE_LIMITED, ErrorCode.RATE_LIMITED.detail(),
                    Map.of("retryAfterSeconds", retry));
        }
        var account = accounts.resolveDestination(number)
                .filter(value -> value.status() == AccountQuery.Status.ACTIVE)
                .orElseThrow(RecipientResolveService::unavailable);
        var name = names.findActiveRecipientName(account.customerId())
                .orElseThrow(RecipientResolveService::unavailable);
        return new Recipient(name.value(), account.accountNumberMasked(), account.accountNumberLast4(), correlationId);
    }

    private static BankingBusinessException unavailable() {
        return new BankingBusinessException(ErrorCode.RECIPIENT_UNAVAILABLE);
    }

    public record Recipient(String recipientName, String accountNumberMasked,
            String accountNumberLast4, String correlationId) {
        @Override public String toString() { return "Recipient[redacted]"; }
    }
}

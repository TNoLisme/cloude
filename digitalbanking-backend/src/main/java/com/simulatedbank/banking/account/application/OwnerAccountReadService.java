package com.simulatedbank.banking.account.application;

import com.simulatedbank.banking.account.api.AccountQuery.AccountView;
import com.simulatedbank.banking.account.api.AccountQuery.Status;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** DEC-SELF-FULL-NUMBERS: authorize first; ciphertext and plaintext stay inside Account. */
@Service
@ConditionalOnProperty(name = "app.account.enabled", havingValue = "true", matchIfMissing = true)
@Transactional(readOnly = true)
public class OwnerAccountReadService {
    private final AccountAccessService access;
    private final OwnerAccountNumberPort numbers;
    private final AccountNumberProtection protection;

    public OwnerAccountReadService(AccountAccessService access, OwnerAccountNumberPort numbers,
                                   AccountNumberProtection protection) {
        this.access = access; this.numbers = numbers; this.protection = protection;
    }

    public record OwnerList(AccountAccessService.AccountList masked, Map<Long, String> accountNumbers) {
        public OwnerList { accountNumbers = Map.copyOf(accountNumbers); }
        @Override public String toString() { return "OwnerAccountList[redacted]"; }
    }
    public record OwnerDetail(AccountAccessService.AccountDetail masked, String accountNumber) {
        @Override public String toString() { return "OwnerAccountDetail[redacted]"; }
    }

    public OwnerList list(long userId, Status status, String correlationId) {
        var authorized = access.listOwnAccounts(userId, status, correlationId);
        return new OwnerList(authorized, decryptAuthorized(authorized.items()));
    }

    public OwnerDetail detail(long userId, long accountId, String correlationId) {
        var authorized = access.getOwnAccount(userId, accountId, correlationId);
        return new OwnerDetail(authorized, decryptAuthorized(List.of(authorized.account())).get(accountId));
    }

    private Map<Long, String> decryptAuthorized(List<AccountView> authorized) {
        if (authorized.isEmpty()) return Map.of();
        long owner = authorized.getFirst().customerId();
        if (authorized.stream().anyMatch(a -> a.customerId() != owner)) throw failure();
        var ids = authorized.stream().map(AccountView::accountId).collect(Collectors.toSet());
        var encrypted = numbers.readEncrypted(owner, ids);
        try {
            return authorized.stream().collect(Collectors.toUnmodifiableMap(AccountView::accountId, account -> {
                byte[] ciphertext = encrypted.get(account.accountId());
                if (ciphertext == null) throw failure();
                String full = protection.decrypt(ciphertext);
                if (full == null || !full.matches("^[0-9]{6,20}$") || !full.endsWith(account.accountNumberLast4()))
                    throw failure();
                return full;
            }));
        } catch (RuntimeException unsafeFailure) {
            // Do not attach the crypto exception: its message may contain sensitive input.
            throw failure();
        }
    }

    private static BankingBusinessException failure() {
        return new BankingBusinessException(ErrorCode.INTERNAL_ERROR);
    }
}

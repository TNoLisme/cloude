package com.simulatedbank.banking.account.application;

import com.simulatedbank.banking.account.api.AccountStatusCommand;
import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.error.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.Set;

@Service
@ConditionalOnProperty(name = "app.account.enabled", havingValue = "true", matchIfMissing = true)
@Transactional(propagation = Propagation.MANDATORY)
public class AccountStatusService implements AccountStatusCommand {
    public record Row(
            long accountId, String status, long version, BigDecimal available, BigDecimal ledger) {}

    public interface Store {
        Optional<Row> read(long accountId, boolean lock);

        void validateApproval(Approved command);

        void update(Row previous, String status);
    }

    private final Store store;

    public AccountStatusService(Store store) {
        this.store = store;
    }

    public Snapshot snapshot(long accountId) {
        actor(false);
        if (accountId <= 0) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        var row = row(accountId, false);
        return new Snapshot(row.accountId(), row.status(), row.version());
    }

    public Changed apply(Approved c) {
        var actor = actor(true);
        if (c == null
                || c.approvalId() <= 0
                || c.makerId() <= 0
                || c.checkerId() <= 0
                || c.accountId() <= 0
                || c.makerId() == c.checkerId()
                || !actor.userId().equals(Long.toString(c.checkerId())))
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        if (c.reasonCode() == null
                || !Set.of("SECURITY_REVIEW", "CUSTOMER_REQUEST", "OPERATIONS")
                        .contains(c.reasonCode()))
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        store.validateApproval(c);
        var row = row(c.accountId(), true);
        if (row.version() != c.expectedVersion() || !row.status().equals(c.previousStatus()))
            conflict();
        if (!Set.of("ACTIVE", "LOCKED").contains(row.status())
                || c.status() == null
                || !Set.of("ACTIVE", "LOCKED", "CLOSED").contains(c.status())
                || row.status().equals(c.status())) conflict();
        if (c.status().equals("CLOSED")
                && (row.available().signum() != 0 || row.ledger().signum() != 0)) conflict();
        store.update(row, c.status());
        return new Changed(
                c.accountId(),
                row.status(),
                c.status(),
                Math.addExact(row.version(), 1),
                c.reasonCode());
    }

    private Row row(long id, boolean lock) {
        return store.read(id, lock)
                .orElseThrow(() -> new BankingBusinessException(ErrorCode.ACCOUNT_NOT_FOUND));
    }

    private static void conflict() {
        throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
    }

    private static SessionAuthenticator.Session actor(boolean checker) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null
                || !auth.isAuthenticated()
                || !(auth.getPrincipal() instanceof SessionAuthenticator.Session s))
            throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        if (!s.authorities().contains("ACCOUNT_MANAGE")
                || s.authorities().contains("ROLE_CUSTOMER")
                || !(s.authorities().contains("ROLE_ADMIN")
                        || s.authorities().contains("ROLE_OPERATIONS"))
                || (checker && !s.authorities().contains("CHECKER")))
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        return s;
    }
}

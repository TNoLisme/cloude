package com.simulatedbank.banking.identity.application;

import com.simulatedbank.banking.common.config.SessionAuthenticator;
import com.simulatedbank.banking.common.error.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

/**
 * Minimal server-owned source of eligible staff targets; no PII or authorization from the client.
 */
@Service
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class StaffDirectoryService {
    public record Entry(
            String userId, List<String> roleCodes, List<String> privilegeCodes, long version) {
        public Entry {
            roleCodes = List.copyOf(roleCodes);
            privilegeCodes = List.copyOf(privilegeCodes);
        }
    }

    public record Page(List<Entry> items, boolean hasMore, String nextAfter) {
        public Page {
            items = List.copyOf(items);
        }
    }

    public interface Store {
        List<Entry> find(long actor, long after, int limit);
    }

    private final Store store;

    public StaffDirectoryService(Store store) {
        this.store = store;
    }

    @Transactional(readOnly = true)
    public Page list(long after, int size) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof SessionAuthenticator.Session actor))
            throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        if (!actor.authorities().containsAll(Set.of("ROLE_ADMIN", "ROLE_MANAGE"))
                || actor.authorities().contains("ROLE_CUSTOMER"))
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        if (after < 0 || size < 1 || size > 50)
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        var rows = store.find(Long.parseLong(actor.userId()), after, size + 1);
        boolean more = rows.size() > size;
        var items = rows.subList(0, Math.min(size, rows.size()));
        return new Page(items, more, more ? items.getLast().userId() : null);
    }
}

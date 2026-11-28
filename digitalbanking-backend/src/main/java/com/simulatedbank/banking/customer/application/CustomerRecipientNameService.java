package com.simulatedbank.banking.customer.application;

import com.simulatedbank.banking.customer.api.RecipientNameQuery;
import com.simulatedbank.banking.customer.domain.CustomerStatus;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Decrypt only the full name; contact data must never be decrypted by recipient lookup. */
@Service
@ConditionalOnProperty(name = "app.customer.enabled", havingValue = "true", matchIfMissing = true)
public class CustomerRecipientNameService implements RecipientNameQuery {
    private final CustomerProfileStore store;
    private final CustomerPiiProtection protection;

    public CustomerRecipientNameService(CustomerProfileStore store, CustomerPiiProtection protection) {
        this.store = store;
        this.protection = protection;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<RecipientName> findActiveRecipientName(long customerId) {
        if (customerId <= 0) throw new IllegalArgumentException("Invalid recipient identifier");
        return store.findById(customerId)
                .filter(row -> row.status() == CustomerStatus.ACTIVE)
                .map(row -> new RecipientName(protection.decrypt(row.fullNameEncrypted())));
    }
}

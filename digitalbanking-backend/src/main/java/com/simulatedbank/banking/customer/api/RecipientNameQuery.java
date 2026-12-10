package com.simulatedbank.banking.customer.api;

import java.util.Optional;

/** GAP-02 exception: consumer must first authorize CUSTOMER/TRANSFER_CREATE. Never use for profile reads. */
public interface RecipientNameQuery {
    Optional<RecipientName> findActiveRecipientName(long customerId);

    record RecipientName(String value) {
        public RecipientName {
            if (value == null || value.isBlank() || value.length() > 255) {
                throw new IllegalArgumentException("Invalid recipient name");
            }
        }
        @Override public String toString() { return "RecipientName[redacted]"; }
    }
}

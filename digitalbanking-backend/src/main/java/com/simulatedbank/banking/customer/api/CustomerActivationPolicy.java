package com.simulatedbank.banking.customer.api;

/** Synchronous lifecycle SPI. Limit owns implementation; both calls JOIN Customer's transaction. */
public interface CustomerActivationPolicy {
    /** Acquire the same customer guard used by limit changes and transfers before activation. */
    void lock(long customerId);

    /** Must persist an effective default or prove an effective existing CUSTOMER configuration. */
    void ensureDefaults(long customerId);
}

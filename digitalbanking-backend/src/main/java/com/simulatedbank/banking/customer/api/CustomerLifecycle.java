package com.simulatedbank.banking.customer.api;

/** Authenticated Admin activation; the Customer provider owns the state transition. */
public interface CustomerLifecycle {
    void activate(long customerId);
}

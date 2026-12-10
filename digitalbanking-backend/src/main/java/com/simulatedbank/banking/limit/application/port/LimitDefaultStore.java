package com.simulatedbank.banking.limit.application.port;

import java.time.Instant;
import java.util.List;

public interface LimitDefaultStore {
    void lockCustomer(long customerId);

    boolean activeCustomer(long customerId);

    boolean hasHistory(long customerId);

    boolean hasEffectiveConfiguration(long customerId);

    long insertDefault(long customerId);

    Instant currentTime();

    List<Long> missingCustomers(long afterCustomerId, int size);
}

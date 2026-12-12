package com.simulatedbank.banking.account.application;

import java.util.Map;
import java.util.Set;

/** Internal owner-only read, never added to account.api or shared transfer projections. */
public interface OwnerAccountNumberPort {
    Map<Long, byte[]> readEncrypted(long customerId, Set<Long> accountIds);
}

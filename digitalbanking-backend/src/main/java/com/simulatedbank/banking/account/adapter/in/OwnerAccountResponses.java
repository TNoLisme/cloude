package com.simulatedbank.banking.account.adapter.in;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

/** HTTP self DTOs only. Existing staff/module/receipt DTOs remain masked. */
final class OwnerAccountResponses {
    private OwnerAccountResponses() {}

    record Summary(@JsonUnwrapped AccountSummaryResponse account, String accountNumber) {
        Summary { Objects.requireNonNull(accountNumber); }
        @Override public String toString() { return "OwnerAccountSummary[redacted]"; }
    }
    record Detail(@JsonUnwrapped AccountDetailResponse account, String accountNumber) {
        Detail { Objects.requireNonNull(accountNumber); }
        @Override public String toString() { return "OwnerAccountDetail[redacted]"; }
    }
    record Accounts(List<Summary> items, Instant asOf) {
        Accounts { items = List.copyOf(items); }
        @Override public String toString() { return "OwnerAccountsResponse[redacted]"; }
    }
}

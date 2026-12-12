package com.simulatedbank.banking.customer.adapter.in;

import com.fasterxml.jackson.annotation.JsonUnwrapped;

/** Full phone is exposed exclusively by the authenticated self-profile endpoint. */
record OwnerCustomerProfileResponse(@JsonUnwrapped CustomerProfileResponse profile, String phone) {
    @Override public String toString() { return "OwnerCustomerProfileResponse[redacted]"; }
}

package com.simulatedbank.banking.account.adapter.in;

import static org.assertj.core.api.Assertions.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class OwnerAccountResponseTest {
    @Test void ownerSerializesFlatWhileStaffDtoCannotCarryFullNumber() throws Exception {
        var mapper = new ObjectMapper().findAndRegisterModules();
        var masked = new AccountSummaryResponse("1", "**** **** 3001", "3001", "VND", "ACTIVE", "1.00", "1.00", Instant.EPOCH);
        var owner = new OwnerAccountResponses.Summary(masked, "000000003001");
        var json = mapper.readTree(mapper.writeValueAsString(owner));
        assertThat(json.path("accountNumber").asText()).isEqualTo("000000003001");
        assertThat(json.path("accountNumberMasked").asText()).isEqualTo("**** **** 3001");
        assertThat(json.has("account")).isFalse();
        assertThat(mapper.readTree(mapper.writeValueAsString(masked)).has("accountNumber")).isFalse();
        assertThat(owner.toString()).doesNotContain("000000003001");
    }
}

package com.simulatedbank.banking.fraud.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class SystemOneSyntheticContractTest {
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void requestIncludesOnlyMinimizedTransferFeaturesWithoutIdentifiers() throws Exception {
        var features = new SystemOneSyntheticContract.TransferFeatures(new BigDecimal("100000"), "VND", 22,
                12, new BigDecimal("25000"), true, 0);
        var body = SystemOneSyntheticContract.request(mapper, "model", features);
        var json = mapper.readTree(body);
        var state = mapper.readTree(json.path("state").asText());
        assertThat(state.path("data_origin").asText()).isEqualTo("MINIMIZED_TRANSFER_FEATURES");
        assertThat(state.path("recipient_is_new").asBoolean()).isTrue();
        assertThat(state.has("accountNumber")).isFalse();
        assertThat(json.path("questions").size()).isEqualTo(1);
    }

    @Test
    void validatesTwoSystemOneResponseEnvelopes() throws Exception {
        assertThat(SystemOneSyntheticContract.parse(mapper,
                "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.82}}}"))
                .isEqualTo(0.82);
        assertThat(SystemOneSyntheticContract.parse(mapper,
                "{\"result\":{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":0.25}}}}"))
                .isEqualTo(0.25);
    }

    @Test
    void rejectsInvalidSystemOneResponseScore() {
        assertThatThrownBy(() -> SystemOneSyntheticContract.parse(mapper,
                "{\"answers\":{\"suspicious_transfer\":{\"type\":\"noul\",\"noul\":1.2}}}"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}

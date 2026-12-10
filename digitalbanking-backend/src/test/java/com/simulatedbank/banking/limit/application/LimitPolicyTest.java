package com.simulatedbank.banking.limit.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class LimitPolicyTest {
    @Test
    void acceptsValuesAtOrBelowConfiguredBounds() {
        var policy = new LimitPolicy(new LimitPolicyProperties("50000000.00", "100000000.00"));

        policy.requireWithinPolicy(new BigDecimal("50000000.00"), new BigDecimal("100000000.00"));
        policy.requireWithinPolicy(new BigDecimal("1.00"), new BigDecimal("1.00"));
    }

    @ParameterizedTest
    @CsvSource({"1000.01,5000", "1000,5000.01"})
    void rejectsEitherConfiguredBound(String perTransaction, String daily) {
        var policy = new LimitPolicy(new LimitPolicyProperties("1000", "5000"));

        assertThatThrownBy(() -> policy.requireWithinPolicy(new BigDecimal(perTransaction), new BigDecimal(daily)))
                .isInstanceOfSatisfying(BankingBusinessException.class,
                        failure -> assertThat(failure.code()).isEqualTo(ErrorCode.LIMIT_OUT_OF_POLICY));
    }

    @ParameterizedTest
    @CsvSource(value = {
        "NULL,5000", "1000,NULL", "NULL,NULL", "'',5000", "' ',5000", "0,5000", "-1,5000",
        "1000,0", "1000,999", "abc,5000", "1000,9e3", "1000.001,5000",
        "50000000.01,100000000.00", "50000000.00,100000000.01"
    }, nullValues = "NULL")
    void missingOrInvalidPolicyFailsClosed(String maxPerTransaction, String maxDaily) {
        var policy = new LimitPolicy(new LimitPolicyProperties(maxPerTransaction, maxDaily));

        assertThatThrownBy(() -> policy.requireWithinPolicy(new BigDecimal("1.00"), new BigDecimal("2.00")))
                .isInstanceOfSatisfying(BankingBusinessException.class,
                        failure -> assertThat(failure.code()).isEqualTo(ErrorCode.SERVICE_UNAVAILABLE));
    }
}

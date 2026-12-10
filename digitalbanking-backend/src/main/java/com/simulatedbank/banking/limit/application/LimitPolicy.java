package com.simulatedbank.banking.limit.application;

import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import java.math.BigDecimal;
import java.util.regex.Pattern;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Applies the configured DEC-AUDIT-002 bounds to proposal and approval. */
@Component
@ConditionalOnProperty(name = {"app.limit.enabled"}, havingValue = "true", matchIfMissing = true)
public class LimitPolicy {

    private static final BigDecimal PRODUCT_PER_TRANSACTION = new BigDecimal("50000000.00");
    private static final BigDecimal PRODUCT_DAILY = new BigDecimal("100000000.00");
    private static final Pattern DECIMAL_VND = Pattern.compile("[0-9]+(?:\\.[0-9]{1,2})?");

    private final Bounds bounds;

    public LimitPolicy(LimitPolicyProperties properties) {
        this.bounds = Bounds.from(properties);
    }

    public void requireWithinPolicy(BigDecimal perTransactionLimit, BigDecimal dailyLimit) {
        if (bounds == null) {
            throw new BankingBusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        }
        if (perTransactionLimit.compareTo(bounds.perTransaction()) > 0 || dailyLimit.compareTo(bounds.daily()) > 0) {
            throw new BankingBusinessException(ErrorCode.LIMIT_OUT_OF_POLICY);
        }
    }

    private record Bounds(BigDecimal perTransaction, BigDecimal daily) {
        private static Bounds from(LimitPolicyProperties properties) {
            BigDecimal perTransaction = parse(properties.maxPerTransaction());
            BigDecimal daily = parse(properties.maxDaily());
            if (perTransaction == null || daily == null || perTransaction.signum() <= 0
                    || perTransaction.compareTo(daily) > 0 || perTransaction.compareTo(PRODUCT_PER_TRANSACTION) > 0
                    || daily.compareTo(PRODUCT_DAILY) > 0) {
                return null;
            }
            return new Bounds(perTransaction, daily);
        }

        private static BigDecimal parse(String value) {
            return value != null && DECIMAL_VND.matcher(value).matches() ? new BigDecimal(value) : null;
        }
    }
}

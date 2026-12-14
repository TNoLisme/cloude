package com.simulatedbank.banking.identity.api;

import com.simulatedbank.banking.common.crypto.HmacService;

/** Identity-owned proof check at the HTTP transfer boundary, before T0. */
public interface TransactionPinPort {
    record TransferBinding(String idempotencyKey, long sourceAccountId, String destinationType,
            String destinationValue, String amountPlain, String currency) {
        @Override
        public String toString() {
            return "TransferBinding[redacted]";
        }
    }

    boolean isEnabled();

    void requireValidTransferProof(long actorUserId, TransferBinding binding, String rawProofToken);

    static TransactionPinPort disabled() {
        return new TransactionPinPort() {
            @Override
            public boolean isEnabled() {
                return false;
            }

            @Override
            public void requireValidTransferProof(long actorUserId, TransferBinding binding, String rawProofToken) {
                // Compatibility for a disabled PIN provider.
            }
        };
    }

    static String computeBindingHash(long userId, TransferBinding binding) {
        String value = userId + "|" + binding.idempotencyKey() + "|" + binding.sourceAccountId() + "|"
                + binding.destinationType() + ":" + binding.destinationValue() + "|"
                + binding.amountPlain() + "|" + binding.currency();
        return HmacService.sha256Hex(value);
    }
}

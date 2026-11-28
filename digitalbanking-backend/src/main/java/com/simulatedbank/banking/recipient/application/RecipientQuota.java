package com.simulatedbank.banking.recipient.application;

/** Shared quota. Zero permits; otherwise positive seconds until the next fixed window. */
public interface RecipientQuota {
    long acquire(String userId, String remoteAddress);
}

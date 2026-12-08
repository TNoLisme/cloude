package com.simulatedbank.banking.transfer.domain;

/** Sender-declared context, independently checked ownership determines own-account transfers. */
public enum TransferPurpose {
    FAMILY_SUPPORT, RENT, INVOICE, DEPOSIT, SALARY, GIFT, TRANSFER_OWN, OTHER, UNKNOWN
}

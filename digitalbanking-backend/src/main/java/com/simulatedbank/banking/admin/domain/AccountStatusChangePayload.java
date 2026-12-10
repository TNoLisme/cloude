package com.simulatedbank.banking.admin.domain;

import com.simulatedbank.banking.common.error.*;

import java.util.Set;

public record AccountStatusChangePayload(
        long accountId,
        String previousStatus,
        String status,
        String reasonCode,
        long expectedVersion,
        String reason)
        implements ChangePayload {
    public AccountStatusChangePayload {
        if (accountId <= 0
                || expectedVersion < 0
                || previousStatus == null
                || status == null
                || reasonCode == null
                || !Set.of("ACTIVE", "LOCKED", "CLOSED").contains(previousStatus)
                || !Set.of("ACTIVE", "LOCKED", "CLOSED").contains(status)
                || !Set.of("SECURITY_REVIEW", "CUSTOMER_REQUEST", "OPERATIONS").contains(reasonCode)
                || reason != null) throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
    }

    public ApprovalRequestType requestType() {
        return ApprovalRequestType.ACCOUNT_STATUS_CHANGE;
    }

    public ApprovalTargetType targetType() {
        return ApprovalTargetType.ACCOUNT;
    }

    public String targetId() {
        return Long.toString(accountId);
    }
}

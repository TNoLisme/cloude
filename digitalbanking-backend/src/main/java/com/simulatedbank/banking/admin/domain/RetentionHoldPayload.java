package com.simulatedbank.banking.admin.domain;

import com.simulatedbank.banking.common.error.*;

import java.util.Set;
import java.util.UUID;

public record RetentionHoldPayload(
        String operation,
        String holdId,
        String scopeType,
        String scopeId,
        String reasonCode,
        long expectedVersion,
        String reason)
        implements ChangePayload {
    public RetentionHoldPayload {
        try {
            if (!UUID.fromString(holdId).toString().equals(holdId))
                throw new IllegalArgumentException();
        } catch (RuntimeException e) {
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        }
        if (operation == null || scopeType == null || reasonCode == null)
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        if (!Set.of("PLACE", "RELEASE").contains(operation)
                || !Set.of("CUSTOMER", "ACCOUNT", "TRANSFER", "AUDIT_LOG", "DATA_SCOPE")
                        .contains(scopeType)
                || scopeId == null
                || !scopeId.matches("[A-Za-z0-9._:-]{1,64}")
                || !Set.of("INVESTIGATION", "DISPUTE", "LEGAL_REQUEST").contains(reasonCode)
                || expectedVersion < 0
                || (operation.equals("PLACE") && expectedVersion != 0)
                || (operation.equals("RELEASE") && expectedVersion == 0)
                || (scopeType.equals("DATA_SCOPE") && !scopeId.equals("ALL"))
                || (Set.of("CUSTOMER", "ACCOUNT", "AUDIT_LOG").contains(scopeType)
                        && !scopeId.matches("[1-9][0-9]{0,18}")))
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        reason = AdminText.optional(reason, 500);
    }

    public ApprovalRequestType requestType() {
        return ApprovalRequestType.RETENTION_HOLD;
    }

    public ApprovalTargetType targetType() {
        return ApprovalTargetType.DATA_SCOPE;
    }

    public String targetId() {
        return holdId;
    }
}

package com.simulatedbank.banking.common.config;

/** Safe metadata for an authenticated resource denial published by Common. */
public record ReadAccessDenied(long actorUserId, String actorRoles, String entityType,
        String entityId, String correlationId) {}

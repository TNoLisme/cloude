package com.simulatedbank.banking.limit.application;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Bind raw bounds so malformed values disable proposal/APPROVE through {@link LimitPolicy}
 * while the application still serves REJECT, reads and transfer enforcement.
 */
@ConfigurationProperties(prefix = "app.limit.policy")
public record LimitPolicyProperties(String maxPerTransaction, String maxDaily) {}

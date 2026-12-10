package com.simulatedbank.banking.common.config;

import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;

import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Clock;
import java.time.Duration;

/** Fresh MFA is attested by Identity's DB-backed session snapshot, never by client metadata. */
public final class RecentAuthentication {
    private RecentAuthentication() {}

    public static SessionAuthenticator.Session require(Clock clock) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof SessionAuthenticator.Session actor))
            throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        if (actor.sessionId() == null
                || actor.authenticatedAt() == null
                || actor.authenticatedAt().plus(Duration.ofMinutes(5)).isBefore(clock.instant())
                || actor.authenticatedAt().isAfter(clock.instant().plusSeconds(30)))
            throw new BankingBusinessException(ErrorCode.AUTH_REAUTH_REQUIRED);
        return actor;
    }
}

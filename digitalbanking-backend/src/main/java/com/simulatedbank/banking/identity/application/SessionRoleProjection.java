package com.simulatedbank.banking.identity.application;

import java.util.List;
import java.util.Set;

/** The public RoleCode enum excludes permission codes such as ROLE_MANAGE. */
final class SessionRoleProjection {
    private static final Set<String> ROLE_AUTHORITIES = Set.of(
            "ROLE_CUSTOMER", "ROLE_OPERATIONS", "ROLE_ADMIN", "ROLE_AUDITOR");

    private SessionRoleProjection() {}

    static List<String> publicRoles(Set<String> authorities) {
        return authorities.stream().filter(ROLE_AUTHORITIES::contains)
                .map(authority -> authority.substring("ROLE_".length())).sorted().toList();
    }
}

package com.simulatedbank.banking.identity.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class SessionRoleProjectionTest {
    @Test
    void exposesOnlyDeclaredRoleCodesEvenWhenPermissionsStartWithRolePrefix() {
        assertThat(SessionRoleProjection.publicRoles(Set.of(
                "ROLE_ADMIN", "ROLE_MANAGE", "ACCOUNT_READ", "CHECKER")))
                .isEqualTo(List.of("ADMIN"));
        assertThat(SessionRoleProjection.publicRoles(Set.of(
                "ROLE_OPERATIONS", "ROLE_AUDITOR", "FRAUD_REVIEW")))
                .isEqualTo(List.of("AUDITOR", "OPERATIONS"));
    }
}

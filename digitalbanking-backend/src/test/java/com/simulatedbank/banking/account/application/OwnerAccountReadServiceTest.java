package com.simulatedbank.banking.account.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.simulatedbank.banking.account.api.AccountQuery;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.customer.api.CustomerQuery;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;

class OwnerAccountReadServiceTest {
    private final AccountAccessService access = mock(AccountAccessService.class);
    private final OwnerAccountNumberPort numbers = mock(OwnerAccountNumberPort.class);
    private final AccountNumberProtection crypto = mock(AccountNumberProtection.class);
    private final OwnerAccountReadService service = new OwnerAccountReadService(access, numbers, crypto);
    private final Instant now = Instant.parse("2026-12-12T00:00:00Z");
    private AccountQuery.AccountView view() {
        return new AccountQuery.AccountView(1, 2, AccountQuery.Status.ACTIVE, "VND", BigDecimal.ONE,
                BigDecimal.ONE, "**** **** 3001", "3001", now, now, now);
    }
    @Test void ownerListPreservesZeroesAndKeepsMaskedProjectionAndRedactedToString() {
        when(access.listOwnAccounts(10, null, "test")).thenReturn(new AccountAccessService.AccountList(List.of(view()), now));
        byte[] encrypted = {1,2,3};
        when(numbers.readEncrypted(2, Set.of(1L))).thenReturn(Map.of(1L, encrypted));
        when(crypto.decrypt(encrypted)).thenReturn("000000003001");
        var result = service.list(10, null, "test");
        assertThat(result.accountNumbers().get(1L)).isEqualTo("000000003001");
        assertThat(result.masked().items().getFirst().accountNumberMasked()).isEqualTo("**** **** 3001");
        assertThat(result.toString()).doesNotContain("000000003001");
        var order = inOrder(access, numbers, crypto);
        order.verify(access).listOwnAccounts(10, null, "test");
        order.verify(numbers).readEncrypted(2, Set.of(1L));
        order.verify(crypto).decrypt(encrypted);
    }
    @Test void foreignAccountIsDeniedBeforeCiphertextLookupOrDecrypt() {
        when(access.getOwnAccount(10, 1, "test")).thenThrow(new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN));
        assertThatThrownBy(() -> service.detail(10, 1, "test")).isInstanceOf(BankingBusinessException.class);
        verifyNoInteractions(numbers, crypto);
    }
    @Test void missingOwnerRowFailsClosedWithoutDecryptingAnything() {
        when(access.getOwnAccount(10, 1, "test")).thenReturn(new AccountAccessService.AccountDetail(view(), CustomerQuery.Status.ACTIVE));
        when(numbers.readEncrypted(2, Set.of(1L))).thenReturn(Map.of());
        assertThatThrownBy(() -> service.detail(10, 1, "test"))
                .isInstanceOfSatisfying(BankingBusinessException.class, e -> assertThat(e.code()).isEqualTo(ErrorCode.INTERNAL_ERROR));
        verifyNoInteractions(crypto);
    }
    @Test void cryptoFailureHasNoSensitiveMessageOrCause() {
        when(access.getOwnAccount(10, 1, "test")).thenReturn(new AccountAccessService.AccountDetail(view(), CustomerQuery.Status.ACTIVE));
        byte[] encrypted = {1};
        when(numbers.readEncrypted(2, Set.of(1L))).thenReturn(Map.of(1L, encrypted));
        when(crypto.decrypt(encrypted)).thenThrow(new IllegalStateException("000000003001 private fixture"));
        assertThatThrownBy(() -> service.detail(10, 1, "test"))
                .isInstanceOf(BankingBusinessException.class).hasNoCause().hasMessageNotContaining("000000003001");
    }
    @Test void emptyListDoesNotReadOrDecryptNumbers() {
        when(access.listOwnAccounts(10, null, "test")).thenReturn(new AccountAccessService.AccountList(List.of(), now));
        assertThat(service.list(10, null, "test").accountNumbers()).isEmpty();
        verifyNoInteractions(numbers, crypto);
    }
    @Test void decryptedNumberMustMatchTheAuthorizedMaskedAccount() {
        when(access.getOwnAccount(10, 1, "test")).thenReturn(new AccountAccessService.AccountDetail(view(), CustomerQuery.Status.ACTIVE));
        byte[] encrypted = {1};
        when(numbers.readEncrypted(2, Set.of(1L))).thenReturn(Map.of(1L, encrypted));
        when(crypto.decrypt(encrypted)).thenReturn("000000009999");
        assertThatThrownBy(() -> service.detail(10, 1, "test"))
                .isInstanceOfSatisfying(BankingBusinessException.class, e -> assertThat(e.code()).isEqualTo(ErrorCode.INTERNAL_ERROR))
                .hasMessageNotContaining("000000009999");
    }
}

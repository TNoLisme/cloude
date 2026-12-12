package com.simulatedbank.banking.customer.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.simulatedbank.banking.customer.domain.CustomerStatus;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class OwnerPhoneDisclosureTest {
    private final CustomerProfileStore store = mock(CustomerProfileStore.class);
    private final CustomerPiiProtection crypto = mock(CustomerPiiProtection.class);
    private final CustomerPiiService service = new CustomerPiiService(store, crypto, null);
    private final byte[] name = {1}, phone = {2};
    private void seed(byte[] number) {
        var now = Instant.parse("2026-12-12T00:00:00Z");
        when(store.findById(2)).thenReturn(Optional.of(new CustomerProfileStore.StoredCustomer(
                2, 10, name, number, null, CustomerStatus.ACTIVE, now, now)));
        when(crypto.decrypt(name)).thenReturn("Synthetic Owner");
        when(crypto.decrypt(phone)).thenReturn("0901234123");
        when(crypto.maskPhone("0901234123")).thenReturn("********123");
        when(crypto.maskFullName("Synthetic Owner")).thenReturn("S***");
    }
    @Test void selfGetsFullPhoneAndStaffRemainsMasked() {
        seed(phone);
        var self = service.getForOwnerWithPhone(2, 10);
        assertThat(self.phone()).isEqualTo("0901234123");
        assertThat(self.profile().getPhoneMasked()).isEqualTo("********123");
        assertThat(self.toString()).doesNotContain("0901234123");
        assertThat(service.getForStaff(2).getPhoneMasked()).isEqualTo("********123");
    }
    @Test void noPhoneIsNullAndIsNotInventedFromMask() {
        seed(null);
        assertThat(service.getForOwnerWithPhone(2, 10).phone()).isNull();
    }
    @Test void foreignOwnerCannotTriggerDecryption() {
        seed(phone); clearInvocations(crypto);
        assertThatThrownBy(() -> service.getForOwnerWithPhone(2, 99)).isInstanceOf(BankingBusinessException.class);
        verifyNoInteractions(crypto);
    }
}

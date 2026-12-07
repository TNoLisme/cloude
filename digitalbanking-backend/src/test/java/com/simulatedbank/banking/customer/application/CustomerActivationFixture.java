package com.simulatedbank.banking.customer.application;

import static org.mockito.Mockito.mock;

import com.simulatedbank.banking.customer.api.CustomerActivationPolicy;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.support.StaticListableBeanFactory;

import java.util.Map;

/**
 * Test-only provider double for isolated PII/read tests, not evidence of default-limit
 * provisioning.
 */
final class CustomerActivationFixture {
    private CustomerActivationFixture() {}

    static ObjectProvider<CustomerActivationPolicy> provider() {
        return new StaticListableBeanFactory(
                        Map.of("activation", mock(CustomerActivationPolicy.class)))
                .getBeanProvider(CustomerActivationPolicy.class);
    }
}

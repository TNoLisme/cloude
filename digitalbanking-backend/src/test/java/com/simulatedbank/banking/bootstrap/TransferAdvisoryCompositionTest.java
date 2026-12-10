package com.simulatedbank.banking.bootstrap;

import static org.assertj.core.api.Assertions.assertThat;

import com.simulatedbank.transfercandidate.web.TransferAdvisoryConfiguration;
import com.simulatedbank.transfercandidate.web.TransferRuntimeConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;

class TransferAdvisoryCompositionTest {
    @Test
    void transferCompositionImportsTheOptionalAdvisoryConfiguration() {
        assertThat(TransferRuntimeConfiguration.class.getAnnotation(Import.class).value())
                .contains(TransferAdvisoryConfiguration.class);
    }
}

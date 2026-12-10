package com.simulatedbank.banking.bootstrap;

import com.simulatedbank.banking.fraud.config.FraudAdvisoryConfiguration;
import com.simulatedbank.banking.ledger.config.LedgerPostingConfiguration;
import com.simulatedbank.transfercandidate.web.TransferRuntimeConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

/** Application-owned composition; business modules depend only on LedgerPosting's public API. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.transfer.enabled", havingValue = "true", matchIfMissing = true)
@Import({TransferRuntimeConfiguration.class, LedgerPostingConfiguration.class, FraudAdvisoryConfiguration.class})
public class TransferCompositionConfiguration {
}

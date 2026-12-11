package com.simulatedbank.banking.fraud.adapter.out;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.simulatedbank.banking.fraud.adapter.out.persistence.AdvisoryConfigEntity;
import com.simulatedbank.banking.fraud.adapter.out.persistence.AdvisoryConfigJpaRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class JdbcAdvisoryThresholdQueryTest {
    @Test
    void overlappingActiveClassifierConfigurationsDisableScoringInsteadOfChoosingAVersion() {
        var store = mock(AdvisoryConfigJpaRepository.class);
        var now = Instant.parse("2026-12-07T07:00:00Z");
        when(store.findActive("SYSTEM_ONE_NOUL", now)).thenReturn(
                List.of(mock(AdvisoryConfigEntity.class), mock(AdvisoryConfigEntity.class)));
        var query = new JdbcAdvisoryThresholdQuery(store, Clock.systemUTC(), mock(JdbcTemplate.class));
        assertThat(query.activeClassifierConfig("SYSTEM_ONE_NOUL", now)).isEmpty();
        assertThat(query.activeThreshold("SYSTEM_ONE_NOUL", now)).isEmpty();
    }
}

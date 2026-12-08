package com.simulatedbank.banking.transfer.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.JdbcOperations;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

class JdbcTransactionHistoryAdvisoryTest {
    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void advisoryQueryBoundsTheRecentSampleBeforeAggregation() {
        var jdbc = mock(NamedParameterJdbcTemplate.class);
        when(jdbc.getJdbcOperations()).thenReturn(mock(JdbcOperations.class));
        var history = new JdbcTransactionHistory(jdbc);
        history.advisory(2, 10, 20, Instant.parse("2026-01-01T00:00:00Z"),
                Instant.parse("2026-04-01T00:00:00Z"), Duration.ofMillis(500));
        var sql = ArgumentCaptor.forClass(String.class);
        var parameters = ArgumentCaptor.forClass(SqlParameterSource.class);
        verify(jdbc).queryForObject(sql.capture(), parameters.capture(), any(RowMapper.class));
        assertThat(sql.getValue()).contains("LIMIT :limit", "ORDER BY completed_at DESC, transfer_id DESC",
                "customer_id = :customer", "source_account_id = :source", "status = 'COMPLETED'",
                "completed_at >= :from", "completed_at < :to", "destination_account_id = :destination");
        assertThat(parameters.getValue().getValue("limit")).isEqualTo(500);
    }
}

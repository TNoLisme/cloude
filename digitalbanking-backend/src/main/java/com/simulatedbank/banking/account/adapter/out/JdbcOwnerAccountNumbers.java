package com.simulatedbank.banking.account.adapter.out;

import com.simulatedbank.banking.account.application.OwnerAccountNumberPort;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "app.account.enabled", havingValue = "true", matchIfMissing = true)
public class JdbcOwnerAccountNumbers implements OwnerAccountNumberPort {
    private final NamedParameterJdbcTemplate jdbc;

    public JdbcOwnerAccountNumbers(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    public Map<Long, byte[]> readEncrypted(long customerId, Set<Long> accountIds) {
        if (accountIds.isEmpty()) return Map.of();
        Map<Long, byte[]> result = new HashMap<>();
        jdbc.query("""
                SELECT account_id, account_no_enc FROM banking.account
                WHERE customer_id = :owner AND account_id IN (:ids)
                """, Map.of("owner", customerId, "ids", accountIds), (org.springframework.jdbc.core.RowCallbackHandler) row ->
                result.put(row.getLong("account_id"), row.getBytes("account_no_enc")));
        return result;
    }
}

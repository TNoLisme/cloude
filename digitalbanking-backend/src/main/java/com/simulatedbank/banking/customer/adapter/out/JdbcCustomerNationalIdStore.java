package com.simulatedbank.banking.customer.adapter.out;

import com.simulatedbank.banking.customer.application.CustomerNationalIdService;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
@ConditionalOnProperty(
        name = {"app.customer.enabled", "app.audit.enabled"},
        havingValue = "true",
        matchIfMissing = true)
public class JdbcCustomerNationalIdStore implements CustomerNationalIdService.Store {
    private final JdbcTemplate jdbc;

    public JdbcCustomerNationalIdStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<CustomerNationalIdService.Row> findByUser(long userId, boolean lock) {
        var rows =
                jdbc.query(
                        "SELECT customer_id,national_id_enc FROM banking.customer WHERE user_id=?"
                                + (lock ? " FOR UPDATE" : ""),
                        (rs, n) ->
                                new CustomerNationalIdService.Row(
                                        rs.getLong("customer_id"), rs.getBytes("national_id_enc")),
                        userId);
        return rows.stream().findFirst();
    }

    public void replace(long customerId, byte[] ciphertext) {
        if (jdbc.update(
                        "UPDATE banking.customer SET national_id_enc=?,updated_at=clock_timestamp()"
                            + " WHERE customer_id=?",
                        ciphertext,
                        customerId)
                != 1)
            throw new IllegalStateException("Owned customer update did not affect one row");
    }
}

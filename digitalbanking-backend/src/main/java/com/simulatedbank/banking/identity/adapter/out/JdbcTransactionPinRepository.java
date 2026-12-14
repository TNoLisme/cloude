package com.simulatedbank.banking.identity.adapter.out;

import com.simulatedbank.banking.identity.application.TransactionPinRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class JdbcTransactionPinRepository implements TransactionPinRepository {
    private static final String FIND_PIN = """
            SELECT pin_hash, failed_attempt_count, locked_until FROM banking.user_transaction_pin WHERE user_id = ?
            """;

    private final JdbcTemplate jdbc;

    public JdbcTransactionPinRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<Pin> findPin(long userId) {
        return readPin(FIND_PIN, userId);
    }

    @Override
    public Optional<Pin> lockPin(long userId) {
        return readPin(FIND_PIN + " FOR UPDATE", userId);
    }

    private Optional<Pin> readPin(String sql, long userId) {
        return jdbc.query(sql, (row, index) -> {
            var lockedUntil = row.getTimestamp("locked_until");
            return new Pin(row.getString("pin_hash"), row.getInt("failed_attempt_count"),
                    lockedUntil == null ? null : lockedUntil.toInstant());
        }, userId).stream().findFirst();
    }

    @Override
    public boolean insertPin(long userId, String hash) {
        return jdbc.update("""
                INSERT INTO banking.user_transaction_pin (user_id, pin_hash) VALUES (?, ?)
                ON CONFLICT (user_id) DO NOTHING
                """, userId, hash) == 1;
    }

    @Override
    public void replacePin(long userId, String hash) {
        jdbc.update("""
                UPDATE banking.user_transaction_pin SET pin_hash = ?, failed_attempt_count = 0,
                    locked_until = NULL, updated_at = clock_timestamp()
                WHERE user_id = ?
                """, hash, userId);
    }

    @Override
    public void updateAttempts(long userId, int attempts, Instant lockedUntil) {
        jdbc.update("""
                UPDATE banking.user_transaction_pin SET failed_attempt_count = ?,
                    locked_until = ?, updated_at = clock_timestamp() WHERE user_id = ?
                """, attempts, lockedUntil == null ? null : Timestamp.from(lockedUntil), userId);
    }

    @Override
    public void insertProof(String tokenHash, long userId, String bindingHash, Instant createdAt, Instant expiresAt) {
        jdbc.update("""
                INSERT INTO banking.transaction_pin_proof
                    (proof_token_hash, user_id, transfer_binding_hash, created_at, expires_at)
                VALUES (?, ?, ?, ?, ?)
                """, tokenHash, userId, bindingHash, Timestamp.from(createdAt), Timestamp.from(expiresAt));
    }

    @Override
    public Optional<Proof> findProof(String tokenHash) {
        return jdbc.query("""
                SELECT user_id, transfer_binding_hash, expires_at FROM banking.transaction_pin_proof
                WHERE proof_token_hash = ?
                """, (row, index) -> new Proof(row.getLong("user_id"), row.getString("transfer_binding_hash"),
                row.getTimestamp("expires_at").toInstant()), tokenHash).stream().findFirst();
    }

    @Override
    public void deleteProofs(long userId) {
        jdbc.update("DELETE FROM banking.transaction_pin_proof WHERE user_id = ?", userId);
    }
}

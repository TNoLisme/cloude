package com.simulatedbank.banking.identity.adapter.out;

import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.identity.application.port.TrustedDeviceStore;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
@Transactional(propagation = Propagation.MANDATORY)
public class JdbcTrustedDeviceStore implements TrustedDeviceStore {
    private final JdbcTemplate jdbc;

    public JdbcTrustedDeviceStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public String lockOwner(long userId, long sessionId) {
        var handles =
                jdbc.query(
                        "SELECT webauthn_user_handle FROM banking.app_user WHERE user_id=? AND"
                                + " status='ACTIVE' FOR UPDATE",
                        (rs, n) -> rs.getString(1),
                        userId);
        if (handles.isEmpty()) throw new BankingBusinessException(ErrorCode.AUTH_SESSION_EXPIRED);
        // Recheck DB freshness and ownership after locking, never trust a caller-supplied session
        // ID.
        if (jdbc.queryForList(
                        "SELECT session_id FROM banking.session WHERE session_id=? AND user_id=?"
                                + " AND status='ACTIVE' AND idle_expires_at>clock_timestamp() AND"
                                + " absolute_expires_at>clock_timestamp() AND"
                                + " created_at>=clock_timestamp()-INTERVAL '5 minutes' FOR UPDATE",
                        Long.class,
                        sessionId,
                        userId)
                .isEmpty()) throw new BankingBusinessException(ErrorCode.AUTH_REAUTH_REQUIRED);
        String handle = handles.getFirst();
        if (handle == null) {
            byte[] bytes = new byte[32];
            new SecureRandom().nextBytes(bytes);
            handle = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            jdbc.update(
                    "UPDATE banking.app_user SET webauthn_user_handle=? WHERE user_id=?",
                    handle,
                    userId);
        }
        return handle;
    }

    @Override
    public List<String> credentialIds(long userId) {
        return jdbc.queryForList(
                "SELECT fido_credential_id FROM banking.device WHERE user_id=? AND"
                        + " fido_credential_id IS NOT NULL AND status='ACTIVE' AND trusted AND"
                        + " trusted_until>clock_timestamp() ORDER BY device_id LIMIT 8",
                String.class,
                userId);
    }

    @Override
    public boolean hasCapacity(long userId) {
        return jdbc.queryForObject(
                "SELECT count(*)<8 FROM banking.device WHERE user_id=? AND status='ACTIVE' AND"
                        + " trusted AND trusted_until>clock_timestamp()",
                Boolean.class,
                userId);
    }

    @Override
    public boolean mayEnroll(long userId) {
        return hasCapacity(userId)
                && jdbc.queryForObject(
                        "SELECT count(*)<4 FROM banking.device_registration WHERE user_id=? AND"
                                + " consumed_at IS NULL AND expires_at>clock_timestamp()",
                        Boolean.class,
                        userId);
    }

    @Override
    public Registration begin(long userId, long sessionId, String name, String options) {
        // Bound storage even when an owner repeatedly abandons ceremonies. No foreign-owner
        // deletion.
        jdbc.update(
                "DELETE FROM banking.device_registration WHERE user_id=? AND"
                        + " expires_at<clock_timestamp()-INTERVAL '24 hours'",
                userId);
        String id = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO"
                    + " banking.device_registration(registration_id,user_id,session_id,device_name,options_json)"
                    + " VALUES (?::uuid,?,?,?,?)",
                id,
                userId,
                sessionId,
                name,
                options);
        return new Registration(id, options, name);
    }

    @Override
    public Optional<Registration> lockRegistration(long userId, long sessionId, String id) {
        return jdbc
                .query(
                        "SELECT registration_id,options_json,device_name FROM"
                                + " banking.device_registration WHERE registration_id=?::uuid AND"
                                + " user_id=? AND session_id=? AND consumed_at IS NULL AND"
                                + " expires_at>clock_timestamp() FOR UPDATE",
                        (rs, n) ->
                                new Registration(rs.getString(1), rs.getString(2), rs.getString(3)),
                        id,
                        userId,
                        sessionId)
                .stream()
                .findFirst();
    }

    @Override
    public String complete(
            long userId,
            String id,
            String name,
            String credentialId,
            String key,
            String handle,
            long counter) {
        if (jdbc.update(
                        "UPDATE banking.device_registration SET consumed_at=clock_timestamp() WHERE"
                                + " registration_id=?::uuid AND consumed_at IS NULL AND"
                                + " expires_at>clock_timestamp()",
                        id)
                != 1) throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        String ref = UUID.randomUUID().toString();
        // Hash of a random ceremony reference is metadata only, never a device-possession proof.
        String fingerprint = com.simulatedbank.banking.common.crypto.HmacService.sha256Hex(id);
        int inserted =
                jdbc.update(
                        "INSERT INTO"
                            + " banking.device(device_ref,user_id,device_name,device_fingerprint_hash,fido_credential_id,fido_public_key_cose,fido_user_handle,fido_sign_count,trusted,trusted_at,trusted_until)"
                            + " VALUES"
                            + " (?::uuid,?,?,?,?,?,?,?,true,clock_timestamp(),clock_timestamp()+INTERVAL"
                            + " '30 days') ON CONFLICT (fido_credential_id) DO NOTHING",
                        ref,
                        userId,
                        name,
                        fingerprint,
                        credentialId,
                        key,
                        handle,
                        counter);
        if (inserted != 1) throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        return ref;
    }

    @Override
    public List<Device> list(long userId) {
        return jdbc.query(
                "SELECT device_ref,device_name,status,(trusted AND"
                    + " trusted_until>clock_timestamp()),trusted_until FROM banking.device WHERE"
                    + " user_id=? ORDER BY (status='ACTIVE' AND trusted AND"
                    + " trusted_until>clock_timestamp()) DESC,created_at DESC LIMIT 100",
                (rs, n) ->
                        new Device(
                                rs.getString(1),
                                rs.getString(2),
                                rs.getString(3),
                                rs.getBoolean(4),
                                rs.getTimestamp(5) == null ? null : rs.getTimestamp(5).toInstant()),
                userId);
    }

    @Override
    public Optional<String> revoke(long userId, String ref) {
        var ids =
                jdbc.queryForList(
                        "SELECT device_id FROM banking.device WHERE device_ref=?::uuid AND"
                                + " user_id=? FOR UPDATE",
                        Long.class,
                        ref,
                        userId);
        if (ids.isEmpty()) throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        long id = ids.getFirst();
        if (jdbc.update(
                        "UPDATE banking.device SET"
                            + " status='REVOKED',trusted=false,updated_at=clock_timestamp() WHERE"
                            + " device_id=? AND status='ACTIVE'",
                        id)
                == 0) return Optional.empty();
        jdbc.update(
                "UPDATE banking.session SET status='LOGGED_OUT',logged_out_at=clock_timestamp()"
                        + " WHERE device_id=? AND user_id=? AND status='ACTIVE'",
                id,
                userId);
        return Optional.of(Long.toString(id));
    }
}

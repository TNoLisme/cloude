CREATE TABLE banking.user_transaction_pin (
    user_id BIGINT PRIMARY KEY REFERENCES banking.app_user(user_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    pin_hash VARCHAR(255) NOT NULL,
    failed_attempt_count SMALLINT NOT NULL DEFAULT 0 CHECK (failed_attempt_count >= 0),
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE banking.transaction_pin_proof (
    proof_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    proof_token_hash CHAR(64) NOT NULL UNIQUE,
    user_id BIGINT NOT NULL REFERENCES banking.app_user(user_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    transfer_binding_hash CHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CHECK (expires_at > created_at)
);

CREATE INDEX transaction_pin_proof_user_expiry_idx ON banking.transaction_pin_proof (user_id, expires_at);

-- Default demonstration PIN authorized in DEC-TX-PIN-20261214.
INSERT INTO banking.user_transaction_pin (user_id, pin_hash)
SELECT user_id, '$argon2id$v=19$m=65536,t=3,p=4$/jFHHAPtTu2xU+UgIdhHSA$zp3IXJkaG70DNOV2b2BfRYKuZ01opBWAy6YlI7TCQZM' FROM banking.app_user WHERE user_type = 'CUSTOMER'
ON CONFLICT (user_id) DO NOTHING;

REVOKE ALL ON banking.user_transaction_pin, banking.transaction_pin_proof FROM PUBLIC;

DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'banking_app') THEN
        GRANT SELECT, INSERT, UPDATE ON banking.user_transaction_pin TO banking_app;
        GRANT SELECT, INSERT, DELETE ON banking.transaction_pin_proof TO banking_app;
        GRANT USAGE, SELECT ON SEQUENCE banking.transaction_pin_proof_proof_id_seq TO banking_app;
    END IF;
END
$$;

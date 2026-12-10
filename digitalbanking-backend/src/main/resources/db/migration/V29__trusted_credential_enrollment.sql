-- Identity-owned ceremony and opaque stable WebAuthn subject; no private key or application PIN.
ALTER TABLE banking.app_user ADD COLUMN webauthn_user_handle VARCHAR(86) UNIQUE;
ALTER TABLE banking.device ADD COLUMN trusted_until TIMESTAMPTZ DEFAULT (clock_timestamp() + INTERVAL '30 days');
UPDATE banking.device SET trusted_until = COALESCE(trusted_at,created_at) + INTERVAL '30 days';
ALTER TABLE banking.device ADD CONSTRAINT ck_device_trust_expiry CHECK (NOT trusted OR trusted_until IS NOT NULL);
CREATE TABLE banking.device_registration (
 registration_id UUID PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES banking.app_user(user_id),
 session_id BIGINT NOT NULL REFERENCES banking.session(session_id),
 options_json TEXT NOT NULL CHECK (octet_length(options_json) <= 32768),
 device_name VARCHAR(100) NOT NULL CHECK (length(btrim(device_name)) BETWEEN 1 AND 100),
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 expires_at TIMESTAMPTZ NOT NULL DEFAULT (clock_timestamp() + INTERVAL '2 minutes'),
 consumed_at TIMESTAMPTZ
);
CREATE INDEX ix_registration_owner ON banking.device_registration(user_id,expires_at);
DO $$ BEGIN IF EXISTS (SELECT FROM pg_roles WHERE rolname='banking_app') THEN
 GRANT SELECT,INSERT,UPDATE,DELETE ON banking.device_registration TO banking_app;
 GRANT UPDATE(webauthn_user_handle) ON banking.app_user TO banking_app;
 GRANT UPDATE(trusted_until) ON banking.device TO banking_app;
END IF; END $$;

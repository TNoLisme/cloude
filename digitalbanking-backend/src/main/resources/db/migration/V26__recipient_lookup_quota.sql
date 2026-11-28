-- DEC-INT-022: shared recipient-resolve quota; no PII or financial state.
CREATE TABLE banking.recipient_lookup_quota (
    subject_hash char(64) PRIMARY KEY,
    window_start timestamptz NOT NULL,
    used integer NOT NULL CHECK (used > 0)
);
CREATE INDEX ix_recipient_quota_expiry ON banking.recipient_lookup_quota(window_start);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'banking_app') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON banking.recipient_lookup_quota TO banking_app;
    END IF;
END
$$;

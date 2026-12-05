-- DEC-FINAL-003: immutable bootstrap policy; discretionary changes still require real maker/checker.
-- Customer-owned read projection used only for lifecycle eligibility/backfill discovery (no PII).
CREATE VIEW banking.customer_activation_scope AS SELECT customer_id, status FROM banking.customer;
CREATE TABLE banking.limit_default_policy (
    policy_version INT PRIMARY KEY CHECK (policy_version > 0),
    per_transaction_limit NUMERIC(19,2) NOT NULL CHECK (per_transaction_limit = 5000000.00),
    daily_limit NUMERIC(19,2) NOT NULL CHECK (daily_limit = 20000000.00),
    currency CHAR(3) NOT NULL CHECK (currency = 'VND'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO banking.limit_default_policy VALUES (1, 5000000.00, 20000000.00, 'VND', clock_timestamp());
CREATE TRIGGER trg_limit_default_policy_immutable BEFORE UPDATE OR DELETE ON banking.limit_default_policy
    FOR EACH ROW EXECUTE FUNCTION banking.reject_audit_log_mutation();

CREATE TRIGGER trg_limit_default_policy_no_truncate BEFORE TRUNCATE ON banking.limit_default_policy
    FOR EACH STATEMENT EXECUTE FUNCTION banking.reject_audit_log_mutation();

ALTER TABLE banking.limit_config ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE banking.limit_config ADD COLUMN default_policy_version INT NULL
    REFERENCES banking.limit_default_policy(policy_version) ON DELETE RESTRICT;
ALTER TABLE banking.limit_config DROP CONSTRAINT ck_limit_decided_fields;
ALTER TABLE banking.limit_config ADD CONSTRAINT ck_limit_provenance CHECK (
    (default_policy_version IS NULL AND created_by IS NOT NULL
        AND (status NOT IN ('ACTIVE','SUPERSEDED') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)))
    OR (default_policy_version = 1 AND account_id IS NULL AND version = 1
        AND created_by IS NULL AND approved_by IS NULL AND approved_at IS NULL AND approval_id IS NULL
        AND status IN ('ACTIVE','SUPERSEDED') AND per_transaction_limit = 5000000.00
        AND daily_limit = 20000000.00 AND currency = 'VND')
);
CREATE UNIQUE INDEX uq_limit_default_customer ON banking.limit_config(customer_id)
    WHERE default_policy_version IS NOT NULL;
INSERT INTO banking.permission(permission_code) VALUES ('CUSTOMER_MANAGE') ON CONFLICT DO NOTHING;
INSERT INTO banking.role_permission(role_id, permission_id)
    SELECT r.role_id,p.permission_id FROM banking.role r CROSS JOIN banking.permission p
    WHERE r.role_code='ADMIN' AND p.permission_code='CUSTOMER_MANAGE' ON CONFLICT DO NOTHING;
DO $$ BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'banking_app') THEN
        GRANT SELECT ON banking.limit_default_policy TO banking_app;
        GRANT SELECT ON banking.customer_activation_scope TO banking_app;
    END IF;
END $$;

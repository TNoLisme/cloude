-- Persist advisory correlation in the existing T1 INSERT. It never authorizes or delays settlement.
ALTER TABLE banking.transfer ADD COLUMN advisory_draft_id VARCHAR(64)
    CONSTRAINT ck_transfer_advisory_draft_id CHECK (advisory_draft_id ~ '^[A-Za-z0-9._:-]{1,64}$');

CREATE INDEX ix_transfer_advisory_draft
    ON banking.transfer (customer_id, advisory_draft_id)
    WHERE advisory_draft_id IS NOT NULL;

CREATE VIEW banking.transfer_advisory_reference AS
    SELECT reference_no, customer_id, advisory_draft_id AS draft_id,
           source_account_id, destination_account_id, amount, currency, purpose_category
      FROM banking.transfer
     WHERE advisory_draft_id IS NOT NULL AND status IN ('COMPLETED', 'FAILED');

DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'banking_app') THEN
        -- Compose's default table grants also apply to views.
        REVOKE INSERT, UPDATE, DELETE ON banking.transfer_advisory_reference FROM banking_app;
        GRANT SELECT ON banking.transfer_advisory_reference TO banking_app;
    END IF;
END;
$$;

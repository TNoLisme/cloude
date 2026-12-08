-- Exact binding metadata permits a late advisory result to find its confirmed transfer.
-- This is trace evidence only; transfer settlement never reads this table.
CREATE TABLE banking.advisory_transfer_link (
    customer_id BIGINT NOT NULL REFERENCES banking.customer(customer_id),
    draft_id VARCHAR(64) NOT NULL,
    source_account_id BIGINT NOT NULL REFERENCES banking.account(account_id),
    destination_account_id BIGINT NOT NULL REFERENCES banking.account(account_id),
    amount NUMERIC(19,2) NOT NULL CHECK (amount > 0 AND amount <> 'NaN'::numeric),
    currency VARCHAR(3) NOT NULL CHECK (currency = 'VND'),
    purpose_category VARCHAR(32) NOT NULL,
    transfer_id BIGINT NOT NULL REFERENCES banking.transfer(transfer_id),
    transfer_reference VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (customer_id, draft_id, source_account_id, destination_account_id, amount, currency, purpose_category)
);
-- Transfer-owned projection for exact trace binding; not a money mutation port.
CREATE VIEW banking.transfer_advisory_link_context AS
SELECT transfer_id, reference_no, customer_id, source_account_id, destination_account_id,
       amount, currency, purpose_category
FROM banking.transfer;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'banking_app') THEN
        GRANT SELECT, INSERT ON banking.advisory_transfer_link TO banking_app;
        GRANT SELECT ON banking.transfer_advisory_link_context TO banking_app;
        REVOKE UPDATE, DELETE ON banking.advisory_transfer_link FROM banking_app;
    END IF;
END $$;

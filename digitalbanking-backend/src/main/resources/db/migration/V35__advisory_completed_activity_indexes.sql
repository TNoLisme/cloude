-- Support exact advisory aggregates without exposing recipient history to customer APIs.
CREATE INDEX ix_transfer_advisory_source_completed
    ON banking.transfer (customer_id, source_account_id, completed_at DESC)
    WHERE status = 'COMPLETED';

CREATE INDEX ix_transfer_advisory_destination_completed
    ON banking.transfer (destination_account_id, completed_at DESC)
    WHERE status = 'COMPLETED';

CREATE INDEX ix_transfer_advisory_customer_completed
    ON banking.transfer (customer_id, completed_at DESC)
    WHERE status = 'COMPLETED';

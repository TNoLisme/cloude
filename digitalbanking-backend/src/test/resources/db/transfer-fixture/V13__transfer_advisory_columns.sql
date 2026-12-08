-- This isolated candidate uses V12 instead of the runtime transfer migration chain.
ALTER TABLE banking.transfer
    ADD COLUMN purpose_category VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
    ADD COLUMN advisory_draft_id VARCHAR(64);

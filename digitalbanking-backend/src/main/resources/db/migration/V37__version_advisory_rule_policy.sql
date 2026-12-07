CREATE TABLE banking.advisory_rule_config (
    version INT PRIMARY KEY CHECK (version > 0),
    amount_multiplier NUMERIC(8,3) NOT NULL CHECK (amount_multiplier > 1 AND amount_multiplier < 10000),
    minimum_history INT NOT NULL CHECK (minimum_history > 0),
    recipient_count_threshold INT NOT NULL CHECK (recipient_count_threshold >= 2),
    burst_minimum_count INT NOT NULL CHECK (burst_minimum_count >= 2),
    -- Window definitions belong to feature version internal-advisory-v2.
    recipient_window_seconds INT NOT NULL DEFAULT 86400 CHECK (recipient_window_seconds = 86400),
    burst_window_seconds INT NOT NULL DEFAULT 600 CHECK (burst_window_seconds = 600),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    created_by BIGINT NOT NULL REFERENCES banking.app_user(user_id),
    approved_by BIGINT REFERENCES banking.app_user(user_id),
    CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX uq_advisory_rule_config_open ON banking.advisory_rule_config ((true))
    WHERE enabled AND effective_to IS NULL;

INSERT INTO banking.advisory_rule_config
    (version, amount_multiplier, minimum_history, recipient_count_threshold, burst_minimum_count,
     effective_from, created_by)
SELECT 1, 3.000, 5, 6, 2, TIMESTAMPTZ '1970-01-01 00:00:00+00', user_id
FROM banking.app_user WHERE username = '__fraud_rule_bootstrap__';

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'banking_app') THEN
        GRANT SELECT ON banking.advisory_rule_config TO banking_app;
    END IF;
END $$;

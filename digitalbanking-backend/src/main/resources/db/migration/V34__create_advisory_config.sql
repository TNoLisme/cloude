-- Advisory classifier threshold, versioned and auditable.
--
-- Why not application.yml: design/03 §5 requires every fraud-related threshold to be versioned and
-- traceable, so an operator can explain why a warning fired at a past time. A YAML property cannot
-- answer that question. Keeping the value here also means a threshold change is a reviewable row
-- with created_by/approved_by instead of an env var edit.
--
-- Why not banking.fraud_rule_config: threshold_amount there is NUMERIC(19,2) money, while a
-- classifier score is a probability-like noul value in [0,1]. Storing 0.40 in a money column would
-- invite unit mistakes. The versioning discipline is copied, not the column semantics.

CREATE TABLE banking.advisory_config (
    config_code       VARCHAR(32)   NOT NULL,
    version           INT           NOT NULL CHECK (version > 0),
    score_threshold   NUMERIC(4,3)  NOT NULL
        CONSTRAINT ck_advisory_threshold_range CHECK (score_threshold >= 0 AND score_threshold <= 1),
    enabled           BOOLEAN       NOT NULL DEFAULT TRUE,
    effective_from    TIMESTAMPTZ   NOT NULL,
    effective_to      TIMESTAMPTZ   NULL,
    created_by        BIGINT        NOT NULL,
    approved_by       BIGINT        NULL,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT clock_timestamp(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (config_code, version),
    CONSTRAINT fk_advisory_config_created_by FOREIGN KEY (created_by)
        REFERENCES banking.app_user (user_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_advisory_config_approved_by FOREIGN KEY (approved_by)
        REFERENCES banking.app_user (user_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    -- Same audit guarantee as fraud_rule_config §5: no override that loses history.
    CONSTRAINT ck_advisory_effective_interval CHECK (effective_to IS NULL OR effective_to > effective_from)
);

-- At most one open-ended enabled version per code, so a lookup can never be ambiguous.
CREATE UNIQUE INDEX uq_advisory_config_active ON banking.advisory_config (config_code)
    WHERE enabled AND effective_to IS NULL;

DO $$
DECLARE
    seed_actor BIGINT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM banking.advisory_config WHERE config_code = 'SYSTEM_ONE_NOUL') THEN
        -- Reuse V21's dedicated non-login audit principal instead of minting a second system user.
        -- Every existing cleanup path (LocalQaSeed and the integration fixtures) deletes staff except
        -- '__fraud_rule_bootstrap__'; a second principal would be deleted and then the RESTRICT foreign
        -- key below would turn that cleanup into an error.
        SELECT user_id INTO seed_actor FROM banking.app_user WHERE username = '__fraud_rule_bootstrap__';
        IF seed_actor IS NULL THEN
            INSERT INTO banking.app_user (username, password_hash, user_type, status)
                VALUES ('__fraud_rule_bootstrap__', '!DISABLED', 'STAFF', 'DISABLED')
                RETURNING user_id INTO seed_actor;
        END IF;

        -- 0.400 is derived from measured separation on the fixed synthetic fixture set, not from a
        -- labelled dataset: benign 350k to a 400-day-old account with purpose INVOICE scored 0.272,
        -- an unverified 350k to a 3-day-old account scored 0.449, a large transfer to a new
        -- recipient scored 0.821. It is a starting point for review, not a calibrated policy.
        INSERT INTO banking.advisory_config
            (config_code, version, score_threshold, effective_from, created_by)
        VALUES ('SYSTEM_ONE_NOUL', 1, 0.400, TIMESTAMPTZ '1970-01-01 00:00:00+00', seed_actor);
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'banking_app') THEN
        GRANT SELECT ON banking.advisory_config TO banking_app;
    END IF;
END;
$$;

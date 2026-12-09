-- Dual score thresholds (yellow/red) for SystemOne-led scenarios-v4 and trace columns.
-- Preserves V34-V39 history; never modifies already applied migrations.

ALTER TABLE banking.advisory_config
    ADD COLUMN red_score_threshold NUMERIC(4,3) NULL
        CONSTRAINT ck_advisory_dual_threshold_range CHECK (
            red_score_threshold IS NULL
            OR (red_score_threshold > score_threshold AND red_score_threshold <= 1)
        );

DO $$
DECLARE
    seed_actor BIGINT;
    cutover    TIMESTAMPTZ := TIMESTAMPTZ '2026-12-08 00:00:00+00';
BEGIN
    SELECT user_id INTO seed_actor FROM banking.app_user WHERE username = '__fraud_rule_bootstrap__';
    IF seed_actor IS NULL THEN
        SELECT created_by INTO seed_actor
        FROM banking.advisory_config
        WHERE config_code = 'SYSTEM_ONE_NOUL' AND version = 1;
    END IF;

    UPDATE banking.advisory_config
       SET effective_to = cutover
     WHERE config_code = 'SYSTEM_ONE_NOUL'
       AND version = 1
       AND effective_to IS NULL;

    IF NOT EXISTS (
        SELECT 1 FROM banking.advisory_config WHERE config_code = 'SYSTEM_ONE_NOUL' AND version = 2
    ) AND seed_actor IS NOT NULL THEN
        -- Uncalibrated QA candidate thresholds (yellow=0.700, red=0.900); effective after v1.
        INSERT INTO banking.advisory_config
            (config_code, version, score_threshold, red_score_threshold, effective_from, created_by)
        VALUES ('SYSTEM_ONE_NOUL', 2, 0.700, 0.900, cutover, seed_actor);
    END IF;
END;
$$;

ALTER TABLE banking.advisory_assessment
    ADD COLUMN warning_level VARCHAR(16) NULL
        CONSTRAINT ck_advisory_warning_level CHECK (
            warning_level IS NULL OR warning_level IN ('NONE', 'YELLOW', 'RED')
        ),
    ADD COLUMN decision_source VARCHAR(16) NULL
        CONSTRAINT ck_advisory_decision_source CHECK (
            decision_source IS NULL OR decision_source IN ('PROVIDER', 'RULE', 'NONE')
        ),
    ADD COLUMN classifier_red_threshold NUMERIC(4,3) NULL
        CONSTRAINT ck_advisory_red_threshold_range CHECK (
            classifier_red_threshold IS NULL
            OR (classifier_red_threshold > 0 AND classifier_red_threshold <= 1)
        );

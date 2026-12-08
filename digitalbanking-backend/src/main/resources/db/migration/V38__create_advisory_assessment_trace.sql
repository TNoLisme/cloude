-- Immutable pre-transfer advisory evaluation trace (Rule + SystemOne).
-- Stores only allowlisted technical/aggregate features; never stores secrets, OTP, raw history,
-- free-text description, raw prompt text or raw provider responses.

CREATE TABLE banking.advisory_assessment (
    assessment_id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    draft_id                   VARCHAR(64)    NOT NULL,
    evaluation_phase           VARCHAR(16)    NOT NULL
        CONSTRAINT ck_advisory_eval_phase CHECK (evaluation_phase IN ('RULE_ONLY', 'COMBINED')),
    customer_id                BIGINT         NOT NULL
        REFERENCES banking.customer (customer_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    actor_user_id              BIGINT         NOT NULL
        REFERENCES banking.app_user (user_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    source_account_id          BIGINT         NOT NULL
        REFERENCES banking.account (account_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    destination_account_id     BIGINT         NULL
        REFERENCES banking.account (account_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    destination_same_customer  BOOLEAN        NULL,
    amount                     NUMERIC(19,2)  NOT NULL CHECK (amount > 0),
    currency                   VARCHAR(3)     NOT NULL CHECK (currency = 'VND'),
    purpose_category           VARCHAR(32)    NOT NULL,
    purpose_self_declared      BOOLEAN        NOT NULL DEFAULT TRUE,
    feature_version            VARCHAR(32)    NOT NULL,
    feature_snapshot           JSONB          NOT NULL,
    rule_status                VARCHAR(32)    NOT NULL
        CONSTRAINT ck_advisory_rule_status CHECK (rule_status IN ('WARNING', 'NO_WARNING', 'INSUFFICIENT_HISTORY', 'UNAVAILABLE')),
    rule_reasons               JSONB          NOT NULL,
    rule_policy_version        INT            NULL,
    rule_policy_snapshot       JSONB          NULL,
    classifier_status          VARCHAR(24)    NOT NULL
        CONSTRAINT ck_advisory_classifier_status CHECK (classifier_status IN ('DISABLED', 'SKIPPED', 'SUCCESS', 'TIMEOUT', 'HTTP_ERROR', 'INVALID_RESPONSE')),
    classifier_model           VARCHAR(128)   NULL,
    prompt_version             VARCHAR(32)    NULL,
    classifier_config_version  INT            NULL,
    classifier_threshold       NUMERIC(4,3)   NULL,
    classifier_http_status     INT            NULL,
    classifier_score           NUMERIC(6,4)   NULL,
    CONSTRAINT ck_advisory_score_only_on_success CHECK (
        (classifier_status = 'SUCCESS' AND classifier_score IS NOT NULL AND classifier_score >= 0 AND classifier_score <= 1)
        OR (classifier_status <> 'SUCCESS' AND classifier_score IS NULL)
    ),
    rule_duration_ms           INT            NOT NULL CHECK (rule_duration_ms >= 0),
    classifier_duration_ms     INT            NULL CHECK (classifier_duration_ms IS NULL OR classifier_duration_ms >= 0),
    total_duration_ms          INT            NOT NULL CHECK (total_duration_ms >= 0),
    final_status               VARCHAR(32)    NOT NULL
        CONSTRAINT ck_advisory_final_status CHECK (final_status IN ('WARNING', 'NO_WARNING', 'INSUFFICIENT_HISTORY', 'UNAVAILABLE')),
    contributing_sources       JSONB          NOT NULL,
    correlation_id             VARCHAR(64)    NOT NULL,
    request_id                 VARCHAR(64)    NULL,
    assessed_at                TIMESTAMPTZ    NOT NULL DEFAULT clock_timestamp(),
    transfer_id                BIGINT         NULL
        REFERENCES banking.transfer (transfer_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    transfer_reference         VARCHAR(32)    NULL
);

CREATE INDEX ix_advisory_assessment_assessed_at
    ON banking.advisory_assessment (assessed_at DESC, assessment_id DESC);

CREATE INDEX ix_advisory_assessment_customer_draft
    ON banking.advisory_assessment (customer_id, draft_id, assessed_at ASC);

CREATE INDEX ix_advisory_assessment_correlation
    ON banking.advisory_assessment (correlation_id);

CREATE INDEX ix_advisory_assessment_transfer_ref
    ON banking.advisory_assessment (transfer_reference)
    WHERE transfer_reference IS NOT NULL;

CREATE INDEX ix_advisory_assessment_status
    ON banking.advisory_assessment (final_status, classifier_status, assessed_at DESC);

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'banking_app') THEN
        GRANT SELECT, INSERT ON banking.advisory_assessment TO banking_app;
        GRANT UPDATE (transfer_id, transfer_reference) ON banking.advisory_assessment TO banking_app;
    END IF;
END $$;

-- DEC-AUDIT-001: move only the untouched V21 default to a new effective version.
-- Preserve managed rules and all existing flag foreign keys.
WITH cutover AS MATERIALIZED (
    SELECT clock_timestamp() AS at
), retired AS (
    UPDATE banking.fraud_rule_config AS rule
       SET effective_to = cutover.at,
           updated_at = cutover.at
      FROM cutover, banking.app_user AS creator
     WHERE rule.rule_code = 'LARGE_VALUE_TRANSFER'
       AND rule.version = 1
       AND rule.rule_type = 'LARGE_VALUE'
       AND rule.threshold_amount = 10000000.00
       AND rule.threshold_count IS NULL AND rule.window_seconds IS NULL
       AND rule.severity = 'HIGH' AND rule.enabled AND NOT rule.auto_block
       AND rule.effective_from = TIMESTAMPTZ '1970-01-01T00:00:00Z'
       AND rule.effective_to IS NULL AND rule.approved_by IS NULL
       AND creator.user_id = rule.created_by
       AND creator.username = '__fraud_rule_bootstrap__' AND creator.status = 'DISABLED'
       AND NOT EXISTS (
           SELECT 1 FROM banking.fraud_rule_config AS managed
            WHERE managed.rule_code = rule.rule_code AND managed.version <> rule.version
       )
    RETURNING rule.rule_code, rule.rule_name, rule.rule_type, rule.severity,
              rule.created_by, rule.effective_to
)
INSERT INTO banking.fraud_rule_config
    (rule_code, version, rule_name, rule_type, threshold_amount, severity,
     enabled, auto_block, effective_from, created_by)
SELECT rule_code, 2, rule_name, rule_type, 50000000.00, severity,
       TRUE, FALSE, effective_to, created_by
  FROM retired;

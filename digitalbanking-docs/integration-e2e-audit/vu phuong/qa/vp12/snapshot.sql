BEGIN TRANSACTION READ ONLY;
SELECT jsonb_build_object(
    'observedAt', clock_timestamp(),
    'configs', (
        SELECT jsonb_agg(jsonb_build_object(
            'limitId', limit_id::text, 'version', version, 'status', status,
            'perTransactionLimit', per_transaction_limit::text, 'dailyLimit', daily_limit::text,
            'effectiveFrom', effective_from, 'effectiveTo', effective_to,
            'approvalId', approval_id::text
        ) ORDER BY version)
        FROM banking.limit_config WHERE customer_id = :'customer'::bigint AND account_id IS NULL
    ),
    'approval', (
        SELECT jsonb_build_object('id', approval_id::text, 'status', status,
            'separateActors', maker_id <> checker_id, 'appliedAt', applied_at)
        FROM banking.approval_request WHERE approval_id = :'approval'::bigint
    ),
    'audit', (
        SELECT jsonb_agg(jsonb_build_object('action', action, 'correlationId', correlation_id) ORDER BY audit_id)
        FROM banking.audit_log WHERE entity_type = 'APPROVAL_REQUEST' AND entity_id = :'approval'
    ),
    'usage', (
        SELECT coalesce(jsonb_agg(jsonb_build_object('date', usage_date, 'used', used_amount::text,
            'count', transfer_count) ORDER BY usage_date), '[]'::jsonb)
        FROM banking.limit_usage WHERE customer_id = :'customer'::bigint AND account_id IS NULL
    )
);
COMMIT;

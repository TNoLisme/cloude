-- psql variables source, destination, reference. Numeric and literal arguments
-- are supplied by the QA runner. No PII, idempotency key, hash or raw JSON.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH accounts AS (
  SELECT account_id, customer_id, account_no_last4, currency, status, available_balance, ledger_balance
  FROM banking.account
  WHERE account_id IN (:'source'::bigint, :'destination'::bigint)
), selected_transfer AS (
  SELECT t.* FROM banking.transfer t
  WHERE t.reference_no = :'reference'
    AND t.source_account_id = :'source'::bigint AND t.destination_account_id = :'destination'::bigint
)
SELECT jsonb_build_object(
  'capturedAt', clock_timestamp(),
  'flyway', (SELECT max(version::int) FROM banking.flyway_schema_history WHERE success AND version IS NOT NULL),
  'accounts', (SELECT jsonb_agg(jsonb_build_object(
    'id', account_id::text, 'last4', account_no_last4, 'status', status,
    'currency', currency, 'available', available_balance::text, 'ledger', ledger_balance::text
  ) ORDER BY account_id) FROM accounts),
  'pairTransferCount', (SELECT count(*) FROM banking.transfer
    WHERE source_account_id = :'source'::bigint AND destination_account_id = :'destination'::bigint),
  'transfer', (SELECT jsonb_build_object(
    'id', transfer_id::text, 'reference', reference_no, 'correlationId', correlation_id,
    'status', status, 'amount', amount::text, 'currency', currency, 'completedAt', completed_at
  ) FROM selected_transfer),
  'ledger', COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'accountId', account_id::text, 'sequence', entry_seq, 'type', entry_type, 'amount', l.amount::text,
    'currency', l.currency, 'correlationId', l.correlation_id, 'balanceAfter', balance_after::text
  ) ORDER BY entry_seq) FROM banking.ledger_entry l JOIN selected_transfer t USING (transfer_id)), '[]'::jsonb),
  'movement', (SELECT jsonb_build_object(
    'sourceAccountId', m.source_account_id::text, 'destinationAccountId', m.destination_account_id::text,
    'amount', m.amount::text, 'currency', m.currency
  ) FROM banking.account_transfer_movement m JOIN selected_transfer t USING (transfer_id)),
  'idempotency', (SELECT jsonb_build_object('status', i.status, 'responseStatus', response_status)
    FROM banking.idempotency_record i JOIN selected_transfer t USING (transfer_id)),
  'reservation', (SELECT jsonb_build_object('state', state, 'effectCount', effect_count, 'amount', r.amount::text)
    FROM banking.limit_transfer_reservation r JOIN selected_transfer t USING (transfer_id)),
  'usageEffects', COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'scope', scope, 'amount', amount_delta::text, 'count', count_delta
  ) ORDER BY scope) FROM banking.limit_transfer_usage_effect e JOIN selected_transfer t USING (transfer_id)), '[]'::jsonb),
  'audit', COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'action', action, 'outcome', outcome, 'correlationId', a.correlation_id
  ) ORDER BY audit_id) FROM banking.audit_log a JOIN selected_transfer t ON a.entity_id = t.reference_no
    AND a.entity_type = 'TRANSFER'), '[]'::jsonb),
  'outbox', COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'channel', channel, 'status', n.status, 'correlationId', n.correlation_id, 'reference', payload_masked->>'reference',
    'outcome', payload_masked->>'outcome', 'accountMasked', payload_masked->>'maskedAccount'
  ) ORDER BY notification_id) FROM banking.notification n JOIN selected_transfer t USING (transfer_id)), '[]'::jsonb)
);
COMMIT;

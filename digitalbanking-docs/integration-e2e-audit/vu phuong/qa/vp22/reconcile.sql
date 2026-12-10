-- d5_http is loaded by verify.mjs in this psql session, from the filtered client facts.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH
actors AS MATERIALIZED (
    SELECT a.account_id, a.customer_id, c.transfer_sms_allowed, a.available_balance, a.ledger_balance
    FROM banking.account a JOIN banking.customer c USING (customer_id) JOIN banking.app_user u USING (user_id)
    WHERE u.username LIKE 'd5-customer-%'
),
transfers AS MATERIALIZED (SELECT t.* FROM banking.transfer t JOIN actors a ON a.customer_id=t.customer_id),
amounts AS (
    SELECT l.*, CASE WHEN l.entry_type='DEBIT' THEN -l.amount ELSE l.amount END delta
    FROM banking.ledger_entry l JOIN transfers t USING (transfer_id)
),
balance_path AS (
    SELECT account_id, balance_after, 50000000.00 + sum(delta) OVER (PARTITION BY account_id ORDER BY entry_id) expected
    FROM amounts
),
by_account AS (SELECT account_id, sum(delta) delta FROM amounts GROUP BY account_id),
ledger_facts AS (
    SELECT t.transfer_id, count(l.entry_id) lines,
        count(*) FILTER (WHERE l.entry_type='DEBIT' AND l.account_id=t.source_account_id
            AND l.amount=t.amount AND l.currency=t.currency AND l.correlation_id=t.correlation_id) debits,
        count(*) FILTER (WHERE l.entry_type='CREDIT' AND l.account_id=t.destination_account_id
            AND l.amount=t.amount AND l.currency=t.currency AND l.correlation_id=t.correlation_id) credits
    FROM transfers t LEFT JOIN amounts l USING (transfer_id) GROUP BY t.transfer_id
),
usage_effects AS (SELECT e.* FROM banking.limit_transfer_usage_effect e JOIN transfers t USING(transfer_id)),
usage_facts AS (
    SELECT usage_id, sum(amount_delta) total, sum(count_delta) quantity
    FROM usage_effects GROUP BY usage_id
),
c1 AS (
    SELECT t.transfer_id,
        count(*) FILTER (WHERE a.action='TRANSFER_CREATED' AND a.correlation_id=t.correlation_id) created,
        count(*) FILTER (WHERE a.action='TRANSFER_COMPLETED' AND a.outcome='SUCCESS'
            AND a.correlation_id=t.correlation_id) completed,
        count(*) FILTER (WHERE a.action IN ('TRANSFER_FAILED','TRANSFER_RECONCILED')) fallback
    FROM transfers t LEFT JOIN banking.audit_log a ON a.entity_type='TRANSFER' AND a.entity_id=t.reference_no
    GROUP BY t.transfer_id
),
flag_facts AS (
    SELECT f.flag_id, count(a.audit_id) matching
    FROM banking.fraud_flag f JOIN transfers t USING(transfer_id)
    LEFT JOIN banking.audit_log a ON a.entity_type='FRAUD_FLAG' AND a.entity_id=f.flag_id::text
      AND a.action='FRAUD_FLAG_CREATED' AND a.correlation_id=t.correlation_id
    GROUP BY f.flag_id
),
by_transfer AS (
    SELECT t.transfer_id, t.status,
        (CASE WHEN t.status='COMPLETED' THEN l.lines=2 AND l.debits=1 AND l.credits=1 ELSE l.lines=0 END) ledger_ok,
        (CASE WHEN t.status='COMPLETED' THEN m.transfer_id IS NOT NULL AND m.amount=t.amount
                AND m.source_account_id=t.source_account_id AND m.destination_account_id=t.destination_account_id
                AND m.currency=t.currency ELSE m.transfer_id IS NULL END) movement_ok,
        (i.transfer_id IS NOT NULL AND i.status=(CASE t.status WHEN 'PENDING' THEN 'IN_PROGRESS' ELSE t.status END)
            AND (t.status<>'COMPLETED' OR (i.response_status=201 AND i.response_body->>'reference'=t.reference_no
                AND i.response_body->>'correlationId'=t.correlation_id AND i.response_body->>'status'='COMPLETED'))) idem_ok,
        (r.transfer_id IS NOT NULL AND r.state=(CASE t.status WHEN 'COMPLETED' THEN 'SETTLED'
                WHEN 'FAILED' THEN 'RELEASED' ELSE 'PENDING' END)
            AND (t.status<>'COMPLETED' OR (r.effect_count=1 AND e.transfer_id IS NOT NULL
                AND r.terminal_date=(r.terminal_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                AND e.scope='CUSTOMER' AND e.amount_delta=t.amount AND e.count_delta=1))
            AND (t.status='COMPLETED' OR e.transfer_id IS NULL)) reservation_ok,
        (c.created=1 AND (CASE t.status WHEN 'COMPLETED' THEN c.completed=1 AND c.fallback=0
                WHEN 'FAILED' THEN c.completed=0 AND c.fallback=1 ELSE c.completed=0 AND c.fallback=0 END)) audit_ok
    FROM transfers t JOIN ledger_facts l USING (transfer_id) LEFT JOIN banking.account_transfer_movement m USING (transfer_id)
    LEFT JOIN banking.idempotency_record i USING (transfer_id) LEFT JOIN banking.limit_transfer_reservation r USING (transfer_id)
    LEFT JOIN usage_effects e USING (transfer_id) JOIN c1 c USING (transfer_id)
),
request_check AS (
    SELECT h.trace, h.expects_transfer, h.reference, h.is_success, count(t.transfer_id) matching,
        count(*) FILTER (WHERE t.status='COMPLETED' AND t.reference_no=h.reference) matching_reference
    FROM d5_http h LEFT JOIN transfers t ON t.correlation_id=h.trace GROUP BY h.trace, h.expects_transfer, h.reference, h.is_success
),
outbox AS (
    SELECT t.transfer_id, t.status, a.transfer_sms_allowed,
        count(n.notification_id) notices,
        count(*) FILTER (WHERE n.channel='SMS' AND n.correlation_id=t.correlation_id
            AND n.payload_masked->>'reference'=t.reference_no
            AND (n.payload_masked->>'amount')::numeric=t.amount AND n.payload_masked->>'currency'=t.currency
            AND n.payload_masked->>'outcome'=t.status
            AND n.payload_masked->>'maskedAccount' ~ '^\*\*\*\* \*\*\*\* [0-9]{4}$'
            AND n.payload_masked - ARRAY['amount','currency','maskedAccount','outcome','reference'] = '{}'::jsonb) safe_payload,
        count(*) FILTER (WHERE n.status='SENT' AND n.failure_code IS NULL AND n.sent_at IS NOT NULL) sent,
        count(*) FILTER (WHERE n.status='FAILED' AND n.failure_code='DESTINATION_UNAVAILABLE'
            AND n.sent_at IS NULL AND n.retry_count=1) declined
    FROM transfers t JOIN actors a ON a.customer_id=t.customer_id LEFT JOIN banking.notification n ON n.transfer_id=t.transfer_id
    GROUP BY t.transfer_id,t.status,a.transfer_sms_allowed
),
checks AS (
    SELECT
      (SELECT count(*) FROM actors) AS "fixtureAccounts",
      (SELECT count(*) FROM transfers) AS transfers,
      (SELECT count(*) FROM transfers WHERE status='COMPLETED') AS completed,
      (SELECT count(*) FROM transfers WHERE status='FAILED') AS failed,
      (SELECT count(*) FROM transfers WHERE status='PENDING') AS pending,
      (SELECT max(extract(epoch FROM (clock_timestamp()-created_at))) FROM transfers WHERE status='PENDING') AS "oldestPendingSeconds",
      (SELECT count(*) FROM amounts) AS "ledgerEntries",
      (SELECT count(*) FROM usage_effects) AS "usageEffects",
      (SELECT count(*) FROM transfers WHERE status='COMPLETED' AND step_up_challenge_id IS NOT NULL) AS "stepUpTransfers",
      (SELECT count(*) FROM flag_facts) AS "fraudFlags",
      (SELECT coalesce(sum(notices),0) FROM outbox) AS "smsNotices",
      (SELECT coalesce(sum(sent),0) FROM outbox) AS "smsDelivered",
      (SELECT coalesce(sum(declined),0) FROM outbox) AS "smsDeclinedForConsent",
      (SELECT count(*) FROM actors WHERE available_balance<0 OR ledger_balance<0) AS "negativeBalance",
      (SELECT count(*) FROM balance_path WHERE balance_after IS DISTINCT FROM expected) AS "ledgerPathMismatch",
      (SELECT count(*) FROM actors a LEFT JOIN by_account b USING (account_id)
         WHERE a.ledger_balance IS DISTINCT FROM 50000000.00+coalesce(b.delta,0)
            OR a.available_balance IS DISTINCT FROM a.ledger_balance) AS "closingBalanceMismatch",
      (SELECT count(*) FROM by_transfer WHERE ledger_ok IS DISTINCT FROM true) AS "ledgerMismatch",
      (SELECT count(*) FROM by_transfer WHERE movement_ok IS DISTINCT FROM true) AS "movementMismatch",
      (SELECT count(*) FROM by_transfer WHERE idem_ok IS DISTINCT FROM true) AS "idempotencyMismatch",
      (SELECT count(*) FROM by_transfer WHERE reservation_ok IS DISTINCT FROM true) AS "reservationMismatch",
      (SELECT count(*) FROM by_transfer WHERE audit_ok IS DISTINCT FROM true) AS "auditC1Mismatch",
      (SELECT count(*) FROM flag_facts WHERE matching<>1) AS "auditC2Mismatch",
      (SELECT count(*) FROM transfers t LEFT JOIN banking.auth_challenge h ON h.challenge_id=t.step_up_challenge_id
          WHERE t.status='COMPLETED' AND t.amount>=10000000
            AND (h.challenge_id IS NULL OR h.status<>'VERIFIED' OR h.consumed_at IS NULL
               OR h.purpose<>'TRANSFER_STEP_UP' OR h.user_id<>t.initiated_by_user_id)) AS "stepUpBindingMismatch",
      (SELECT count(*) FROM banking.limit_usage u JOIN actors a USING (customer_id)
          LEFT JOIN usage_facts f USING (usage_id)
          WHERE u.used_amount IS DISTINCT FROM coalesce(f.total,0)
            OR u.transfer_count IS DISTINCT FROM coalesce(f.quantity,0)) AS "usageTotalMismatch",
      (SELECT count(*) FROM usage_effects e JOIN transfers t USING(transfer_id) LEFT JOIN banking.limit_usage u USING(usage_id)
          JOIN banking.limit_transfer_reservation r USING(transfer_id)
          WHERE u.usage_id IS NULL OR u.customer_id<>t.customer_id OR u.usage_date<>r.terminal_date
            OR u.account_id IS NOT NULL) AS "usageBindingMismatch",
      (SELECT count(*) FROM request_check WHERE matching>1 OR (is_success AND expects_transfer AND matching_reference<>1)
          OR (NOT expects_transfer AND matching<>0)) AS "clientTransferMismatch",
      (SELECT count(*) FROM transfers t LEFT JOIN d5_http h ON h.trace=t.correlation_id
          WHERE h.trace IS NULL OR NOT h.expects_transfer) AS "unattributedTransfer",
      (SELECT count(*) FROM outbox WHERE notices<>1 OR safe_payload<>notices
          OR sent<>(CASE WHEN transfer_sms_allowed THEN 1 ELSE 0 END)
          OR declined<>(CASE WHEN transfer_sms_allowed THEN 0 ELSE 1 END)) AS "outboxMismatch"
)
SELECT to_jsonb(checks) FROM checks;
COMMIT;

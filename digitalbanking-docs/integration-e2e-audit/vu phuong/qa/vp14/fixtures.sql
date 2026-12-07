-- Run only against the isolated VP-14 QA project before the read-only phase.
BEGIN;
WITH actors AS (
  SELECT c.customer_id, u.user_id,
    (SELECT account_id FROM banking.account WHERE customer_id=c.customer_id AND account_no_last4='0011') AS account,
    (SELECT account_id FROM banking.account WHERE customer_id=c.customer_id AND account_no_last4='0013') AS second_account
  FROM banking.customer c JOIN banking.app_user u USING (user_id) WHERE u.username='qa-sender'
)
INSERT INTO banking.transfer(reference_no, customer_id, initiated_by_user_id, source_account_id,
  destination_account_id, amount, status, created_at, completed_at, correlation_id)
SELECT 'TXN20261203VP14' || lpad(n::text, 4, '0'), customer_id, user_id, account, second_account,
  3000+n, 'COMPLETED', '2026-12-03T01:00:00Z'::timestamptz + n * interval '1 second',
  '2026-12-03T01:00:00Z'::timestamptz + n * interval '1 second', 'vp14-history-fixture'
FROM actors CROSS JOIN generate_series(1,22) AS n;
INSERT INTO banking.approval_request(request_type,target_type,target_id,payload,status,maker_id,checker_id,
    decided_at,applied_at,correlation_id)
SELECT 'ROLE_CHANGE','APP_USER', a.user_id::text,
    jsonb_build_object('operation','ASSIGN_ROLE','targetUserId',a.user_id::text,'roleCode','AUDITOR',
                       'expectedVersion',0,'reason','QA VP-14 read fixture'),
    'APPLIED',m.user_id,c.user_id,clock_timestamp(),clock_timestamp(),'vp14-role-read-fixture'
FROM banking.app_user m, banking.app_user c, banking.app_user a
WHERE m.username='qa-admin' AND c.username='qa-checker' AND a.username='qa-auditor';
INSERT INTO banking.approval_request(request_type,target_type,target_id,payload,status,maker_id,checker_id,
    decided_at,applied_at,correlation_id)
SELECT 'LIMIT_CHANGE','CUSTOMER',a.customer_id::text,
    jsonb_build_object('customerId',a.customer_id::text,'accountId',null,'perTransactionLimit','5000000.00',
                       'dailyLimit','20000000.00','currency','VND','expectedVersion',1,'effectiveFrom',null,
                       'reason','QA VP-14 read fixture'),
    'APPLIED',m.user_id,c.user_id,clock_timestamp(),clock_timestamp(),'vp14-limit-read-fixture'
FROM banking.app_user m, banking.app_user c, banking.customer a JOIN banking.app_user u USING (user_id)
WHERE m.username='qa-maker' AND c.username='qa-checker' AND u.username='qa-sender';
COMMIT;

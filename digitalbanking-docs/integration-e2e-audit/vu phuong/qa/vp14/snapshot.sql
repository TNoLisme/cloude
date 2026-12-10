BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT jsonb_build_object(
 'account',(SELECT md5(coalesce(string_agg(to_jsonb(a)::text, '' ORDER BY account_id),'')) FROM banking.account a),
 'transfer',(SELECT md5(coalesce(string_agg(to_jsonb(t)::text, '' ORDER BY transfer_id),'')) FROM banking.transfer t),
 'ledger',(SELECT md5(coalesce(string_agg(to_jsonb(l)::text, '' ORDER BY transfer_id,entry_seq),'')) FROM banking.ledger_entry l),
 'movement',(SELECT md5(coalesce(string_agg(to_jsonb(m)::text, '' ORDER BY transfer_id),'')) FROM banking.account_transfer_movement m),
 'approval',(SELECT md5(coalesce(string_agg(to_jsonb(a)::text, '' ORDER BY approval_id),'')) FROM banking.approval_request a),
 'limitUsage',(SELECT md5(coalesce(string_agg(to_jsonb(u)::text, '' ORDER BY usage_id),'')) FROM banking.limit_usage u),
 'limitConfig',(SELECT md5(coalesce(string_agg(to_jsonb(c)::text, '' ORDER BY limit_id),'')) FROM banking.limit_config c),
 'idempotency',(SELECT md5(coalesce(string_agg(to_jsonb(i)::text, '' ORDER BY transfer_id),'')) FROM banking.idempotency_record i),
 'reservation',(SELECT md5(coalesce(string_agg(to_jsonb(r)::text, '' ORDER BY transfer_id),'')) FROM banking.limit_transfer_reservation r),
 'effects',(SELECT md5(coalesce(string_agg(to_jsonb(e)::text, '' ORDER BY transfer_id,scope),'')) FROM banking.limit_transfer_usage_effect e),
 'outbox',(SELECT md5(coalesce(string_agg((to_jsonb(n)::text), '' ORDER BY notification_id),'')) FROM banking.notification n)
);
COMMIT;

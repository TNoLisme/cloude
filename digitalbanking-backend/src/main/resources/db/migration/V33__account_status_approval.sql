-- DEC-GOLIVE-001: version is independent of balance updates, preventing lifecycle ABA.
ALTER TABLE banking.account ADD COLUMN status_version BIGINT NOT NULL DEFAULT 0 CONSTRAINT ck_account_status_version CHECK(status_version>=0);
INSERT INTO banking.permission(permission_code) VALUES ('ACCOUNT_MANAGE') ON CONFLICT DO NOTHING;
INSERT INTO banking.role_permission(role_id,permission_id)
SELECT r.role_id,p.permission_id FROM banking.role r CROSS JOIN banking.permission p
WHERE r.role_code IN ('ADMIN','OPERATIONS') AND p.permission_code='ACCOUNT_MANAGE' ON CONFLICT DO NOTHING;
ALTER TABLE banking.approval_request DROP CONSTRAINT ck_approval_request_type;
ALTER TABLE banking.approval_request ADD CONSTRAINT ck_approval_request_type CHECK(request_type IN ('LIMIT_CHANGE','ROLE_CHANGE','RETENTION_HOLD','RETENTION_POLICY_CHANGE','ACCOUNT_STATUS_CHANGE'));
ALTER TABLE banking.admin_idempotency_record DROP CONSTRAINT ck_admin_idempotency_operation;
ALTER TABLE banking.admin_idempotency_record ADD CONSTRAINT ck_admin_idempotency_operation CHECK(operation IN ('CREATE_LIMIT_PROPOSAL','CREATE_ROLE_PROPOSAL','CREATE_RETENTION_HOLD_PROPOSAL','CREATE_ACCOUNT_STATUS_PROPOSAL','DECIDE_APPROVAL'));
ALTER TABLE banking.admin_approval_attempt DROP CONSTRAINT ck_admin_attempt_request_type;
ALTER TABLE banking.admin_approval_attempt ADD CONSTRAINT ck_admin_attempt_request_type CHECK(request_type IN ('LIMIT_CHANGE','ROLE_CHANGE','RETENTION_HOLD','ACCOUNT_STATUS_CHANGE'));

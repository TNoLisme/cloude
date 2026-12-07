-- No DELETE privilege, purge function, or change to audit_log append-only guards.
CREATE TABLE banking.retention_policy (
 data_class VARCHAR(32) PRIMARY KEY CHECK(data_class IN ('AUDIT_LOG','TRANSFER','LEDGER_ENTRY')),
 minimum_years INT NOT NULL CHECK(minimum_years>=5), archive_after_years INT CHECK(archive_after_years>=4),
 purge_enabled BOOLEAN NOT NULL DEFAULT false CHECK(NOT purge_enabled)
);
INSERT INTO banking.retention_policy VALUES ('AUDIT_LOG',5,4,false),('TRANSFER',5,NULL,false),('LEDGER_ENTRY',5,NULL,false);
CREATE TRIGGER trg_retention_policy_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON banking.retention_policy FOR EACH STATEMENT EXECUTE FUNCTION banking.reject_audit_log_mutation();
CREATE TABLE banking.legal_hold (
 hold_ref UUID PRIMARY KEY, scope_type VARCHAR(32) NOT NULL CHECK(scope_type IN ('CUSTOMER','ACCOUNT','TRANSFER','AUDIT_LOG','DATA_SCOPE')),
 scope_id VARCHAR(64) NOT NULL CHECK(length(scope_id)>0),
 reason_code VARCHAR(32) NOT NULL CHECK(reason_code IN ('INVESTIGATION','DISPUTE','LEGAL_REQUEST')),
 status VARCHAR(16) NOT NULL CHECK(status IN ('ACTIVE','RELEASED')),version BIGINT NOT NULL CHECK(version>0),
 placed_approval_id BIGINT NOT NULL UNIQUE REFERENCES banking.approval_request(approval_id),
 last_approval_id BIGINT NOT NULL UNIQUE REFERENCES banking.approval_request(approval_id),
 placed_by BIGINT NOT NULL REFERENCES banking.app_user(user_id), released_by BIGINT REFERENCES banking.app_user(user_id),
 placed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), released_at TIMESTAMPTZ,
 CHECK((status='ACTIVE' AND released_at IS NULL AND released_by IS NULL) OR (status='RELEASED' AND released_at IS NOT NULL AND released_by IS NOT NULL))
);
CREATE FUNCTION banking.guard_legal_hold_release() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status<>'ACTIVE' OR NEW.status<>'RELEASED' OR NEW.version<>OLD.version+1
  OR NEW.hold_ref<>OLD.hold_ref OR NEW.scope_type<>OLD.scope_type OR NEW.scope_id<>OLD.scope_id
  OR NEW.reason_code<>OLD.reason_code OR NEW.placed_approval_id<>OLD.placed_approval_id
  OR NEW.placed_by<>OLD.placed_by OR NEW.placed_at<>OLD.placed_at
  OR NEW.last_approval_id=OLD.last_approval_id THEN
  RAISE EXCEPTION 'Legal hold only permits an independently approved release' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER trg_legal_hold_release BEFORE UPDATE ON banking.legal_hold FOR EACH ROW EXECUTE FUNCTION banking.guard_legal_hold_release();
CREATE INDEX ix_legal_hold_active ON banking.legal_hold(status) WHERE status='ACTIVE';
CREATE TRIGGER trg_legal_hold_no_delete BEFORE DELETE OR TRUNCATE ON banking.legal_hold FOR EACH STATEMENT EXECUTE FUNCTION banking.reject_audit_log_mutation();
CREATE TABLE banking.audit_archive_checkpoint (
 archive_id UUID PRIMARY KEY, after_audit_id BIGINT NOT NULL CHECK(after_audit_id>=0),
 through_audit_id BIGINT NOT NULL UNIQUE CHECK(through_audit_id>after_audit_id),
 through_record_hash CHAR(64) NOT NULL CHECK(through_record_hash ~ '^[0-9a-f]{64}$'),
 row_count INT NOT NULL CHECK(row_count BETWEEN 1 AND 1000),
 file_hash CHAR(64) NOT NULL CHECK(file_hash ~ '^[0-9a-f]{64}$'),
 manifest_json TEXT NOT NULL CHECK(octet_length(manifest_json)<=8192),
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER trg_archive_checkpoint_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON banking.audit_archive_checkpoint FOR EACH STATEMENT EXECUTE FUNCTION banking.reject_audit_log_mutation();
ALTER TABLE banking.admin_idempotency_record DROP CONSTRAINT ck_admin_idempotency_operation;
ALTER TABLE banking.admin_idempotency_record ADD CONSTRAINT ck_admin_idempotency_operation CHECK(operation IN ('CREATE_LIMIT_PROPOSAL','CREATE_ROLE_PROPOSAL','CREATE_RETENTION_HOLD_PROPOSAL','DECIDE_APPROVAL'));
DO $$ BEGIN IF EXISTS(SELECT FROM pg_roles WHERE rolname='banking_app') THEN
 GRANT SELECT ON banking.retention_policy,banking.legal_hold,banking.audit_archive_checkpoint TO banking_app;
 GRANT INSERT ON banking.legal_hold,banking.audit_archive_checkpoint TO banking_app;
 GRANT UPDATE(status,version,last_approval_id,released_by,released_at) ON banking.legal_hold TO banking_app;
END IF; END $$;

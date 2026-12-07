-- DEC-GOLIVE-002: SRS Auditor scope is masked exact-ID, single bank, no PII write.
INSERT INTO banking.role_permission(role_id,permission_id)
SELECT r.role_id,p.permission_id FROM banking.role r CROSS JOIN banking.permission p
WHERE r.role_code='AUDITOR' AND p.permission_code='CUSTOMER_READ'
ON CONFLICT DO NOTHING;
CREATE INDEX ix_app_user_staff_directory ON banking.app_user(user_id)
WHERE user_type='STAFF' AND status='ACTIVE';

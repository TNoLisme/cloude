# Schema PostgreSQL hiện hành

> Sinh từ source main `9c52b055`, ngày 12/12/2026. Nguồn: V1–V40; snapshot catalog PostgreSQL 16 tại evidence/schema.json.
> Tái tạo: `python3 digitalbanking-docs/reconciliation/generate_inventories.py`; kiểm tra: thêm `--check`.

**37 bảng nghiệp vụ/hỗ trợ, 5 view** trong schema `banking`. Không tính `flyway_schema_history`. Snapshot được dựng bằng SQL theo thứ tự version trên DB disposable; không lấy schema thiết kế cũ hoặc candidate SQL ngoài migration path.

## Migration

| Version | Source | SHA-256 |
|---|---|---|
| 1 | [V1__init_schema.sql](../../digitalbanking-backend/src/main/resources/db/migration/V1__init_schema.sql) | 9e8f7acb2c6e9fca17541801bb96ee479937dc4fd582679b02fefb2b1aada484 |
| 2 | [V2__create_identity_and_rbac_tables.sql](../../digitalbanking-backend/src/main/resources/db/migration/V2__create_identity_and_rbac_tables.sql) | 3ba0c141a10c44279e01f689ac2ffcf34dd49956021bafcc8c8b79d0650c8fe2 |
| 3 | [V3__add_fido_verification_material.sql](../../digitalbanking-backend/src/main/resources/db/migration/V3__add_fido_verification_material.sql) | f9aea5f7c5e95831be261983ea8d8786bc9cdfef8e879500b78adb099ef481e9 |
| 4 | [V4__add_role_assignment_version.sql](../../digitalbanking-backend/src/main/resources/db/migration/V4__add_role_assignment_version.sql) | d714b2ef11c005afa2d3bdd195752316b6c174a8ae43ba0d34f821e09a0afe33 |
| 5 | [V5__create_customer_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V5__create_customer_table.sql) | f902b7eb1df6c4f3def1c4247eeaf5ff598cdedc123bbab996608e0d5c79b81e |
| 6 | [V6__create_approval_request_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V6__create_approval_request_table.sql) | 04ccec83198af819bb01c51bf4f627378aca1b9a6a2c459fc1a1b8a03089f76b |
| 7 | [V7__create_admin_idempotency_record_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V7__create_admin_idempotency_record_table.sql) | 23993a1f2e611236fb8dcac0a046030a1f2dc89a62edae8229954254d626a696 |
| 8 | [V8__create_account_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V8__create_account_table.sql) | 6b397b7c4ba218b534e379dbd54626dcca3e642c761a4241086772b3a0e5885a |
| 9 | [V9__create_limit_config_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V9__create_limit_config_table.sql) | 78703370eb31547a561decb12a8e9153ceed0e7b67b2226460a4cb67114e8e0d |
| 10 | [V10__create_audit_log_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V10__create_audit_log_table.sql) | f641d8e81ef4dc46f578cf26128c81812d59075a6af36e2335acdb15b5fb8879 |
| 11 | [V11__create_admin_approval_attempt_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V11__create_admin_approval_attempt_table.sql) | 8094b2f3e1de61a72e89732669794f5d07c7e86fcaab555a76fd846dfba3f947 |
| 12 | [V12__create_limit_usage_and_runtime_grants.sql](../../digitalbanking-backend/src/main/resources/db/migration/V12__create_limit_usage_and_runtime_grants.sql) | 2e738c88855e31cb3d10972f0c1046503e83a46ee083fbc629236ba048b55762 |
| 13 | [V13__create_transfer_and_idempotency.sql](../../digitalbanking-backend/src/main/resources/db/migration/V13__create_transfer_and_idempotency.sql) | bf9dc807ab74b57b2a2286821ac78d1239c8206a30c1279ae46eb55864cba5a3 |
| 14 | [V14__create_ledger_entry.sql](../../digitalbanking-backend/src/main/resources/db/migration/V14__create_ledger_entry.sql) | d643d1f223072b20db55b5c1f7261a3685dd7dc319df8c882fbca69d951f53fb |
| 15 | [V15__create_fraud_tables.sql](../../digitalbanking-backend/src/main/resources/db/migration/V15__create_fraud_tables.sql) | acc4073cf2470364d7a1182085a9ebc8d0c7c7dc8d2c04d1f3d6a8a3452c2a52 |
| 16 | [V16__create_notification_table.sql](../../digitalbanking-backend/src/main/resources/db/migration/V16__create_notification_table.sql) | 2078001f3f10accb7cb23da8a6cd3ca1f575f908c810de247d8c79ae009b529a |
| 17 | [V17__bridge_audit_canonical_payload.sql](../../digitalbanking-backend/src/main/resources/db/migration/V17__bridge_audit_canonical_payload.sql) | 72ea87fe61ad99b7543f211fbab20519ddbbb231843e940668d1de0ddc83efb3 |
| 18 | [V18__restrict_approval_update_privileges.sql](../../digitalbanking-backend/src/main/resources/db/migration/V18__restrict_approval_update_privileges.sql) | 6cc88d9863aede2783b89e51f501c548c6f8ac66c7a9cb7e95a49854fc951c75 |
| 19 | [V19__reject_non_finite_limit_amounts.sql](../../digitalbanking-backend/src/main/resources/db/migration/V19__reject_non_finite_limit_amounts.sql) | 37027a4f88bb186eb5e3de97573ba5fbacdd2b12945e06d65b6942810fa1e0b3 |
| 20 | [V20__create_limit_transfer_evidence.sql](../../digitalbanking-backend/src/main/resources/db/migration/V20__create_limit_transfer_evidence.sql) | 94d44d1fb89390705b167c9f5a85624cd687bffd10ee42865c4d52828f73323a |
| 21 | [V21__integrate_transfer_fraud.sql](../../digitalbanking-backend/src/main/resources/db/migration/V21__integrate_transfer_fraud.sql) | 3055b5789fdc8fe733bde6e0c1773f22935cdedd589d901a572c071e0fe57899 |
| 22 | [V22__fence_otp_resend.sql](../../digitalbanking-backend/src/main/resources/db/migration/V22__fence_otp_resend.sql) | d000f7f65c88ed1904d0d6b3de82f055978a31f23029872b0df2a306d079a45b |
| 23 | [V23__identity_role_read_lock.sql](../../digitalbanking-backend/src/main/resources/db/migration/V23__identity_role_read_lock.sql) | e5ef5fbeed6e19e7300543cb2d1bfcba24283feea4505bd9521d4a4081c80dc4 |
| 24 | [V24__transfer_recovery_evidence.sql](../../digitalbanking-backend/src/main/resources/db/migration/V24__transfer_recovery_evidence.sql) | 77375cb14874e0cee9cf993ee4de22005eee4eba589f1615abe092e92a178da5 |
| 25 | [V25__api_read_projections.sql](../../digitalbanking-backend/src/main/resources/db/migration/V25__api_read_projections.sql) | 4513c2477943b375f1d677420064b4b361f56956789139f0505033effa90bd71 |
| 26 | [V26__recipient_lookup_quota.sql](../../digitalbanking-backend/src/main/resources/db/migration/V26__recipient_lookup_quota.sql) | 5e5a0c1298de0b52508e9b87c256508c09ca77f419b2c9eb10bfc59fe47cc23e |
| 27 | [V27__raise_default_large_value_fraud_threshold.sql](../../digitalbanking-backend/src/main/resources/db/migration/V27__raise_default_large_value_fraud_threshold.sql) | 8602d95e95850c10f87fe7913893b742336989d1968015c869d01ec4b66dde20 |
| 28 | [V28__provision_default_customer_limits.sql](../../digitalbanking-backend/src/main/resources/db/migration/V28__provision_default_customer_limits.sql) | 8b1402770c39f208c0cbe248f93339c6c89be02289a74e254f2afe02ebe8889e |
| 29 | [V29__trusted_credential_enrollment.sql](../../digitalbanking-backend/src/main/resources/db/migration/V29__trusted_credential_enrollment.sql) | 9ed40cffd56b2b92018bd39155f060035d433af87566922b8895164410eedaac |
| 30 | [V30__retention_and_legal_hold.sql](../../digitalbanking-backend/src/main/resources/db/migration/V30__retention_and_legal_hold.sql) | 119a8931969acd2704475b142df003e0e587815546d0d70939eadb57cfa72c48 |
| 31 | [V31__auditor_masked_customer_read.sql](../../digitalbanking-backend/src/main/resources/db/migration/V31__auditor_masked_customer_read.sql) | 487c937934a1cb4968083e220d59e8d048df5945024dcfe1956969aaa506ed95 |
| 32 | [V32__protect_optional_customer_national_id.sql](../../digitalbanking-backend/src/main/resources/db/migration/V32__protect_optional_customer_national_id.sql) | 4f7feea3e231bc2dcb8c64594e5c622c9ff7bbd83eb2268f8367d2e8de31c103 |
| 33 | [V33__account_status_approval.sql](../../digitalbanking-backend/src/main/resources/db/migration/V33__account_status_approval.sql) | 098e3020711d903a51187abaa334a8f8d10c8c2d2058a6fa26a800c1b30b8f50 |
| 34 | [V34__create_advisory_config.sql](../../digitalbanking-backend/src/main/resources/db/migration/V34__create_advisory_config.sql) | dfff2909c499f20d18b32367be94b5728f13cfb1432e3f1568adf8cc0a923cef |
| 35 | [V35__advisory_completed_activity_indexes.sql](../../digitalbanking-backend/src/main/resources/db/migration/V35__advisory_completed_activity_indexes.sql) | 9f0fc7bf467d14a3f11c4d688cf9e2aa7de649f478347ae12a53c8856e72610d |
| 36 | [V36__transfer_purpose_category.sql](../../digitalbanking-backend/src/main/resources/db/migration/V36__transfer_purpose_category.sql) | 1eef94dccf9da0035844050f129d568dc72f9ae1943f02fb5af01a331995aa24 |
| 37 | [V37__version_advisory_rule_policy.sql](../../digitalbanking-backend/src/main/resources/db/migration/V37__version_advisory_rule_policy.sql) | 75f5737fe530c48eada448eb059b874d6f0b80d083342dfbef1751a2374aa3f8 |
| 38 | [V38__create_advisory_assessment_trace.sql](../../digitalbanking-backend/src/main/resources/db/migration/V38__create_advisory_assessment_trace.sql) | d215b0f0097ea4ab0a1d8db3703867580f5c9eac7874a8d921cae9f278cac01d |
| 39 | [V39__transfer_advisory_reference.sql](../../digitalbanking-backend/src/main/resources/db/migration/V39__transfer_advisory_reference.sql) | de6f213595aaa55c3b7e04c4282f2d58ccf663faa6f00c513991adf0bf42ebfd |
| 40 | [V40__advisory_dual_thresholds.sql](../../digitalbanking-backend/src/main/resources/db/migration/V40__advisory_dual_thresholds.sql) | c3f9e4e54407d91444d8a8f2c7cbb5e739034f51c682001b515e8747844e33e5 |

## account

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| account_id | bigint | NO | — |
| customer_id | bigint | NO | — |
| account_no_enc | bytea | NO | — |
| account_no_hash | character(64) | NO | — |
| account_no_last4 | character(4) | NO | — |
| currency | character(3) | NO | `'VND'::bpchar` |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| available_balance | numeric(19,2) | NO | `0` |
| ledger_balance | numeric(19,2) | NO | `0` |
| closed_at | timestamp with time zone | YES | — |
| created_at | timestamp with time zone | NO | `now()` |
| updated_at | timestamp with time zone | NO | `now()` |
| status_version | bigint | NO | `0` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| account_pkey | p | `PRIMARY KEY (account_id)` |
| ck_account_available_balance_non_negative | c | `CHECK ((available_balance >= (0)::numeric))` |
| ck_account_balance_within_ledger | c | `CHECK ((available_balance <= ledger_balance))` |
| ck_account_closed_at_required | c | `CHECK ((((status)::text <> 'CLOSED'::text) OR (closed_at IS NOT NULL)))` |
| ck_account_currency | c | `CHECK ((currency = 'VND'::bpchar))` |
| ck_account_ledger_balance_non_negative | c | `CHECK ((ledger_balance >= (0)::numeric))` |
| ck_account_no_hash_hex | c | `CHECK ((account_no_hash ~ '^[0-9a-f]{64}$'::text))` |
| ck_account_no_last4_digits | c | `CHECK ((account_no_last4 ~ '^[0-9]{4}$'::text))` |
| ck_account_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'LOCKED'::character varying, 'CLOSED'::character varying])::text[])))` |
| ck_account_status_version | c | `CHECK ((status_version >= 0))` |
| fk_account_customer | f | `FOREIGN KEY (customer_id) REFERENCES banking.customer(customer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| uq_account_no_hash | u | `UNIQUE (account_no_hash)` |

| Index | Định nghĩa |
|---|---|
| account_pkey | `CREATE UNIQUE INDEX account_pkey ON banking.account USING btree (account_id)` |
| ix_account_customer | `CREATE INDEX ix_account_customer ON banking.account USING btree (customer_id)` |
| ix_account_status | `CREATE INDEX ix_account_status ON banking.account USING btree (status)` |
| uq_account_no_hash | `CREATE UNIQUE INDEX uq_account_no_hash ON banking.account USING btree (account_no_hash)` |

## account_history_participant (view)

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| account_id | bigint | YES | — |
| customer_id | bigint | YES | — |
| account_no_last4 | character(4) | YES | — |

```sql
SELECT account_id,
    customer_id,
    account_no_last4
   FROM banking.account;
```

## account_transfer_movement

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| transfer_id | bigint | NO | — |
| source_account_id | bigint | NO | — |
| destination_account_id | bigint | NO | — |
| amount | numeric(19,2) | NO | — |
| currency | character(3) | NO | — |
| source_available_after | numeric(19,2) | NO | — |
| destination_available_after | numeric(19,2) | NO | — |
| source_ledger_after | numeric(19,2) | NO | — |
| destination_ledger_after | numeric(19,2) | NO | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| account_transfer_movement_amount_check | c | `CHECK (((amount > (0)::numeric) AND (amount <> 'NaN'::numeric)))` |
| account_transfer_movement_check | c | `CHECK ((source_account_id <> destination_account_id))` |
| account_transfer_movement_check1 | c | `CHECK ((((source_available_after >= (0)::numeric) AND (source_available_after <= source_ledger_after)) AND (source_ledger_after <> 'NaN'::numeric)))` |
| account_transfer_movement_check2 | c | `CHECK ((((destination_available_after >= (0)::numeric) AND (destination_available_after <= destination_ledger_after)) AND (destination_ledger_after <> 'NaN'::numeric)))` |
| account_transfer_movement_currency_check | c | `CHECK ((currency = 'VND'::bpchar))` |
| account_transfer_movement_destination_account_id_fkey | f | `FOREIGN KEY (destination_account_id) REFERENCES banking.account(account_id)` |
| account_transfer_movement_pkey | p | `PRIMARY KEY (transfer_id)` |
| account_transfer_movement_source_account_id_fkey | f | `FOREIGN KEY (source_account_id) REFERENCES banking.account(account_id)` |
| account_transfer_movement_transfer_id_fkey | f | `FOREIGN KEY (transfer_id) REFERENCES banking.transfer(transfer_id)` |

| Index | Định nghĩa |
|---|---|
| account_transfer_movement_pkey | `CREATE UNIQUE INDEX account_transfer_movement_pkey ON banking.account_transfer_movement USING btree (transfer_id)` |

## admin_approval_attempt

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| attempt_id | bigint | NO | — |
| approval_id | bigint | NO | — |
| request_type | character varying(32) | NO | — |
| actor_user_id | bigint | NO | — |
| outcome | character varying(32) | NO | — |
| error_code | character varying(64) | NO | — |
| correlation_id | character varying(64) | NO | — |
| request_id | character varying(64) | YES | — |
| attempted_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| admin_approval_attempt_pkey | p | `PRIMARY KEY (attempt_id)` |
| ck_admin_attempt_correlation_id | c | `CHECK (((length((correlation_id)::text) >= 1) AND (length((correlation_id)::text) <= 64)))` |
| ck_admin_attempt_error_code | c | `CHECK (((length((error_code)::text) >= 1) AND (length((error_code)::text) <= 64)))` |
| ck_admin_attempt_outcome | c | `CHECK (((outcome)::text = ANY ((ARRAY['PROVIDER_FAILURE'::character varying, 'VERSION_CONFLICT'::character varying, 'AUDIT_FAILURE'::character varying, 'STEP_UP_FAILURE'::character varying, 'TECHNICAL_FAILURE'::character varying])::text[])))` |
| ck_admin_attempt_request_id | c | `CHECK (((request_id IS NULL) OR (length((request_id)::text) <= 64)))` |
| ck_admin_attempt_request_type | c | `CHECK (((request_type)::text = ANY ((ARRAY['LIMIT_CHANGE'::character varying, 'ROLE_CHANGE'::character varying, 'RETENTION_HOLD'::character varying, 'ACCOUNT_STATUS_CHANGE'::character varying])::text[])))` |
| fk_admin_attempt_actor | f | `FOREIGN KEY (actor_user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_admin_attempt_approval | f | `FOREIGN KEY (approval_id) REFERENCES banking.approval_request(approval_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |

| Index | Định nghĩa |
|---|---|
| admin_approval_attempt_pkey | `CREATE UNIQUE INDEX admin_approval_attempt_pkey ON banking.admin_approval_attempt USING btree (attempt_id)` |
| ix_admin_attempt_approval | `CREATE INDEX ix_admin_attempt_approval ON banking.admin_approval_attempt USING btree (approval_id, attempted_at)` |
| ix_admin_attempt_attempted | `CREATE INDEX ix_admin_attempt_attempted ON banking.admin_approval_attempt USING btree (attempted_at)` |

## admin_idempotency_record

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| record_id | bigint | NO | — |
| idempotency_key | character varying(255) | NO | — |
| actor_id | bigint | NO | — |
| operation | character varying(32) | NO | — |
| scope_key | character varying(64) | NO | `''::character varying` |
| request_hash | character(64) | NO | — |
| status | character varying(16) | NO | `'RECEIVED'::character varying` |
| response_status | smallint | YES | — |
| response_body | jsonb | YES | — |
| approval_id | bigint | YES | — |
| created_at | timestamp with time zone | NO | `now()` |
| completed_at | timestamp with time zone | YES | — |
| expires_at | timestamp with time zone | NO | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| admin_idempotency_record_pkey | p | `PRIMARY KEY (record_id)` |
| ck_admin_idempotency_decision_scope | c | `CHECK ((((operation)::text <> 'DECIDE_APPROVAL'::text) OR (approval_id IS NOT NULL)))` |
| ck_admin_idempotency_expiry | c | `CHECK ((expires_at > created_at))` |
| ck_admin_idempotency_key_len | c | `CHECK (((length((idempotency_key)::text) >= 1) AND (length((idempotency_key)::text) <= 255)))` |
| ck_admin_idempotency_operation | c | `CHECK (((operation)::text = ANY ((ARRAY['CREATE_LIMIT_PROPOSAL'::character varying, 'CREATE_ROLE_PROPOSAL'::character varying, 'CREATE_RETENTION_HOLD_PROPOSAL'::character varying, 'CREATE_ACCOUNT_STATUS_PROPOSAL'::character varying, 'DECIDE_APPROVAL'::character varying])::text[])))` |
| ck_admin_idempotency_received_fields | c | `CHECK ((((status)::text <> 'RECEIVED'::text) OR ((completed_at IS NULL) AND (response_status IS NULL) AND (response_body IS NULL))))` |
| ck_admin_idempotency_request_hash | c | `CHECK ((request_hash ~ '^[0-9a-f]{64}$'::text))` |
| ck_admin_idempotency_response_status | c | `CHECK (((response_status IS NULL) OR ((response_status >= 100) AND (response_status <= 599))))` |
| ck_admin_idempotency_scope_len | c | `CHECK ((length((scope_key)::text) <= 64))` |
| ck_admin_idempotency_status | c | `CHECK (((status)::text = ANY ((ARRAY['RECEIVED'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying])::text[])))` |
| ck_admin_idempotency_terminal_fields | c | `CHECK ((((status)::text <> ALL ((ARRAY['COMPLETED'::character varying, 'FAILED'::character varying])::text[])) OR ((completed_at IS NOT NULL) AND (response_status IS NOT NULL) AND (response_body IS NOT NULL))))` |
| fk_admin_idempotency_actor | f | `FOREIGN KEY (actor_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_admin_idempotency_approval | f | `FOREIGN KEY (approval_id) REFERENCES banking.approval_request(approval_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |

| Index | Định nghĩa |
|---|---|
| admin_idempotency_record_pkey | `CREATE UNIQUE INDEX admin_idempotency_record_pkey ON banking.admin_idempotency_record USING btree (record_id)` |
| ix_admin_idempotency_approval | `CREATE INDEX ix_admin_idempotency_approval ON banking.admin_idempotency_record USING btree (approval_id)` |
| ix_admin_idempotency_expires | `CREATE INDEX ix_admin_idempotency_expires ON banking.admin_idempotency_record USING btree (expires_at)` |
| ix_admin_idempotency_status | `CREATE INDEX ix_admin_idempotency_status ON banking.admin_idempotency_record USING btree (status)` |
| uq_admin_idempotency_scope | `CREATE UNIQUE INDEX uq_admin_idempotency_scope ON banking.admin_idempotency_record USING btree (actor_id, operation, scope_key, idempotency_key)` |

## advisory_assessment

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| assessment_id | bigint | NO | — |
| draft_id | character varying(64) | NO | — |
| evaluation_phase | character varying(16) | NO | — |
| customer_id | bigint | NO | — |
| actor_user_id | bigint | NO | — |
| source_account_id | bigint | NO | — |
| destination_account_id | bigint | YES | — |
| destination_same_customer | boolean | YES | — |
| amount | numeric(19,2) | NO | — |
| currency | character varying(3) | NO | — |
| purpose_category | character varying(32) | NO | — |
| purpose_self_declared | boolean | NO | `true` |
| feature_version | character varying(32) | NO | — |
| feature_snapshot | jsonb | NO | — |
| rule_status | character varying(32) | NO | — |
| rule_reasons | jsonb | NO | — |
| rule_policy_version | integer | YES | — |
| rule_policy_snapshot | jsonb | YES | — |
| classifier_status | character varying(24) | NO | — |
| classifier_model | character varying(128) | YES | — |
| prompt_version | character varying(32) | YES | — |
| classifier_config_version | integer | YES | — |
| classifier_threshold | numeric(4,3) | YES | — |
| classifier_http_status | integer | YES | — |
| classifier_score | numeric(6,4) | YES | — |
| rule_duration_ms | integer | NO | — |
| classifier_duration_ms | integer | YES | — |
| total_duration_ms | integer | NO | — |
| final_status | character varying(32) | NO | — |
| contributing_sources | jsonb | NO | — |
| correlation_id | character varying(64) | NO | — |
| request_id | character varying(64) | YES | — |
| assessed_at | timestamp with time zone | NO | `clock_timestamp()` |
| transfer_id | bigint | YES | — |
| transfer_reference | character varying(32) | YES | — |
| warning_level | character varying(16) | YES | — |
| decision_source | character varying(16) | YES | — |
| classifier_red_threshold | numeric(4,3) | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| advisory_assessment_actor_user_id_fkey | f | `FOREIGN KEY (actor_user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| advisory_assessment_amount_check | c | `CHECK ((amount > (0)::numeric))` |
| advisory_assessment_classifier_duration_ms_check | c | `CHECK (((classifier_duration_ms IS NULL) OR (classifier_duration_ms >= 0)))` |
| advisory_assessment_currency_check | c | `CHECK (((currency)::text = 'VND'::text))` |
| advisory_assessment_customer_id_fkey | f | `FOREIGN KEY (customer_id) REFERENCES banking.customer(customer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| advisory_assessment_destination_account_id_fkey | f | `FOREIGN KEY (destination_account_id) REFERENCES banking.account(account_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| advisory_assessment_pkey | p | `PRIMARY KEY (assessment_id)` |
| advisory_assessment_rule_duration_ms_check | c | `CHECK ((rule_duration_ms >= 0))` |
| advisory_assessment_source_account_id_fkey | f | `FOREIGN KEY (source_account_id) REFERENCES banking.account(account_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| advisory_assessment_total_duration_ms_check | c | `CHECK ((total_duration_ms >= 0))` |
| advisory_assessment_transfer_id_fkey | f | `FOREIGN KEY (transfer_id) REFERENCES banking.transfer(transfer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| ck_advisory_classifier_status | c | `CHECK (((classifier_status)::text = ANY ((ARRAY['DISABLED'::character varying, 'SKIPPED'::character varying, 'SUCCESS'::character varying, 'TIMEOUT'::character varying, 'HTTP_ERROR'::character varying, 'INVALID_RESPONSE'::character varying])::text[])))` |
| ck_advisory_decision_source | c | `CHECK (((decision_source IS NULL) OR ((decision_source)::text = ANY ((ARRAY['PROVIDER'::character varying, 'RULE'::character varying, 'NONE'::character varying])::text[]))))` |
| ck_advisory_eval_phase | c | `CHECK (((evaluation_phase)::text = ANY ((ARRAY['RULE_ONLY'::character varying, 'COMBINED'::character varying])::text[])))` |
| ck_advisory_final_status | c | `CHECK (((final_status)::text = ANY ((ARRAY['WARNING'::character varying, 'NO_WARNING'::character varying, 'INSUFFICIENT_HISTORY'::character varying, 'UNAVAILABLE'::character varying])::text[])))` |
| ck_advisory_red_threshold_range | c | `CHECK (((classifier_red_threshold IS NULL) OR ((classifier_red_threshold > (0)::numeric) AND (classifier_red_threshold <= (1)::numeric))))` |
| ck_advisory_rule_status | c | `CHECK (((rule_status)::text = ANY ((ARRAY['WARNING'::character varying, 'NO_WARNING'::character varying, 'INSUFFICIENT_HISTORY'::character varying, 'UNAVAILABLE'::character varying])::text[])))` |
| ck_advisory_score_only_on_success | c | `CHECK (((((classifier_status)::text = 'SUCCESS'::text) AND (classifier_score IS NOT NULL) AND (classifier_score >= (0)::numeric) AND (classifier_score <= (1)::numeric)) OR (((classifier_status)::text <> 'SUCCESS'::text) AND (classifier_score IS NULL))))` |
| ck_advisory_warning_level | c | `CHECK (((warning_level IS NULL) OR ((warning_level)::text = ANY ((ARRAY['NONE'::character varying, 'YELLOW'::character varying, 'RED'::character varying])::text[]))))` |

| Index | Định nghĩa |
|---|---|
| advisory_assessment_pkey | `CREATE UNIQUE INDEX advisory_assessment_pkey ON banking.advisory_assessment USING btree (assessment_id)` |
| ix_advisory_assessment_assessed_at | `CREATE INDEX ix_advisory_assessment_assessed_at ON banking.advisory_assessment USING btree (assessed_at DESC, assessment_id DESC)` |
| ix_advisory_assessment_correlation | `CREATE INDEX ix_advisory_assessment_correlation ON banking.advisory_assessment USING btree (correlation_id)` |
| ix_advisory_assessment_customer_draft | `CREATE INDEX ix_advisory_assessment_customer_draft ON banking.advisory_assessment USING btree (customer_id, draft_id, assessed_at)` |
| ix_advisory_assessment_status | `CREATE INDEX ix_advisory_assessment_status ON banking.advisory_assessment USING btree (final_status, classifier_status, assessed_at DESC)` |
| ix_advisory_assessment_transfer_ref | `CREATE INDEX ix_advisory_assessment_transfer_ref ON banking.advisory_assessment USING btree (transfer_reference) WHERE (transfer_reference IS NOT NULL)` |

## advisory_config

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| config_code | character varying(32) | NO | — |
| version | integer | NO | — |
| score_threshold | numeric(4,3) | NO | — |
| enabled | boolean | NO | `true` |
| effective_from | timestamp with time zone | NO | — |
| effective_to | timestamp with time zone | YES | — |
| created_by | bigint | NO | — |
| approved_by | bigint | YES | — |
| created_at | timestamp with time zone | NO | `clock_timestamp()` |
| updated_at | timestamp with time zone | NO | `clock_timestamp()` |
| red_score_threshold | numeric(4,3) | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| advisory_config_pkey | p | `PRIMARY KEY (config_code, version)` |
| advisory_config_version_check | c | `CHECK ((version > 0))` |
| ck_advisory_dual_threshold_range | c | `CHECK (((red_score_threshold IS NULL) OR ((red_score_threshold > score_threshold) AND (red_score_threshold <= (1)::numeric))))` |
| ck_advisory_effective_interval | c | `CHECK (((effective_to IS NULL) OR (effective_to > effective_from)))` |
| ck_advisory_threshold_range | c | `CHECK (((score_threshold >= (0)::numeric) AND (score_threshold <= (1)::numeric)))` |
| fk_advisory_config_approved_by | f | `FOREIGN KEY (approved_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_advisory_config_created_by | f | `FOREIGN KEY (created_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |

| Index | Định nghĩa |
|---|---|
| advisory_config_pkey | `CREATE UNIQUE INDEX advisory_config_pkey ON banking.advisory_config USING btree (config_code, version)` |
| uq_advisory_config_active | `CREATE UNIQUE INDEX uq_advisory_config_active ON banking.advisory_config USING btree (config_code) WHERE (enabled AND (effective_to IS NULL))` |

## advisory_rule_config

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| version | integer | NO | — |
| amount_multiplier | numeric(8,3) | NO | — |
| minimum_history | integer | NO | — |
| recipient_count_threshold | integer | NO | — |
| burst_minimum_count | integer | NO | — |
| recipient_window_seconds | integer | NO | `86400` |
| burst_window_seconds | integer | NO | `600` |
| enabled | boolean | NO | `true` |
| effective_from | timestamp with time zone | NO | — |
| effective_to | timestamp with time zone | YES | — |
| created_by | bigint | NO | — |
| approved_by | bigint | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| advisory_rule_config_amount_multiplier_check | c | `CHECK (((amount_multiplier > (1)::numeric) AND (amount_multiplier < (10000)::numeric)))` |
| advisory_rule_config_approved_by_fkey | f | `FOREIGN KEY (approved_by) REFERENCES banking.app_user(user_id)` |
| advisory_rule_config_burst_minimum_count_check | c | `CHECK ((burst_minimum_count >= 2))` |
| advisory_rule_config_burst_window_seconds_check | c | `CHECK ((burst_window_seconds = 600))` |
| advisory_rule_config_check | c | `CHECK (((effective_to IS NULL) OR (effective_to > effective_from)))` |
| advisory_rule_config_created_by_fkey | f | `FOREIGN KEY (created_by) REFERENCES banking.app_user(user_id)` |
| advisory_rule_config_minimum_history_check | c | `CHECK ((minimum_history > 0))` |
| advisory_rule_config_pkey | p | `PRIMARY KEY (version)` |
| advisory_rule_config_recipient_count_threshold_check | c | `CHECK ((recipient_count_threshold >= 2))` |
| advisory_rule_config_recipient_window_seconds_check | c | `CHECK ((recipient_window_seconds = 86400))` |
| advisory_rule_config_version_check | c | `CHECK ((version > 0))` |

| Index | Định nghĩa |
|---|---|
| advisory_rule_config_pkey | `CREATE UNIQUE INDEX advisory_rule_config_pkey ON banking.advisory_rule_config USING btree (version)` |
| uq_advisory_rule_config_open | `CREATE UNIQUE INDEX uq_advisory_rule_config_open ON banking.advisory_rule_config USING btree ((true)) WHERE (enabled AND (effective_to IS NULL))` |

## app_user

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| user_id | bigint | NO | — |
| username | character varying(64) | NO | — |
| password_hash | character varying(255) | NO | — |
| user_type | character varying(16) | NO | — |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| failed_attempt_count | smallint | NO | `0` |
| locked_until | timestamp with time zone | YES | — |
| last_failed_at | timestamp with time zone | YES | — |
| last_login_at | timestamp with time zone | YES | — |
| password_changed_at | timestamp with time zone | NO | `now()` |
| created_at | timestamp with time zone | NO | `now()` |
| updated_at | timestamp with time zone | NO | `now()` |
| role_assignment_version | bigint | NO | `0` |
| webauthn_user_handle | character varying(86) | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| app_user_pkey | p | `PRIMARY KEY (user_id)` |
| app_user_webauthn_user_handle_key | u | `UNIQUE (webauthn_user_handle)` |
| ck_app_user_failed_attempt_count | c | `CHECK ((failed_attempt_count >= 0))` |
| ck_app_user_role_assignment_version | c | `CHECK ((role_assignment_version >= 0))` |
| ck_app_user_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'LOCKED'::character varying, 'DISABLED'::character varying])::text[])))` |
| ck_app_user_user_type | c | `CHECK (((user_type)::text = ANY ((ARRAY['CUSTOMER'::character varying, 'STAFF'::character varying])::text[])))` |
| ck_app_user_username_len | c | `CHECK (((length((username)::text) >= 1) AND (length((username)::text) <= 64)))` |
| uq_app_user_username | u | `UNIQUE (username)` |

| Index | Định nghĩa |
|---|---|
| app_user_pkey | `CREATE UNIQUE INDEX app_user_pkey ON banking.app_user USING btree (user_id)` |
| app_user_webauthn_user_handle_key | `CREATE UNIQUE INDEX app_user_webauthn_user_handle_key ON banking.app_user USING btree (webauthn_user_handle)` |
| ix_app_user_locked_until | `CREATE INDEX ix_app_user_locked_until ON banking.app_user USING btree (locked_until) WHERE (locked_until IS NOT NULL)` |
| ix_app_user_staff_directory | `CREATE INDEX ix_app_user_staff_directory ON banking.app_user USING btree (user_id) WHERE (((user_type)::text = 'STAFF'::text) AND ((status)::text = 'ACTIVE'::text))` |
| ix_app_user_status | `CREATE INDEX ix_app_user_status ON banking.app_user USING btree (status)` |
| uq_app_user_username | `CREATE UNIQUE INDEX uq_app_user_username ON banking.app_user USING btree (username)` |

## approval_request

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| approval_id | bigint | NO | — |
| request_type | character varying(32) | NO | — |
| target_type | character varying(32) | NO | — |
| target_id | character varying(64) | NO | — |
| payload | jsonb | NO | — |
| status | character varying(16) | NO | `'PENDING'::character varying` |
| maker_id | bigint | NO | — |
| checker_id | bigint | YES | — |
| decision_note | character varying(500) | YES | — |
| correlation_id | character varying(64) | NO | — |
| created_at | timestamp with time zone | NO | `now()` |
| decided_at | timestamp with time zone | YES | — |
| applied_at | timestamp with time zone | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| approval_request_pkey | p | `PRIMARY KEY (approval_id)` |
| ck_approval_applied_at | c | `CHECK ((((status)::text <> 'APPLIED'::text) OR (applied_at IS NOT NULL)))` |
| ck_approval_correlation_id | c | `CHECK (((length((correlation_id)::text) >= 1) AND (length((correlation_id)::text) <= 64)))` |
| ck_approval_decided_fields | c | `CHECK ((((status)::text <> ALL ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying, 'APPLIED'::character varying])::text[])) OR ((checker_id IS NOT NULL) AND (decided_at IS NOT NULL))))` |
| ck_approval_maker_checker | c | `CHECK (((checker_id IS NULL) OR (checker_id <> maker_id)))` |
| ck_approval_request_type | c | `CHECK (((request_type)::text = ANY ((ARRAY['LIMIT_CHANGE'::character varying, 'ROLE_CHANGE'::character varying, 'RETENTION_HOLD'::character varying, 'RETENTION_POLICY_CHANGE'::character varying, 'ACCOUNT_STATUS_CHANGE'::character varying])::text[])))` |
| ck_approval_status | c | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'APPLIED'::character varying, 'CANCELLED'::character varying])::text[])))` |
| ck_approval_target_id | c | `CHECK (((length((target_id)::text) >= 1) AND (length((target_id)::text) <= 64)))` |
| ck_approval_target_type | c | `CHECK (((target_type)::text = ANY ((ARRAY['CUSTOMER'::character varying, 'ACCOUNT'::character varying, 'APP_USER'::character varying, 'DATA_SCOPE'::character varying, 'RETENTION_POLICY'::character varying])::text[])))` |
| fk_approval_checker | f | `FOREIGN KEY (checker_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_approval_maker | f | `FOREIGN KEY (maker_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |

| Index | Định nghĩa |
|---|---|
| approval_request_pkey | `CREATE UNIQUE INDEX approval_request_pkey ON banking.approval_request USING btree (approval_id)` |
| ix_approval_checker | `CREATE INDEX ix_approval_checker ON banking.approval_request USING btree (checker_id)` |
| ix_approval_maker | `CREATE INDEX ix_approval_maker ON banking.approval_request USING btree (maker_id)` |
| ix_approval_status_time | `CREATE INDEX ix_approval_status_time ON banking.approval_request USING btree (status, created_at)` |
| ix_approval_target | `CREATE INDEX ix_approval_target ON banking.approval_request USING btree (target_type, target_id)` |
| ix_approval_type_status | `CREATE INDEX ix_approval_type_status ON banking.approval_request USING btree (request_type, status)` |

## audit_archive_checkpoint

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| archive_id | uuid | NO | — |
| after_audit_id | bigint | NO | — |
| through_audit_id | bigint | NO | — |
| through_record_hash | character(64) | NO | — |
| row_count | integer | NO | — |
| file_hash | character(64) | NO | — |
| manifest_json | text | NO | — |
| created_at | timestamp with time zone | NO | `clock_timestamp()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| audit_archive_checkpoint_after_audit_id_check | c | `CHECK ((after_audit_id >= 0))` |
| audit_archive_checkpoint_check | c | `CHECK ((through_audit_id > after_audit_id))` |
| audit_archive_checkpoint_file_hash_check | c | `CHECK ((file_hash ~ '^[0-9a-f]{64}$'::text))` |
| audit_archive_checkpoint_manifest_json_check | c | `CHECK ((octet_length(manifest_json) <= 8192))` |
| audit_archive_checkpoint_pkey | p | `PRIMARY KEY (archive_id)` |
| audit_archive_checkpoint_row_count_check | c | `CHECK (((row_count >= 1) AND (row_count <= 1000)))` |
| audit_archive_checkpoint_through_audit_id_key | u | `UNIQUE (through_audit_id)` |
| audit_archive_checkpoint_through_record_hash_check | c | `CHECK ((through_record_hash ~ '^[0-9a-f]{64}$'::text))` |

| Index | Định nghĩa |
|---|---|
| audit_archive_checkpoint_pkey | `CREATE UNIQUE INDEX audit_archive_checkpoint_pkey ON banking.audit_archive_checkpoint USING btree (archive_id)` |
| audit_archive_checkpoint_through_audit_id_key | `CREATE UNIQUE INDEX audit_archive_checkpoint_through_audit_id_key ON banking.audit_archive_checkpoint USING btree (through_audit_id)` |

## audit_log

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| audit_id | bigint | NO | — |
| occurred_at | timestamp with time zone | NO | — |
| recorded_at | timestamp with time zone | NO | `now()` |
| actor_type | character varying(8) | NO | — |
| actor_user_id | bigint | YES | — |
| actor_role | character varying(32) | NO | — |
| action | character varying(64) | NO | — |
| entity_type | character varying(32) | NO | — |
| entity_id | character varying(64) | NO | — |
| before_state | jsonb | YES | — |
| after_state | jsonb | YES | — |
| amount | numeric(19,2) | YES | — |
| currency | character(3) | YES | — |
| correlation_id | character varying(64) | NO | — |
| request_id | character varying(64) | YES | — |
| outcome | character varying(16) | NO | — |
| client_info_masked | jsonb | YES | — |
| prev_hash | character(64) | YES | — |
| record_hash | character(64) | NO | — |
| hash_version | smallint | NO | `1` |
| canonical_payload | jsonb | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| audit_log_pkey | p | `PRIMARY KEY (audit_id)` |
| ck_audit_action | c | `CHECK (((length((action)::text) >= 1) AND (length((action)::text) <= 64)))` |
| ck_audit_actor_role | c | `CHECK (((length((actor_role)::text) >= 1) AND (length((actor_role)::text) <= 32)))` |
| ck_audit_actor_type | c | `CHECK (((actor_type)::text = ANY ((ARRAY['USER'::character varying, 'SYSTEM'::character varying])::text[])))` |
| ck_audit_actor_user_required | c | `CHECK ((((actor_type)::text <> 'USER'::text) OR (actor_user_id IS NOT NULL)))` |
| ck_audit_amount_non_negative | c | `CHECK (((amount IS NULL) OR (amount >= (0)::numeric)))` |
| ck_audit_correlation_id | c | `CHECK (((length((correlation_id)::text) >= 1) AND (length((correlation_id)::text) <= 64)))` |
| ck_audit_entity_id | c | `CHECK (((length((entity_id)::text) >= 1) AND (length((entity_id)::text) <= 64)))` |
| ck_audit_entity_type | c | `CHECK (((length((entity_type)::text) >= 1) AND (length((entity_type)::text) <= 32)))` |
| ck_audit_hash_version_positive | c | `CHECK ((hash_version > 0))` |
| ck_audit_outcome | c | `CHECK (((outcome)::text = ANY ((ARRAY['SUCCESS'::character varying, 'FAILURE'::character varying, 'REJECTED'::character varying])::text[])))` |
| ck_audit_prev_hash_hex | c | `CHECK (((prev_hash IS NULL) OR (prev_hash ~ '^[0-9a-f]{64}$'::text)))` |
| ck_audit_record_hash_hex | c | `CHECK ((record_hash ~ '^[0-9a-f]{64}$'::text))` |
| fk_audit_actor_user | f | `FOREIGN KEY (actor_user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |

| Index | Định nghĩa |
|---|---|
| audit_log_pkey | `CREATE UNIQUE INDEX audit_log_pkey ON banking.audit_log USING btree (audit_id)` |
| ix_audit_action | `CREATE INDEX ix_audit_action ON banking.audit_log USING btree (action)` |
| ix_audit_actor | `CREATE INDEX ix_audit_actor ON banking.audit_log USING btree (actor_user_id)` |
| ix_audit_correlation | `CREATE INDEX ix_audit_correlation ON banking.audit_log USING btree (correlation_id)` |
| ix_audit_entity | `CREATE INDEX ix_audit_entity ON banking.audit_log USING btree (entity_type, entity_id)` |
| ix_audit_occurred | `CREATE INDEX ix_audit_occurred ON banking.audit_log USING btree (occurred_at)` |
| ix_audit_record_hash | `CREATE INDEX ix_audit_record_hash ON banking.audit_log USING btree (record_hash)` |
| uq_audit_record_hash | `CREATE UNIQUE INDEX uq_audit_record_hash ON banking.audit_log USING btree (record_hash)` |

## auth_attempt

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| attempt_id | bigint | NO | — |
| user_id | bigint | NO | — |
| attempt_type | character varying(16) | NO | — |
| outcome | character varying(16) | NO | — |
| reason_code | character varying(32) | YES | — |
| correlation_id | character varying(64) | NO | — |
| attempted_at | timestamp with time zone | NO | `now()` |
| client_info_masked | jsonb | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| auth_attempt_pkey | p | `PRIMARY KEY (attempt_id)` |
| ck_auth_attempt_outcome | c | `CHECK (((outcome)::text = ANY ((ARRAY['SUCCESS'::character varying, 'FAILURE'::character varying, 'LOCKED'::character varying])::text[])))` |
| ck_auth_attempt_type | c | `CHECK (((attempt_type)::text = ANY ((ARRAY['LOGIN'::character varying, 'PASSCODE'::character varying, 'FIDO'::character varying, 'OTP'::character varying, 'STEP_UP'::character varying])::text[])))` |
| fk_auth_attempt_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |

| Index | Định nghĩa |
|---|---|
| auth_attempt_pkey | `CREATE UNIQUE INDEX auth_attempt_pkey ON banking.auth_attempt USING btree (attempt_id)` |
| ix_auth_attempt_user_outcome_time | `CREATE INDEX ix_auth_attempt_user_outcome_time ON banking.auth_attempt USING btree (user_id, outcome, attempted_at DESC)` |
| ix_auth_attempt_user_time | `CREATE INDEX ix_auth_attempt_user_time ON banking.auth_attempt USING btree (user_id, attempted_at DESC)` |

## auth_challenge

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| challenge_id | bigint | NO | — |
| challenge_ref | uuid | NO | — |
| user_id | bigint | NO | — |
| device_id | bigint | YES | — |
| purpose | character varying(32) | NO | — |
| method | character varying(16) | NO | — |
| channel | character varying(16) | YES | — |
| otp_hash | character varying(255) | YES | — |
| fido_credential_id | character varying(255) | YES | — |
| request_hash | character(64) | YES | — |
| idempotency_key | character varying(255) | YES | — |
| status | character varying(16) | NO | `'CREATED'::character varying` |
| attempt_count | smallint | NO | `0` |
| max_attempts | smallint | NO | `5` |
| expires_at | timestamp with time zone | NO | — |
| created_at | timestamp with time zone | NO | `now()` |
| sent_at | timestamp with time zone | YES | — |
| verified_at | timestamp with time zone | YES | — |
| consumed_at | timestamp with time zone | YES | — |
| correlation_id | character varying(64) | NO | — |
| fido_nonce | character varying(86) | YES | — |
| resend_count | integer | NO | `0` |
| last_resend_at | timestamp with time zone | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| auth_challenge_pkey | p | `PRIMARY KEY (challenge_id)` |
| auth_challenge_resend_count_check | c | `CHECK ((resend_count >= 0))` |
| ck_auth_challenge_attempt_count | c | `CHECK ((attempt_count >= 0))` |
| ck_auth_challenge_attempts_within_max | c | `CHECK ((attempt_count <= max_attempts))` |
| ck_auth_challenge_channel | c | `CHECK (((channel)::text = ANY ((ARRAY['SMS'::character varying, 'EMAIL'::character varying, 'IN_APP'::character varying])::text[])))` |
| ck_auth_challenge_expires_after_created | c | `CHECK ((expires_at > created_at))` |
| ck_auth_challenge_fido_required | c | `CHECK ((((method)::text <> 'FIDO'::text) OR ((fido_credential_id IS NOT NULL) AND (device_id IS NOT NULL))))` |
| ck_auth_challenge_max_attempts | c | `CHECK ((max_attempts > 0))` |
| ck_auth_challenge_method | c | `CHECK (((method)::text = ANY ((ARRAY['OTP'::character varying, 'FIDO'::character varying, 'PASSCODE'::character varying])::text[])))` |
| ck_auth_challenge_otp_required | c | `CHECK ((((method)::text <> 'OTP'::text) OR ((otp_hash IS NOT NULL) AND (channel IS NOT NULL))))` |
| ck_auth_challenge_passcode_required | c | `CHECK ((((method)::text <> 'PASSCODE'::text) OR (device_id IS NOT NULL)))` |
| ck_auth_challenge_purpose | c | `CHECK (((purpose)::text = ANY ((ARRAY['LOGIN_NEW_DEVICE'::character varying, 'TRANSFER_STEP_UP'::character varying, 'SENSITIVE_ACTION'::character varying])::text[])))` |
| ck_auth_challenge_resend_time | c | `CHECK (((resend_count = 0) = (last_resend_at IS NULL)))` |
| ck_auth_challenge_status | c | `CHECK (((status)::text = ANY ((ARRAY['CREATED'::character varying, 'SENT'::character varying, 'VERIFIED'::character varying, 'LOCKED'::character varying, 'EXPIRED'::character varying, 'CANCELLED'::character varying])::text[])))` |
| ck_auth_challenge_stepup_binding | c | `CHECK ((((purpose)::text <> 'TRANSFER_STEP_UP'::text) OR ((request_hash IS NOT NULL) AND (idempotency_key IS NOT NULL))))` |
| fk_auth_challenge_device | f | `FOREIGN KEY (device_id) REFERENCES banking.device(device_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_auth_challenge_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| uq_auth_challenge_ref | u | `UNIQUE (challenge_ref)` |

| Index | Định nghĩa |
|---|---|
| auth_challenge_pkey | `CREATE UNIQUE INDEX auth_challenge_pkey ON banking.auth_challenge USING btree (challenge_id)` |
| ix_auth_challenge_expires | `CREATE INDEX ix_auth_challenge_expires ON banking.auth_challenge USING btree (expires_at)` |
| ix_auth_challenge_idempotency | `CREATE INDEX ix_auth_challenge_idempotency ON banking.auth_challenge USING btree (idempotency_key)` |
| ix_auth_challenge_user_status | `CREATE INDEX ix_auth_challenge_user_status ON banking.auth_challenge USING btree (user_id, status, expires_at)` |
| uq_auth_challenge_active_stepup | `CREATE UNIQUE INDEX uq_auth_challenge_active_stepup ON banking.auth_challenge USING btree (idempotency_key, request_hash) WHERE (((purpose)::text = 'TRANSFER_STEP_UP'::text) AND ((status)::text = ANY ((ARRAY['CREATED'::character varying, 'SENT'::character varying, 'VERIFIED'::character varying])::text[])) AND (consumed_at IS NULL))` |
| uq_auth_challenge_ref | `CREATE UNIQUE INDEX uq_auth_challenge_ref ON banking.auth_challenge USING btree (challenge_ref)` |

## customer

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| customer_id | bigint | NO | — |
| user_id | bigint | NO | — |
| full_name_enc | bytea | NO | — |
| phone_enc | bytea | YES | — |
| email_enc | bytea | YES | — |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| created_at | timestamp with time zone | NO | `now()` |
| updated_at | timestamp with time zone | NO | `now()` |
| transfer_sms_allowed | boolean | NO | `false` |
| national_id_enc | bytea | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_customer_national_id_ciphertext | c | `CHECK (((national_id_enc IS NULL) OR ((octet_length(national_id_enc) >= 40) AND (octet_length(national_id_enc) <= 256))))` |
| ck_customer_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'INACTIVE'::character varying])::text[])))` |
| customer_pkey | p | `PRIMARY KEY (customer_id)` |
| fk_customer_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| uq_customer_user_id | u | `UNIQUE (user_id)` |

| Index | Định nghĩa |
|---|---|
| customer_pkey | `CREATE UNIQUE INDEX customer_pkey ON banking.customer USING btree (customer_id)` |
| ix_customer_status | `CREATE INDEX ix_customer_status ON banking.customer USING btree (status)` |
| uq_customer_user_id | `CREATE UNIQUE INDEX uq_customer_user_id ON banking.customer USING btree (user_id)` |

## customer_activation_scope (view)

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| customer_id | bigint | YES | — |
| status | character varying(16) | YES | — |

```sql
SELECT customer_id,
    status
   FROM banking.customer;
```

## device

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| device_id | bigint | NO | — |
| device_ref | uuid | NO | — |
| user_id | bigint | NO | — |
| device_name | character varying(100) | NO | — |
| device_fingerprint_hash | character(64) | NO | — |
| fido_credential_id | character varying(255) | YES | — |
| passcode_hash | character varying(255) | YES | — |
| trusted | boolean | NO | `false` |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| trusted_at | timestamp with time zone | YES | — |
| last_seen_at | timestamp with time zone | YES | — |
| created_at | timestamp with time zone | NO | `now()` |
| updated_at | timestamp with time zone | NO | `now()` |
| fido_public_key_cose | text | YES | — |
| fido_user_handle | character varying(86) | YES | — |
| fido_sign_count | bigint | NO | `0` |
| trusted_until | timestamp with time zone | YES | `(clock_timestamp() + '30 days'::interval)` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_device_fido_sign_count | c | `CHECK (((fido_sign_count >= 0) AND (fido_sign_count <= '4294967295'::bigint)))` |
| ck_device_name_len | c | `CHECK (((length((device_name)::text) >= 1) AND (length((device_name)::text) <= 100)))` |
| ck_device_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'REVOKED'::character varying])::text[])))` |
| ck_device_trust_expiry | c | `CHECK (((NOT trusted) OR (trusted_until IS NOT NULL)))` |
| device_pkey | p | `PRIMARY KEY (device_id)` |
| fk_device_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| uq_device_ref | u | `UNIQUE (device_ref)` |

| Index | Định nghĩa |
|---|---|
| device_pkey | `CREATE UNIQUE INDEX device_pkey ON banking.device USING btree (device_id)` |
| ix_device_user_status | `CREATE INDEX ix_device_user_status ON banking.device USING btree (user_id, status)` |
| uq_device_fido | `CREATE UNIQUE INDEX uq_device_fido ON banking.device USING btree (fido_credential_id)` |
| uq_device_ref | `CREATE UNIQUE INDEX uq_device_ref ON banking.device USING btree (device_ref)` |
| uq_device_user_fingerprint | `CREATE UNIQUE INDEX uq_device_user_fingerprint ON banking.device USING btree (user_id, device_fingerprint_hash)` |

## device_registration

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| registration_id | uuid | NO | — |
| user_id | bigint | NO | — |
| session_id | bigint | NO | — |
| options_json | text | NO | — |
| device_name | character varying(100) | NO | — |
| created_at | timestamp with time zone | NO | `clock_timestamp()` |
| expires_at | timestamp with time zone | NO | `(clock_timestamp() + '00:02:00'::interval)` |
| consumed_at | timestamp with time zone | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| device_registration_device_name_check | c | `CHECK (((length(btrim((device_name)::text)) >= 1) AND (length(btrim((device_name)::text)) <= 100)))` |
| device_registration_options_json_check | c | `CHECK ((octet_length(options_json) <= 32768))` |
| device_registration_pkey | p | `PRIMARY KEY (registration_id)` |
| device_registration_session_id_fkey | f | `FOREIGN KEY (session_id) REFERENCES banking.session(session_id)` |
| device_registration_user_id_fkey | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id)` |

| Index | Định nghĩa |
|---|---|
| device_registration_pkey | `CREATE UNIQUE INDEX device_registration_pkey ON banking.device_registration USING btree (registration_id)` |
| ix_registration_owner | `CREATE INDEX ix_registration_owner ON banking.device_registration USING btree (user_id, expires_at)` |

## fraud_flag

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| flag_id | bigint | NO | — |
| transfer_id | bigint | NO | — |
| rule_code | character varying(32) | NO | — |
| rule_version | integer | NO | — |
| severity | character varying(16) | NO | — |
| status | character varying(16) | NO | `'OPEN'::character varying` |
| matched_value | jsonb | YES | — |
| reviewed_by | bigint | YES | — |
| reviewed_at | timestamp with time zone | YES | — |
| decision | character varying(16) | YES | — |
| notes | character varying(500) | YES | — |
| correlation_id | character varying(64) | NO | — |
| created_at | timestamp with time zone | NO | `clock_timestamp()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| fk_fraud_flag_reviewer | f | `FOREIGN KEY (reviewed_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_fraud_flag_rule | f | `FOREIGN KEY (rule_code, rule_version) REFERENCES banking.fraud_rule_config(rule_code, version)` |
| fk_fraud_flag_transfer | f | `FOREIGN KEY (transfer_id) REFERENCES banking.transfer(transfer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fraud_flag_decision_check | c | `CHECK (((decision)::text = ANY ((ARRAY['ALLOW'::character varying, 'BLOCK'::character varying, 'ESCALATE'::character varying, 'CLOSE'::character varying])::text[])))` |
| fraud_flag_pkey | p | `PRIMARY KEY (flag_id)` |
| fraud_flag_severity_check | c | `CHECK (((severity)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying, 'CRITICAL'::character varying])::text[])))` |
| fraud_flag_status_check | c | `CHECK (((status)::text = ANY ((ARRAY['OPEN'::character varying, 'UNDER_REVIEW'::character varying, 'ALLOWED'::character varying, 'BLOCKED'::character varying, 'CLOSED'::character varying])::text[])))` |
| uq_fraud_flag_transfer_rule | u | `UNIQUE (transfer_id, rule_code, rule_version)` |

| Index | Định nghĩa |
|---|---|
| fraud_flag_pkey | `CREATE UNIQUE INDEX fraud_flag_pkey ON banking.fraud_flag USING btree (flag_id)` |
| ix_fraud_flag_correlation | `CREATE INDEX ix_fraud_flag_correlation ON banking.fraud_flag USING btree (correlation_id)` |
| ix_fraud_flag_rule | `CREATE INDEX ix_fraud_flag_rule ON banking.fraud_flag USING btree (rule_code, rule_version)` |
| ix_fraud_flag_status_time | `CREATE INDEX ix_fraud_flag_status_time ON banking.fraud_flag USING btree (status, created_at)` |
| ix_fraud_flag_transfer | `CREATE INDEX ix_fraud_flag_transfer ON banking.fraud_flag USING btree (transfer_id)` |
| uq_fraud_flag_transfer_rule | `CREATE UNIQUE INDEX uq_fraud_flag_transfer_rule ON banking.fraud_flag USING btree (transfer_id, rule_code, rule_version)` |

## fraud_rule_config

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| rule_code | character varying(32) | NO | — |
| version | integer | NO | — |
| rule_name | character varying(100) | NO | — |
| rule_type | character varying(32) | NO | — |
| threshold_amount | numeric(19,2) | YES | — |
| threshold_count | integer | YES | — |
| window_seconds | integer | YES | — |
| severity | character varying(16) | NO | — |
| enabled | boolean | NO | `true` |
| effective_from | timestamp with time zone | NO | — |
| effective_to | timestamp with time zone | YES | — |
| created_by | bigint | NO | — |
| approved_by | bigint | YES | — |
| created_at | timestamp with time zone | NO | `clock_timestamp()` |
| updated_at | timestamp with time zone | NO | `clock_timestamp()` |
| auto_block | boolean | NO | `false` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_fraud_auto_block_type | c | `CHECK (((NOT auto_block) OR ((rule_type)::text = 'UNUSUAL_PATTERN'::text)))` |
| ck_fraud_effective_interval | c | `CHECK (((effective_to IS NULL) OR (effective_to > effective_from)))` |
| ck_high_freq | c | `CHECK ((((rule_type)::text <> 'HIGH_FREQUENCY'::text) OR ((threshold_count IS NOT NULL) AND (window_seconds IS NOT NULL))))` |
| ck_large_value | c | `CHECK ((((rule_type)::text <> 'LARGE_VALUE'::text) OR (threshold_amount IS NOT NULL)))` |
| fk_fraud_rule_approved_by | f | `FOREIGN KEY (approved_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_fraud_rule_created_by | f | `FOREIGN KEY (created_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fraud_rule_config_pkey | p | `PRIMARY KEY (rule_code, version)` |
| fraud_rule_config_rule_type_check | c | `CHECK (((rule_type)::text = ANY ((ARRAY['LARGE_VALUE'::character varying, 'HIGH_FREQUENCY'::character varying, 'UNUSUAL_PATTERN'::character varying])::text[])))` |
| fraud_rule_config_severity_check | c | `CHECK (((severity)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying, 'CRITICAL'::character varying])::text[])))` |
| fraud_rule_config_version_check | c | `CHECK ((version > 0))` |

| Index | Định nghĩa |
|---|---|
| fraud_rule_config_pkey | `CREATE UNIQUE INDEX fraud_rule_config_pkey ON banking.fraud_rule_config USING btree (rule_code, version)` |
| ix_fraud_rule_type | `CREATE INDEX ix_fraud_rule_type ON banking.fraud_rule_config USING btree (rule_type, enabled)` |
| uq_fraud_rule_active | `CREATE UNIQUE INDEX uq_fraud_rule_active ON banking.fraud_rule_config USING btree (rule_code) WHERE (enabled AND (effective_to IS NULL))` |

## fraud_transfer_intent_history (view)

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| customer_id | bigint | YES | — |
| created_at | timestamp with time zone | YES | — |

```sql
SELECT customer_id,
    created_at
   FROM banking.transfer
  WHERE status::text = ANY (ARRAY['PENDING'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying]::text[]);
```

## idempotency_record

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| idempotency_key | character varying(255) | NO | — |
| request_hash | character(64) | NO | — |
| transfer_id | bigint | NO | — |
| status | character varying(16) | NO | `'RECEIVED'::character varying` |
| response_status | smallint | YES | — |
| response_body | jsonb | YES | — |
| created_at | timestamp with time zone | NO | `now()` |
| completed_at | timestamp with time zone | YES | — |
| expires_at | timestamp with time zone | NO | — |
| ttl_t1_seconds | bigint | NO | — |
| ttl_t1_config_version | character varying(128) | NO | — |
| ttl_terminal_seconds | bigint | YES | — |
| ttl_terminal_config_version | character varying(128) | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_idempotency_expiry | c | `CHECK ((expires_at > created_at))` |
| ck_idempotency_key_length | c | `CHECK (((char_length((idempotency_key)::text) >= 1) AND (char_length((idempotency_key)::text) <= 255)))` |
| ck_idempotency_response_status | c | `CHECK (((response_status IS NULL) OR ((response_status >= 100) AND (response_status <= 599))))` |
| ck_idempotency_status | c | `CHECK (((status)::text = ANY ((ARRAY['RECEIVED'::character varying, 'IN_PROGRESS'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying])::text[])))` |
| ck_idempotency_t1_ttl | c | `CHECK (((ttl_t1_seconds >= 86400) AND (char_length(btrim((ttl_t1_config_version)::text)) > 0)))` |
| ck_idempotency_terminal_data | c | `CHECK ((((status)::text <> ALL ((ARRAY['COMPLETED'::character varying, 'FAILED'::character varying])::text[])) OR ((completed_at IS NOT NULL) AND (response_status IS NOT NULL))))` |
| ck_idempotency_terminal_ttl | c | `CHECK (((((status)::text = ANY ((ARRAY['RECEIVED'::character varying, 'IN_PROGRESS'::character varying])::text[])) AND (ttl_terminal_seconds IS NULL) AND (ttl_terminal_config_version IS NULL)) OR (((status)::text = ANY ((ARRAY['COMPLETED'::character varying, 'FAILED'::character varying])::text[])) AND (ttl_terminal_seconds IS NOT NULL) AND (ttl_terminal_seconds >= 86400) AND (ttl_terminal_config_version IS NOT NULL) AND (char_length(btrim((ttl_terminal_config_version)::text)) > 0))))` |
| fk_idempotency_transfer | f | `FOREIGN KEY (transfer_id) REFERENCES banking.transfer(transfer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| idempotency_record_pkey | p | `PRIMARY KEY (idempotency_key)` |
| uq_idempotency_transfer | u | `UNIQUE (transfer_id)` |

| Index | Định nghĩa |
|---|---|
| idempotency_record_pkey | `CREATE UNIQUE INDEX idempotency_record_pkey ON banking.idempotency_record USING btree (idempotency_key)` |
| ix_idempotency_expires | `CREATE INDEX ix_idempotency_expires ON banking.idempotency_record USING btree (expires_at)` |
| ix_idempotency_status | `CREATE INDEX ix_idempotency_status ON banking.idempotency_record USING btree (status)` |
| uq_idempotency_transfer | `CREATE UNIQUE INDEX uq_idempotency_transfer ON banking.idempotency_record USING btree (transfer_id)` |

## ledger_entry

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| entry_id | bigint | NO | — |
| transfer_id | bigint | NO | — |
| account_id | bigint | NO | — |
| entry_seq | smallint | NO | — |
| entry_type | character varying(8) | NO | — |
| amount | numeric(19,2) | NO | — |
| currency | character(3) | NO | `'VND'::bpchar` |
| balance_after | numeric(19,2) | NO | — |
| correlation_id | character varying(64) | NO | — |
| created_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_ledger_entry_amount | c | `CHECK (((amount > (0)::numeric) AND (amount <> 'NaN'::numeric)))` |
| ck_ledger_entry_balance | c | `CHECK (((balance_after >= (0)::numeric) AND (balance_after <> 'NaN'::numeric)))` |
| ck_ledger_entry_currency | c | `CHECK ((currency = 'VND'::bpchar))` |
| ck_ledger_entry_seq | c | `CHECK ((entry_seq = ANY (ARRAY[1, 2])))` |
| ck_ledger_entry_seq_type | c | `CHECK ((((entry_seq = 1) AND ((entry_type)::text = 'DEBIT'::text)) OR ((entry_seq = 2) AND ((entry_type)::text = 'CREDIT'::text))))` |
| ck_ledger_entry_type | c | `CHECK (((entry_type)::text = ANY ((ARRAY['DEBIT'::character varying, 'CREDIT'::character varying])::text[])))` |
| fk_ledger_account | f | `FOREIGN KEY (account_id) REFERENCES banking.account(account_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_ledger_transfer | f | `FOREIGN KEY (transfer_id) REFERENCES banking.transfer(transfer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| pk_ledger_entry | p | `PRIMARY KEY (entry_id)` |
| uq_ledger_transfer_seq | u | `UNIQUE (transfer_id, entry_seq)` |

| Index | Định nghĩa |
|---|---|
| ix_ledger_account_time | `CREATE INDEX ix_ledger_account_time ON banking.ledger_entry USING btree (account_id, created_at DESC)` |
| ix_ledger_correlation | `CREATE INDEX ix_ledger_correlation ON banking.ledger_entry USING btree (correlation_id)` |
| ix_ledger_transfer | `CREATE INDEX ix_ledger_transfer ON banking.ledger_entry USING btree (transfer_id)` |
| pk_ledger_entry | `CREATE UNIQUE INDEX pk_ledger_entry ON banking.ledger_entry USING btree (entry_id)` |
| uq_ledger_transfer_seq | `CREATE UNIQUE INDEX uq_ledger_transfer_seq ON banking.ledger_entry USING btree (transfer_id, entry_seq)` |

## legal_hold

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| hold_ref | uuid | NO | — |
| scope_type | character varying(32) | NO | — |
| scope_id | character varying(64) | NO | — |
| reason_code | character varying(32) | NO | — |
| status | character varying(16) | NO | — |
| version | bigint | NO | — |
| placed_approval_id | bigint | NO | — |
| last_approval_id | bigint | NO | — |
| placed_by | bigint | NO | — |
| released_by | bigint | YES | — |
| placed_at | timestamp with time zone | NO | `clock_timestamp()` |
| released_at | timestamp with time zone | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| legal_hold_check | c | `CHECK (((((status)::text = 'ACTIVE'::text) AND (released_at IS NULL) AND (released_by IS NULL)) OR (((status)::text = 'RELEASED'::text) AND (released_at IS NOT NULL) AND (released_by IS NOT NULL))))` |
| legal_hold_last_approval_id_fkey | f | `FOREIGN KEY (last_approval_id) REFERENCES banking.approval_request(approval_id)` |
| legal_hold_last_approval_id_key | u | `UNIQUE (last_approval_id)` |
| legal_hold_pkey | p | `PRIMARY KEY (hold_ref)` |
| legal_hold_placed_approval_id_fkey | f | `FOREIGN KEY (placed_approval_id) REFERENCES banking.approval_request(approval_id)` |
| legal_hold_placed_approval_id_key | u | `UNIQUE (placed_approval_id)` |
| legal_hold_placed_by_fkey | f | `FOREIGN KEY (placed_by) REFERENCES banking.app_user(user_id)` |
| legal_hold_reason_code_check | c | `CHECK (((reason_code)::text = ANY ((ARRAY['INVESTIGATION'::character varying, 'DISPUTE'::character varying, 'LEGAL_REQUEST'::character varying])::text[])))` |
| legal_hold_released_by_fkey | f | `FOREIGN KEY (released_by) REFERENCES banking.app_user(user_id)` |
| legal_hold_scope_id_check | c | `CHECK ((length((scope_id)::text) > 0))` |
| legal_hold_scope_type_check | c | `CHECK (((scope_type)::text = ANY ((ARRAY['CUSTOMER'::character varying, 'ACCOUNT'::character varying, 'TRANSFER'::character varying, 'AUDIT_LOG'::character varying, 'DATA_SCOPE'::character varying])::text[])))` |
| legal_hold_status_check | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'RELEASED'::character varying])::text[])))` |
| legal_hold_version_check | c | `CHECK ((version > 0))` |

| Index | Định nghĩa |
|---|---|
| ix_legal_hold_active | `CREATE INDEX ix_legal_hold_active ON banking.legal_hold USING btree (status) WHERE ((status)::text = 'ACTIVE'::text)` |
| legal_hold_last_approval_id_key | `CREATE UNIQUE INDEX legal_hold_last_approval_id_key ON banking.legal_hold USING btree (last_approval_id)` |
| legal_hold_pkey | `CREATE UNIQUE INDEX legal_hold_pkey ON banking.legal_hold USING btree (hold_ref)` |
| legal_hold_placed_approval_id_key | `CREATE UNIQUE INDEX legal_hold_placed_approval_id_key ON banking.legal_hold USING btree (placed_approval_id)` |

## limit_config

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| limit_id | bigint | NO | — |
| customer_id | bigint | NO | — |
| account_id | bigint | YES | — |
| per_transaction_limit | numeric(19,2) | NO | — |
| daily_limit | numeric(19,2) | NO | — |
| currency | character(3) | NO | `'VND'::bpchar` |
| effective_from | timestamp with time zone | NO | — |
| effective_to | timestamp with time zone | YES | — |
| status | character varying(16) | NO | `'PENDING_APPROVAL'::character varying` |
| version | integer | NO | `1` |
| created_by | bigint | YES | — |
| approved_by | bigint | YES | — |
| approval_id | bigint | YES | — |
| created_at | timestamp with time zone | NO | `now()` |
| approved_at | timestamp with time zone | YES | — |
| updated_at | timestamp with time zone | NO | `now()` |
| default_policy_version | integer | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_limit_amounts_finite | c | `CHECK (((per_transaction_limit <> 'NaN'::numeric) AND (daily_limit <> 'NaN'::numeric)))` |
| ck_limit_approved_by_differs | c | `CHECK (((approved_by IS NULL) OR (approved_by <> created_by)))` |
| ck_limit_currency | c | `CHECK ((currency = 'VND'::bpchar))` |
| ck_limit_daily_ge_per_tx | c | `CHECK ((daily_limit >= per_transaction_limit))` |
| ck_limit_daily_positive | c | `CHECK ((daily_limit > (0)::numeric))` |
| ck_limit_effective_range | c | `CHECK (((effective_to IS NULL) OR (effective_to > effective_from)))` |
| ck_limit_per_tx_positive | c | `CHECK ((per_transaction_limit > (0)::numeric))` |
| ck_limit_provenance | c | `CHECK ((((default_policy_version IS NULL) AND (created_by IS NOT NULL) AND (((status)::text <> ALL ((ARRAY['ACTIVE'::character varying, 'SUPERSEDED'::character varying])::text[])) OR ((approved_by IS NOT NULL) AND (approved_at IS NOT NULL)))) OR ((default_policy_version = 1) AND (account_id IS NULL) AND (version = 1) AND (created_by IS NULL) AND (approved_by IS NULL) AND (approved_at IS NULL) AND (approval_id IS NULL) AND ((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'SUPERSEDED'::character varying])::text[])) AND (per_transaction_limit = 5000000.00) AND (daily_limit = 20000000.00) AND (currency = 'VND'::bpchar))))` |
| ck_limit_rejected_fields | c | `CHECK ((((status)::text <> 'REJECTED'::text) OR ((approved_by IS NULL) AND (approved_at IS NULL))))` |
| ck_limit_status | c | `CHECK (((status)::text = ANY ((ARRAY['PENDING_APPROVAL'::character varying, 'ACTIVE'::character varying, 'SUPERSEDED'::character varying, 'REJECTED'::character varying])::text[])))` |
| ck_limit_version_positive | c | `CHECK ((version > 0))` |
| fk_limit_account | f | `FOREIGN KEY (account_id) REFERENCES banking.account(account_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_limit_approval | f | `FOREIGN KEY (approval_id) REFERENCES banking.approval_request(approval_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_limit_approved_by | f | `FOREIGN KEY (approved_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_limit_created_by | f | `FOREIGN KEY (created_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_limit_customer | f | `FOREIGN KEY (customer_id) REFERENCES banking.customer(customer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| limit_config_default_policy_version_fkey | f | `FOREIGN KEY (default_policy_version) REFERENCES banking.limit_default_policy(policy_version) ON DELETE RESTRICT` |
| limit_config_pkey | p | `PRIMARY KEY (limit_id)` |
| uq_limit_approval | u | `UNIQUE (approval_id)` |

| Index | Định nghĩa |
|---|---|
| ix_limit_account_status | `CREATE INDEX ix_limit_account_status ON banking.limit_config USING btree (account_id, status)` |
| ix_limit_approval | `CREATE INDEX ix_limit_approval ON banking.limit_config USING btree (approval_id) WHERE (approval_id IS NOT NULL)` |
| ix_limit_customer_status | `CREATE INDEX ix_limit_customer_status ON banking.limit_config USING btree (customer_id, status)` |
| ix_limit_effective | `CREATE INDEX ix_limit_effective ON banking.limit_config USING btree (effective_from, effective_to)` |
| limit_config_pkey | `CREATE UNIQUE INDEX limit_config_pkey ON banking.limit_config USING btree (limit_id)` |
| uq_limit_active_account | `CREATE UNIQUE INDEX uq_limit_active_account ON banking.limit_config USING btree (account_id) WHERE ((account_id IS NOT NULL) AND ((status)::text = 'ACTIVE'::text))` |
| uq_limit_active_customer | `CREATE UNIQUE INDEX uq_limit_active_customer ON banking.limit_config USING btree (customer_id) WHERE ((account_id IS NULL) AND ((status)::text = 'ACTIVE'::text))` |
| uq_limit_approval | `CREATE UNIQUE INDEX uq_limit_approval ON banking.limit_config USING btree (approval_id)` |
| uq_limit_default_customer | `CREATE UNIQUE INDEX uq_limit_default_customer ON banking.limit_config USING btree (customer_id) WHERE (default_policy_version IS NOT NULL)` |

## limit_default_policy

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| policy_version | integer | NO | — |
| per_transaction_limit | numeric(19,2) | NO | — |
| daily_limit | numeric(19,2) | NO | — |
| currency | character(3) | NO | — |
| created_at | timestamp with time zone | NO | `clock_timestamp()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| limit_default_policy_currency_check | c | `CHECK ((currency = 'VND'::bpchar))` |
| limit_default_policy_daily_limit_check | c | `CHECK ((daily_limit = 20000000.00))` |
| limit_default_policy_per_transaction_limit_check | c | `CHECK ((per_transaction_limit = 5000000.00))` |
| limit_default_policy_pkey | p | `PRIMARY KEY (policy_version)` |
| limit_default_policy_policy_version_check | c | `CHECK ((policy_version > 0))` |

| Index | Định nghĩa |
|---|---|
| limit_default_policy_pkey | `CREATE UNIQUE INDEX limit_default_policy_pkey ON banking.limit_default_policy USING btree (policy_version)` |

## limit_transfer_reservation

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| transfer_id | bigint | NO | — |
| customer_id | bigint | NO | — |
| source_account_id | bigint | NO | — |
| amount | numeric(19,2) | NO | — |
| currency | character(3) | NO | — |
| transfer_created_at | timestamp with time zone | NO | — |
| gate_at | timestamp with time zone | NO | — |
| t1_date | date | NO | — |
| policy_version | character varying(128) | NO | — |
| state | character varying(8) | NO | `'PENDING'::character varying` |
| terminal_at | timestamp with time zone | YES | — |
| terminal_date | date | YES | — |
| effect_count | smallint | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_limit_reservation_state | c | `CHECK (((((state)::text = 'PENDING'::text) AND (terminal_at IS NULL) AND (terminal_date IS NULL) AND (effect_count IS NULL)) OR (((state)::text = ANY ((ARRAY['SETTLED'::character varying, 'RELEASED'::character varying])::text[])) AND (terminal_at IS NOT NULL) AND (terminal_at >= transfer_created_at) AND (terminal_at >= gate_at) AND (terminal_date IS NOT NULL) AND (effect_count IS NOT NULL) AND ((((state)::text = 'SETTLED'::text) AND (effect_count = ANY (ARRAY[1, 2]))) OR (((state)::text = 'RELEASED'::text) AND (effect_count = 0))))))` |
| fk_limit_transfer_link | f | `FOREIGN KEY (transfer_id, customer_id, source_account_id, amount, currency, transfer_created_at) REFERENCES banking.transfer(transfer_id, customer_id, source_account_id, amount, currency, created_at)` |
| limit_transfer_reservation_amount_check | c | `CHECK (((amount > (0)::numeric) AND (amount <> 'NaN'::numeric)))` |
| limit_transfer_reservation_currency_check | c | `CHECK ((currency = 'VND'::bpchar))` |
| limit_transfer_reservation_customer_id_fkey | f | `FOREIGN KEY (customer_id) REFERENCES banking.customer(customer_id)` |
| limit_transfer_reservation_pkey | p | `PRIMARY KEY (transfer_id)` |
| limit_transfer_reservation_policy_version_check | c | `CHECK ((length(btrim((policy_version)::text)) > 0))` |
| limit_transfer_reservation_source_account_id_fkey | f | `FOREIGN KEY (source_account_id) REFERENCES banking.account(account_id)` |

| Index | Định nghĩa |
|---|---|
| ix_limit_reservation_pending_customer | `CREATE INDEX ix_limit_reservation_pending_customer ON banking.limit_transfer_reservation USING btree (customer_id) WHERE ((state)::text = 'PENDING'::text)` |
| limit_transfer_reservation_pkey | `CREATE UNIQUE INDEX limit_transfer_reservation_pkey ON banking.limit_transfer_reservation USING btree (transfer_id)` |

## limit_transfer_usage_effect

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| transfer_id | bigint | NO | — |
| scope | character varying(8) | NO | — |
| usage_id | bigint | NO | — |
| amount_delta | numeric(19,2) | NO | — |
| count_delta | smallint | NO | — |
| config_id | bigint | NO | — |
| config_version | integer | NO | — |
| per_transaction_limit | numeric(19,2) | NO | — |
| daily_limit | numeric(19,2) | NO | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| limit_transfer_usage_effect_amount_delta_check | c | `CHECK (((amount_delta > (0)::numeric) AND (amount_delta <> 'NaN'::numeric)))` |
| limit_transfer_usage_effect_check | c | `CHECK (((daily_limit >= per_transaction_limit) AND (daily_limit <> 'NaN'::numeric)))` |
| limit_transfer_usage_effect_config_id_check | c | `CHECK ((config_id > 0))` |
| limit_transfer_usage_effect_config_version_check | c | `CHECK ((config_version > 0))` |
| limit_transfer_usage_effect_count_delta_check | c | `CHECK ((count_delta = 1))` |
| limit_transfer_usage_effect_per_transaction_limit_check | c | `CHECK (((per_transaction_limit > (0)::numeric) AND (per_transaction_limit <> 'NaN'::numeric)))` |
| limit_transfer_usage_effect_pkey | p | `PRIMARY KEY (transfer_id, scope)` |
| limit_transfer_usage_effect_scope_check | c | `CHECK (((scope)::text = ANY ((ARRAY['CUSTOMER'::character varying, 'ACCOUNT'::character varying])::text[])))` |
| limit_transfer_usage_effect_transfer_id_fkey | f | `FOREIGN KEY (transfer_id) REFERENCES banking.limit_transfer_reservation(transfer_id)` |
| limit_transfer_usage_effect_usage_id_check | c | `CHECK ((usage_id > 0))` |

| Index | Định nghĩa |
|---|---|
| limit_transfer_usage_effect_pkey | `CREATE UNIQUE INDEX limit_transfer_usage_effect_pkey ON banking.limit_transfer_usage_effect USING btree (transfer_id, scope)` |

## limit_usage

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| usage_id | bigint | NO | — |
| customer_id | bigint | NO | — |
| account_id | bigint | YES | — |
| usage_date | date | NO | — |
| currency | character(3) | NO | `'VND'::bpchar` |
| used_amount | numeric(19,2) | NO | `0` |
| transfer_count | integer | NO | `0` |
| updated_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_limit_usage_amount | c | `CHECK (((used_amount >= (0)::numeric) AND (used_amount <> 'NaN'::numeric)))` |
| ck_limit_usage_count | c | `CHECK ((transfer_count >= 0))` |
| ck_limit_usage_currency | c | `CHECK ((currency = 'VND'::bpchar))` |
| limit_usage_account_id_fkey | f | `FOREIGN KEY (account_id) REFERENCES banking.account(account_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| limit_usage_customer_id_fkey | f | `FOREIGN KEY (customer_id) REFERENCES banking.customer(customer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| limit_usage_pkey | p | `PRIMARY KEY (usage_id)` |

| Index | Định nghĩa |
|---|---|
| ix_limit_usage_date | `CREATE INDEX ix_limit_usage_date ON banking.limit_usage USING btree (usage_date)` |
| limit_usage_pkey | `CREATE UNIQUE INDEX limit_usage_pkey ON banking.limit_usage USING btree (usage_id)` |
| uq_limit_usage_account | `CREATE UNIQUE INDEX uq_limit_usage_account ON banking.limit_usage USING btree (account_id, usage_date) WHERE (account_id IS NOT NULL)` |
| uq_limit_usage_customer | `CREATE UNIQUE INDEX uq_limit_usage_customer ON banking.limit_usage USING btree (customer_id, usage_date) WHERE (account_id IS NULL)` |

## notification

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| notification_id | bigint | NO | — |
| customer_id | bigint | NO | — |
| transfer_id | bigint | YES | — |
| auth_challenge_id | bigint | YES | — |
| notification_type | character varying(32) | NO | — |
| channel | character varying(16) | NO | — |
| template_code | character varying(32) | NO | — |
| payload_masked | jsonb | NO | — |
| status | character varying(16) | NO | `'PENDING'::character varying` |
| retry_count | integer | NO | `0` |
| next_retry_at | timestamp with time zone | YES | — |
| sent_at | timestamp with time zone | YES | — |
| failure_code | character varying(32) | YES | — |
| correlation_id | character varying(64) | NO | — |
| created_at | timestamp with time zone | NO | `clock_timestamp()` |
| updated_at | timestamp with time zone | NO | `clock_timestamp()` |
| claim_token | character varying(64) | YES | — |
| locked_until | timestamp with time zone | YES | — |
| claim_version | bigint | NO | `0` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| fk_notification_challenge | f | `FOREIGN KEY (auth_challenge_id) REFERENCES banking.auth_challenge(challenge_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_notification_customer | f | `FOREIGN KEY (customer_id) REFERENCES banking.customer(customer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_notification_transfer | f | `FOREIGN KEY (transfer_id) REFERENCES banking.transfer(transfer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| notification_channel_check | c | `CHECK (((channel)::text = ANY ((ARRAY['IN_APP'::character varying, 'EMAIL'::character varying, 'SMS'::character varying])::text[])))` |
| notification_notification_type_check | c | `CHECK (((notification_type)::text = ANY ((ARRAY['TRANSFER_RESULT'::character varying, 'OTP_DELIVERY'::character varying, 'SECURITY_ALERT'::character varying])::text[])))` |
| notification_pkey | p | `PRIMARY KEY (notification_id)` |
| notification_retry_count_check | c | `CHECK ((retry_count >= 0))` |
| notification_status_check | c | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SENT'::character varying, 'FAILED'::character varying, 'RETRYING'::character varying, 'CANCELLED'::character varying])::text[])))` |

| Index | Định nghĩa |
|---|---|
| ix_notification_correlation | `CREATE INDEX ix_notification_correlation ON banking.notification USING btree (correlation_id)` |
| ix_notification_customer_time | `CREATE INDEX ix_notification_customer_time ON banking.notification USING btree (customer_id, created_at DESC)` |
| ix_notification_status_retry | `CREATE INDEX ix_notification_status_retry ON banking.notification USING btree (status, next_retry_at)` |
| ix_notification_transfer | `CREATE INDEX ix_notification_transfer ON banking.notification USING btree (transfer_id)` |
| notification_pkey | `CREATE UNIQUE INDEX notification_pkey ON banking.notification USING btree (notification_id)` |
| uq_notification_transfer_outcome | `CREATE UNIQUE INDEX uq_notification_transfer_outcome ON banking.notification USING btree (transfer_id, customer_id, notification_type, channel) WHERE ((transfer_id IS NOT NULL) AND ((notification_type)::text = 'TRANSFER_RESULT'::text))` |

## password_history

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| history_id | bigint | NO | — |
| user_id | bigint | NO | — |
| password_hash | character varying(255) | NO | — |
| created_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| fk_password_history_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| password_history_pkey | p | `PRIMARY KEY (history_id)` |

| Index | Định nghĩa |
|---|---|
| ix_password_history_user_time | `CREATE INDEX ix_password_history_user_time ON banking.password_history USING btree (user_id, created_at DESC)` |
| password_history_pkey | `CREATE UNIQUE INDEX password_history_pkey ON banking.password_history USING btree (history_id)` |

## permission

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| permission_id | bigint | NO | — |
| permission_code | character varying(64) | NO | — |
| description | character varying(255) | YES | — |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| created_at | timestamp with time zone | NO | `now()` |
| updated_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_permission_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'DISABLED'::character varying])::text[])))` |
| permission_pkey | p | `PRIMARY KEY (permission_id)` |
| uq_permission_code | u | `UNIQUE (permission_code)` |

| Index | Định nghĩa |
|---|---|
| permission_pkey | `CREATE UNIQUE INDEX permission_pkey ON banking.permission USING btree (permission_id)` |
| uq_permission_code | `CREATE UNIQUE INDEX uq_permission_code ON banking.permission USING btree (permission_code)` |

## recipient_lookup_quota

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| subject_hash | character(64) | NO | — |
| window_start | timestamp with time zone | NO | — |
| used | integer | NO | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| recipient_lookup_quota_pkey | p | `PRIMARY KEY (subject_hash)` |
| recipient_lookup_quota_used_check | c | `CHECK ((used > 0))` |

| Index | Định nghĩa |
|---|---|
| ix_recipient_quota_expiry | `CREATE INDEX ix_recipient_quota_expiry ON banking.recipient_lookup_quota USING btree (window_start)` |
| recipient_lookup_quota_pkey | `CREATE UNIQUE INDEX recipient_lookup_quota_pkey ON banking.recipient_lookup_quota USING btree (subject_hash)` |

## retention_policy

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| data_class | character varying(32) | NO | — |
| minimum_years | integer | NO | — |
| archive_after_years | integer | YES | — |
| purge_enabled | boolean | NO | `false` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| retention_policy_archive_after_years_check | c | `CHECK ((archive_after_years >= 4))` |
| retention_policy_data_class_check | c | `CHECK (((data_class)::text = ANY ((ARRAY['AUDIT_LOG'::character varying, 'TRANSFER'::character varying, 'LEDGER_ENTRY'::character varying])::text[])))` |
| retention_policy_minimum_years_check | c | `CHECK ((minimum_years >= 5))` |
| retention_policy_pkey | p | `PRIMARY KEY (data_class)` |
| retention_policy_purge_enabled_check | c | `CHECK ((NOT purge_enabled))` |

| Index | Định nghĩa |
|---|---|
| retention_policy_pkey | `CREATE UNIQUE INDEX retention_policy_pkey ON banking.retention_policy USING btree (data_class)` |

## role

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| role_id | bigint | NO | — |
| role_code | character varying(32) | NO | — |
| name | character varying(100) | NO | — |
| description | character varying(255) | YES | — |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| created_at | timestamp with time zone | NO | `now()` |
| updated_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_role_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'DISABLED'::character varying])::text[])))` |
| role_pkey | p | `PRIMARY KEY (role_id)` |
| uq_role_code | u | `UNIQUE (role_code)` |

| Index | Định nghĩa |
|---|---|
| role_pkey | `CREATE UNIQUE INDEX role_pkey ON banking.role USING btree (role_id)` |
| uq_role_code | `CREATE UNIQUE INDEX uq_role_code ON banking.role USING btree (role_code)` |

## role_permission

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| role_id | bigint | NO | — |
| permission_id | bigint | NO | — |
| granted_by | bigint | YES | — |
| granted_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| fk_role_permission_granted_by | f | `FOREIGN KEY (granted_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_role_permission_permission | f | `FOREIGN KEY (permission_id) REFERENCES banking.permission(permission_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_role_permission_role | f | `FOREIGN KEY (role_id) REFERENCES banking.role(role_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| pk_role_permission | p | `PRIMARY KEY (role_id, permission_id)` |

| Index | Định nghĩa |
|---|---|
| ix_role_permission_permission | `CREATE INDEX ix_role_permission_permission ON banking.role_permission USING btree (permission_id)` |
| pk_role_permission | `CREATE UNIQUE INDEX pk_role_permission ON banking.role_permission USING btree (role_id, permission_id)` |

## session

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| session_id | bigint | NO | — |
| session_token_hash | character(64) | NO | — |
| csrf_token_hash | character(64) | NO | — |
| user_id | bigint | NO | — |
| device_id | bigint | YES | — |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| created_at | timestamp with time zone | NO | `now()` |
| last_activity_at | timestamp with time zone | NO | `now()` |
| idle_expires_at | timestamp with time zone | NO | — |
| absolute_expires_at | timestamp with time zone | NO | — |
| logged_out_at | timestamp with time zone | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_session_absolute_after_created | c | `CHECK ((absolute_expires_at > created_at))` |
| ck_session_idle_after_activity | c | `CHECK ((idle_expires_at >= last_activity_at))` |
| ck_session_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'EXPIRED'::character varying, 'LOGGED_OUT'::character varying])::text[])))` |
| fk_session_device | f | `FOREIGN KEY (device_id) REFERENCES banking.device(device_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_session_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| session_pkey | p | `PRIMARY KEY (session_id)` |
| uq_session_token_hash | u | `UNIQUE (session_token_hash)` |

| Index | Định nghĩa |
|---|---|
| ix_session_absolute_expires | `CREATE INDEX ix_session_absolute_expires ON banking.session USING btree (absolute_expires_at)` |
| ix_session_idle_expires | `CREATE INDEX ix_session_idle_expires ON banking.session USING btree (idle_expires_at)` |
| ix_session_user_status | `CREATE INDEX ix_session_user_status ON banking.session USING btree (user_id, status)` |
| session_pkey | `CREATE UNIQUE INDEX session_pkey ON banking.session USING btree (session_id)` |
| uq_session_token_hash | `CREATE UNIQUE INDEX uq_session_token_hash ON banking.session USING btree (session_token_hash)` |

## transfer

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| transfer_id | bigint | NO | — |
| reference_no | character varying(32) | NO | — |
| customer_id | bigint | NO | — |
| initiated_by_user_id | bigint | NO | — |
| source_account_id | bigint | NO | — |
| destination_account_id | bigint | NO | — |
| amount | numeric(19,2) | NO | — |
| currency | character(3) | NO | `'VND'::bpchar` |
| description | character varying(255) | YES | — |
| status | character varying(16) | NO | `'PENDING'::character varying` |
| failure_code | character varying(32) | YES | — |
| failure_message | character varying(255) | YES | — |
| correlation_id | character varying(64) | NO | — |
| step_up_challenge_id | bigint | YES | — |
| created_at | timestamp with time zone | NO | `now()` |
| updated_at | timestamp with time zone | NO | `now()` |
| completed_at | timestamp with time zone | YES | — |
| failed_at | timestamp with time zone | YES | — |
| attempt_epoch | bigint | NO | `0` |
| attempt_token | uuid | YES | — |
| attempt_owner | character varying(128) | YES | — |
| attempt_lease_expires_at | timestamp with time zone | YES | — |
| attempt_state | character varying(24) | NO | `'IDLE'::character varying` |
| recovery_attempt_count | integer | NO | `0` |
| recovery_first_attempt_at | timestamp with time zone | YES | — |
| recovery_next_attempt_at | timestamp with time zone | YES | — |
| recovery_t1_policy | character varying(128) | YES | — |
| recovery_t1_date | date | YES | — |
| purpose_category | character varying(32) | NO | `'UNKNOWN'::character varying` |
| advisory_draft_id | character varying(64) | YES | — |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_transfer_advisory_draft_id | c | `CHECK (((advisory_draft_id)::text ~ '^[A-Za-z0-9._:-]{1,64}$'::text))` |
| ck_transfer_amount | c | `CHECK (((amount > (0)::numeric) AND (amount <> 'NaN'::numeric)))` |
| ck_transfer_attempt_claim | c | `CHECK (((((attempt_state)::text = ANY ((ARRAY['CLAIMED'::character varying, 'FAILURE_PENDING'::character varying])::text[])) AND (attempt_token IS NOT NULL) AND (attempt_owner IS NOT NULL) AND (char_length(btrim((attempt_owner)::text)) > 0) AND (attempt_lease_expires_at IS NOT NULL)) OR (((attempt_state)::text = ANY ((ARRAY['IDLE'::character varying, 'MANUAL'::character varying, 'DONE'::character varying])::text[])) AND (attempt_token IS NULL) AND (attempt_owner IS NULL) AND (attempt_lease_expires_at IS NULL))))` |
| ck_transfer_attempt_epoch | c | `CHECK ((attempt_epoch >= 0))` |
| ck_transfer_attempt_state | c | `CHECK (((attempt_state)::text = ANY ((ARRAY['IDLE'::character varying, 'CLAIMED'::character varying, 'FAILURE_PENDING'::character varying, 'MANUAL'::character varying, 'DONE'::character varying])::text[])))` |
| ck_transfer_currency | c | `CHECK ((currency = 'VND'::bpchar))` |
| ck_transfer_distinct_accounts | c | `CHECK ((source_account_id <> destination_account_id))` |
| ck_transfer_purpose_category | c | `CHECK (((purpose_category)::text = ANY ((ARRAY['FAMILY_SUPPORT'::character varying, 'RENT'::character varying, 'INVOICE'::character varying, 'DEPOSIT'::character varying, 'SALARY'::character varying, 'GIFT'::character varying, 'TRANSFER_OWN'::character varying, 'OTHER'::character varying, 'UNKNOWN'::character varying])::text[])))` |
| ck_transfer_recovery_attempts | c | `CHECK (((recovery_attempt_count >= 0) AND (((recovery_attempt_count = 0) AND (recovery_first_attempt_at IS NULL)) OR ((recovery_attempt_count > 0) AND (recovery_first_attempt_at IS NOT NULL)))))` |
| ck_transfer_recovery_basis | c | `CHECK ((((recovery_t1_policy IS NULL) AND (recovery_t1_date IS NULL)) OR ((recovery_t1_policy IS NOT NULL) AND (length(btrim((recovery_t1_policy)::text)) > 0) AND (recovery_t1_date IS NOT NULL))))` |
| ck_transfer_reference_length | c | `CHECK (((char_length((reference_no)::text) >= 1) AND (char_length((reference_no)::text) <= 32)))` |
| ck_transfer_status | c | `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying])::text[])))` |
| ck_transfer_terminal_data | c | `CHECK (((((status)::text = 'PENDING'::text) AND (completed_at IS NULL) AND (failed_at IS NULL)) OR (((status)::text = 'COMPLETED'::text) AND (completed_at IS NOT NULL) AND (failed_at IS NULL)) OR (((status)::text = 'FAILED'::text) AND (failed_at IS NOT NULL) AND (completed_at IS NULL) AND (failure_code IS NOT NULL))))` |
| fk_transfer_challenge | f | `FOREIGN KEY (step_up_challenge_id) REFERENCES banking.auth_challenge(challenge_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_transfer_customer | f | `FOREIGN KEY (customer_id) REFERENCES banking.customer(customer_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_transfer_destination | f | `FOREIGN KEY (destination_account_id) REFERENCES banking.account(account_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_transfer_source | f | `FOREIGN KEY (source_account_id) REFERENCES banking.account(account_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_transfer_user | f | `FOREIGN KEY (initiated_by_user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| transfer_pkey | p | `PRIMARY KEY (transfer_id)` |
| uq_transfer_limit_link | u | `UNIQUE (transfer_id, customer_id, source_account_id, amount, currency, created_at)` |
| uq_transfer_reference | u | `UNIQUE (reference_no)` |

| Index | Định nghĩa |
|---|---|
| ix_transfer_advisory_customer_completed | `CREATE INDEX ix_transfer_advisory_customer_completed ON banking.transfer USING btree (customer_id, completed_at DESC) WHERE ((status)::text = 'COMPLETED'::text)` |
| ix_transfer_advisory_destination_completed | `CREATE INDEX ix_transfer_advisory_destination_completed ON banking.transfer USING btree (destination_account_id, completed_at DESC) WHERE ((status)::text = 'COMPLETED'::text)` |
| ix_transfer_advisory_draft | `CREATE INDEX ix_transfer_advisory_draft ON banking.transfer USING btree (customer_id, advisory_draft_id) WHERE (advisory_draft_id IS NOT NULL)` |
| ix_transfer_advisory_source_completed | `CREATE INDEX ix_transfer_advisory_source_completed ON banking.transfer USING btree (customer_id, source_account_id, completed_at DESC) WHERE ((status)::text = 'COMPLETED'::text)` |
| ix_transfer_correlation | `CREATE INDEX ix_transfer_correlation ON banking.transfer USING btree (correlation_id)` |
| ix_transfer_customer_time | `CREATE INDEX ix_transfer_customer_time ON banking.transfer USING btree (customer_id, created_at DESC)` |
| ix_transfer_destination_time | `CREATE INDEX ix_transfer_destination_time ON banking.transfer USING btree (destination_account_id, created_at DESC)` |
| ix_transfer_source_time | `CREATE INDEX ix_transfer_source_time ON banking.transfer USING btree (source_account_id, created_at DESC)` |
| ix_transfer_status_time | `CREATE INDEX ix_transfer_status_time ON banking.transfer USING btree (status, created_at)` |
| transfer_pkey | `CREATE UNIQUE INDEX transfer_pkey ON banking.transfer USING btree (transfer_id)` |
| uq_transfer_limit_link | `CREATE UNIQUE INDEX uq_transfer_limit_link ON banking.transfer USING btree (transfer_id, customer_id, source_account_id, amount, currency, created_at)` |
| uq_transfer_reference | `CREATE UNIQUE INDEX uq_transfer_reference ON banking.transfer USING btree (reference_no)` |
| uq_transfer_step_up_challenge | `CREATE UNIQUE INDEX uq_transfer_step_up_challenge ON banking.transfer USING btree (step_up_challenge_id) WHERE (step_up_challenge_id IS NOT NULL)` |

## transfer_advisory_reference (view)

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| reference_no | character varying(32) | YES | — |
| customer_id | bigint | YES | — |
| draft_id | character varying(64) | YES | — |
| source_account_id | bigint | YES | — |
| destination_account_id | bigint | YES | — |
| amount | numeric(19,2) | YES | — |
| currency | character(3) | YES | — |
| purpose_category | character varying(32) | YES | — |

```sql
SELECT reference_no,
    customer_id,
    advisory_draft_id AS draft_id,
    source_account_id,
    destination_account_id,
    amount,
    currency,
    purpose_category
   FROM banking.transfer
  WHERE advisory_draft_id IS NOT NULL AND (status::text = ANY (ARRAY['COMPLETED'::character varying, 'FAILED'::character varying]::text[]));
```

## transfer_fraud_review_context (view)

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| transfer_id | bigint | YES | — |
| reference_no | character varying(32) | YES | — |
| customer_id | bigint | YES | — |

```sql
SELECT transfer_id,
    reference_no,
    customer_id
   FROM banking.transfer;
```

## user_privilege

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| user_id | bigint | NO | — |
| privilege_code | character varying(32) | NO | — |
| status | character varying(16) | NO | `'ACTIVE'::character varying` |
| granted_by | bigint | YES | — |
| granted_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| ck_user_privilege_code | c | `CHECK (((privilege_code)::text = 'CHECKER'::text))` |
| ck_user_privilege_status | c | `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'REVOKED'::character varying])::text[])))` |
| fk_user_privilege_granted_by | f | `FOREIGN KEY (granted_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_user_privilege_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| pk_user_privilege | p | `PRIMARY KEY (user_id, privilege_code)` |

| Index | Định nghĩa |
|---|---|
| ix_user_privilege_code | `CREATE INDEX ix_user_privilege_code ON banking.user_privilege USING btree (privilege_code)` |
| pk_user_privilege | `CREATE UNIQUE INDEX pk_user_privilege ON banking.user_privilege USING btree (user_id, privilege_code)` |

## user_role

| Cột | Kiểu PostgreSQL | Nullable | Default |
|---|---|---|---|
| user_id | bigint | NO | — |
| role_id | bigint | NO | — |
| assigned_by | bigint | YES | — |
| assigned_at | timestamp with time zone | NO | `now()` |

| Constraint | Loại (p/u/f/c) | Định nghĩa |
|---|---|---|
| fk_user_role_assigned_by | f | `FOREIGN KEY (assigned_by) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_user_role_role | f | `FOREIGN KEY (role_id) REFERENCES banking.role(role_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| fk_user_role_user | f | `FOREIGN KEY (user_id) REFERENCES banking.app_user(user_id) ON UPDATE RESTRICT ON DELETE RESTRICT` |
| pk_user_role | p | `PRIMARY KEY (user_id, role_id)` |

| Index | Định nghĩa |
|---|---|
| ix_user_role_role | `CREATE INDEX ix_user_role_role ON banking.user_role USING btree (role_id)` |
| pk_user_role | `CREATE UNIQUE INDEX pk_user_role ON banking.user_role USING btree (user_id, role_id)` |

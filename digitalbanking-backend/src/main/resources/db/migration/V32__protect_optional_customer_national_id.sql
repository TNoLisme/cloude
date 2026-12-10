-- DEC-GOLIVE-003: optional protected national ID; no fake backfill or plaintext index.
ALTER TABLE banking.customer ADD COLUMN national_id_enc BYTEA NULL;
ALTER TABLE banking.customer ADD CONSTRAINT ck_customer_national_id_ciphertext
CHECK(national_id_enc IS NULL OR octet_length(national_id_enc) BETWEEN 40 AND 256);

ALTER TABLE banking.transfer ADD COLUMN purpose_category VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN'
    CONSTRAINT ck_transfer_purpose_category CHECK (purpose_category IN
        ('FAMILY_SUPPORT','RENT','INVOICE','DEPOSIT','SALARY','GIFT','TRANSFER_OWN','OTHER','UNKNOWN'));

CREATE FUNCTION banking.protect_transfer_purpose() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.purpose_category IS DISTINCT FROM OLD.purpose_category THEN
        RAISE EXCEPTION 'transfer purpose is immutable' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_transfer_purpose_immutable BEFORE UPDATE ON banking.transfer
    FOR EACH ROW EXECUTE FUNCTION banking.protect_transfer_purpose();

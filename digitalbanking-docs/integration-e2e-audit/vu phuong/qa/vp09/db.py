"""Read-only snapshots and explicitly scoped fault fixtures for the VP-09 database."""
import json
import os
from pathlib import Path
import subprocess
import time


def quote(value):return "'"+str(value).replace("'","''")+"'"


class Database:
    def __init__(self, stack):
        self.stack=stack
        self.env=dict(os.environ,PGPASSWORD=stack.config['secrets']['POSTGRES_SUPERUSER_PASSWORD'])
        self.cmd=['psql','-h','127.0.0.1','-p','15534','-U','postgres','-d','digital_banking','-X','-qAt','-v','ON_ERROR_STOP=1']

    def sql(self, text):
        return subprocess.check_output(self.cmd,input=text,text=True,env=self.env,stderr=subprocess.PIPE).strip()

    def value(self, sql):return json.loads(self.sql(sql))

    def install(self):
        self.sql('''CREATE SCHEMA vp09;
        CREATE TABLE vp09.trace(at timestamptz NOT NULL DEFAULT clock_timestamp(), id bigint, correlation text,
          state text, status text, epoch bigint, owner text, count int, pid int, client text);
        CREATE FUNCTION vp09.trace_transfer() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
        BEGIN INSERT INTO vp09.trace(id,correlation,state,status,epoch,owner,count,pid,client)
        VALUES(NEW.transfer_id,NEW.correlation_id,NEW.attempt_state,NEW.status,NEW.attempt_epoch,
          NEW.attempt_owner,NEW.recovery_attempt_count,pg_backend_pid(),inet_client_addr()::text);RETURN NEW;END $$;
        CREATE TRIGGER vp09_trace AFTER INSERT OR UPDATE ON banking.transfer FOR EACH ROW EXECUTE FUNCTION vp09.trace_transfer();
        CREATE FUNCTION vp09.age_intent() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
          IF NEW.correlation_id LIKE 'vp09-%' THEN NEW.created_at:=clock_timestamp()-interval '6 minutes';END IF;RETURN NEW;END $$;
        CREATE TRIGGER vp09_age BEFORE INSERT ON banking.transfer FOR EACH ROW EXECUTE FUNCTION vp09.age_intent();''')

    def gate(self, corr, phase, key):
        assert phase in ['claim','audit']
        table='transfer' if phase=='claim' else 'audit_log'
        condition=f"NEW.correlation_id={quote(corr)} AND "+("NEW.attempt_state='CLAIMED' AND OLD.attempt_state='IDLE'" if phase=='claim' else "NEW.action='TRANSFER_COMPLETED'")
        check=''
        if phase=='audit':
            check="""IF (SELECT count(*) FROM banking.ledger_entry e JOIN banking.transfer t USING(transfer_id)
              WHERE t.correlation_id=NEW.correlation_id)<>2 OR
              (SELECT count(*) FROM banking.account_transfer_movement m JOIN banking.transfer t USING(transfer_id)
              WHERE t.correlation_id=NEW.correlation_id)<>1 THEN RAISE EXCEPTION 'VP09 phase not reached';END IF;"""
        self.sql(f'''CREATE FUNCTION vp09.pause_{phase}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
          IF {condition} THEN {check} PERFORM pg_advisory_xact_lock({key});END IF;RETURN NEW;END $$;
          CREATE TRIGGER vp09_gate BEFORE {'UPDATE' if phase=='claim' else 'INSERT'} ON banking.{table}
          FOR EACH ROW EXECUTE FUNCTION vp09.pause_{phase}();''')
        return table

    def drop_gate(self, table):
        self.sql(f'DROP TRIGGER IF EXISTS vp09_gate ON banking.{table};')
        for name in ['claim','audit']:self.sql(f'DROP FUNCTION IF EXISTS vp09.pause_{name}();')

    def holder(self, key):
        proc=subprocess.Popen(self.cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,env=self.env)
        proc.stdin.write(f"SET application_name='vp09-owned-gate';SELECT pg_advisory_lock({key});SELECT pg_backend_pid();SELECT pg_sleep(600);\n");proc.stdin.flush()
        while True:
            line=proc.stdout.readline().strip()
            if line.isdigit():return proc,int(line)
            assert proc.poll() is None,'Gate failed to start'

    def release(self, holder):
        proc,pid=holder
        self.sql(f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE pid={pid} AND application_name='vp09-owned-gate';")
        try:proc.communicate(timeout=5)
        except subprocess.TimeoutExpired:proc.kill();proc.communicate()

    def blocked(self,key):
        return self.value(f"SELECT COALESCE(jsonb_agg(jsonb_build_object('pid',pid,'waitStart',waitstart)), '[]') FROM pg_locks WHERE locktype='advisory' AND objid={key} AND NOT granted;")

    def transfer(self,corr):
        return self.value(f"SELECT COALESCE(jsonb_agg(jsonb_build_object('id',transfer_id,'reference',reference_no,'status',status,'attemptState',attempt_state,'epoch',attempt_epoch,'owner',attempt_owner,'count',recovery_attempt_count,'leaseUntil',attempt_lease_expires_at,'ageSeconds',extract(epoch FROM clock_timestamp()-created_at),'basis',recovery_t1_policy)), '[]') FROM banking.transfer WHERE correlation_id={quote(corr)};")

    def snapshot(self,corr):
        return self.value(f'''WITH t AS (SELECT * FROM banking.transfer WHERE correlation_id={quote(corr)}),
        a AS (SELECT account_id,available_balance::text,ledger_balance::text FROM banking.account WHERE account_id IN
          (SELECT source_account_id FROM t UNION SELECT destination_account_id FROM t))
        SELECT jsonb_build_object('dbAt',clock_timestamp(),'transfer',(SELECT jsonb_build_object('id',transfer_id,'reference',reference_no,
          'status',status,'state',attempt_state,'epoch',attempt_epoch,'owner',attempt_owner,'count',recovery_attempt_count,'leaseUntil',attempt_lease_expires_at) FROM t),
          'accounts',(SELECT jsonb_agg(to_jsonb(a) ORDER BY account_id) FROM a),
          'ledger',(SELECT COALESCE(jsonb_agg(jsonb_build_object('seq',entry_seq,'side',entry_type,'account',account_id,'amount',e.amount::text,'currency',e.currency,'balanceAfter',balance_after::text) ORDER BY entry_seq),'[]') FROM banking.ledger_entry e JOIN t USING(transfer_id)),
          'movement',(SELECT count(*) FROM banking.account_transfer_movement m JOIN t USING(transfer_id)),
          'idempotency',(SELECT jsonb_build_object('status',i.status,'http',response_status) FROM banking.idempotency_record i JOIN t USING(transfer_id)),
          'reservation',(SELECT jsonb_build_object('state',r.state,'amount',r.amount::text) FROM banking.limit_transfer_reservation r JOIN t USING(transfer_id)),
          'usage',(SELECT COALESCE(jsonb_agg(jsonb_build_object('amount',amount_delta::text,'count',count_delta,'scope',scope)),'[]') FROM banking.limit_transfer_usage_effect u JOIN t USING(transfer_id)),
          'audit',(SELECT COALESCE(jsonb_agg(jsonb_build_object('action',action,'actor',actor_type,'correlation',l.correlation_id) ORDER BY audit_id),'[]') FROM banking.audit_log l JOIN t ON l.entity_id=t.reference_no AND l.entity_type='TRANSFER'),
          'outbox',(SELECT count(*) FROM banking.notification n JOIN t USING(transfer_id)),
          'trace',(SELECT COALESCE(jsonb_agg(to_jsonb(v) ORDER BY at),'[]') FROM vp09.trace v WHERE v.correlation={quote(corr)}));''')

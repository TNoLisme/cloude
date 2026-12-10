// Account-owned, disposable QA provisioning. Not a production lifecycle API.
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createCipheriv, createHmac, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const secrets = JSON.parse(readFileSync(join(homedir(), ".local/share/cloude-qa/vp01/secrets.json")));
const container = "banking-qa-vp01-postgres-1";
assert.equal(execFileSync("docker", ["inspect", "--format", '{{index .Config.Labels "com.docker.compose.project"}}', container], { encoding: "utf8" }).trim(), "banking-qa-vp01");
function sql(text) {
  return execFileSync("docker", ["exec", "-i", container, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking", "-At"], { input: text, encoding: "utf8" }).trim();
}
// Actuator can become available just before ApplicationRunner commits its seed.
assert.equal(sql("SELECT count(*) FROM banking.app_user WHERE username LIKE 'qa-%';"), "6",
  "Wait for LocalQaSeed to commit before provisioning accounts");
function encrypted(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(secrets.APP_PII_AES_KEY_BASE64, "base64"), iv);
  return Buffer.concat([iv, cipher.update(value, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("hex");
}
const rows = [
  ["qa-sender", "000000000013", "ACTIVE"],
  ["qa-receiver", "000000000014", "LOCKED"],
];
let statements = "BEGIN; SELECT pg_advisory_xact_lock(hashtextextended('vp01-fixtures-v1',0));\n";
for (const [username, number, status] of rows) {
  const hash = createHmac("sha256", Buffer.from(secrets.APP_HMAC_KEY_BASE64, "base64")).update(number).digest("hex");
  statements += `INSERT INTO banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4,status,available_balance,ledger_balance)
    SELECT c.customer_id,decode('${encrypted(number)}','hex'),'${hash}','${number.slice(-4)}','${status}',0,0
    FROM banking.customer c JOIN banking.app_user u USING(user_id) WHERE u.username='${username}'
    ON CONFLICT(account_no_hash) DO NOTHING;\n`;
}
sql(statements + "COMMIT;");
const fixture = JSON.parse(sql(`SELECT json_build_object(
 'actors',(SELECT json_agg(x ORDER BY username) FROM (
   SELECT u.user_id::text,username,user_type,c.customer_id::text,
    (SELECT json_agg(role_code ORDER BY role_code) FROM banking.user_role ur JOIN banking.role r USING(role_id) WHERE ur.user_id=u.user_id) roles,
    (SELECT json_agg(privilege_code ORDER BY privilege_code) FROM banking.user_privilege p WHERE p.user_id=u.user_id) privileges
   FROM banking.app_user u LEFT JOIN banking.customer c USING(user_id) WHERE username LIKE 'qa-%') x),
 'accounts',(SELECT json_agg(x ORDER BY account_id) FROM (
   SELECT a.account_id::text,a.customer_id::text,u.username,a.account_no_last4,a.status,a.available_balance::text,a.ledger_balance::text
   FROM banking.account a JOIN banking.customer c USING(customer_id) JOIN banking.app_user u USING(user_id)) x),
 'limitConfigs',(SELECT json_agg(x ORDER BY limit_id) FROM (
   SELECT limit_id::text,customer_id::text,account_id::text,per_transaction_limit::text,daily_limit::text,status,version,created_by::text,approved_by::text
   FROM banking.limit_config) x),
 'migrations',(SELECT json_agg(x ORDER BY installed_rank) FROM (
   SELECT installed_rank,version,script,checksum,success FROM banking.flyway_schema_history) x),
 'database',current_database(),'timezone',current_setting('TimeZone'),
 'runtimeRole',(SELECT rolname FROM pg_roles WHERE rolname='banking_app'),
 'transferCount',(SELECT count(*) FROM banking.transfer));`));
assert.equal(fixture.actors.length, 6);
assert.equal(fixture.accounts.length, 4);
assert.equal(fixture.migrations.at(-1).version, "27");
assert(fixture.migrations.every(x => x.success));
assert.equal(fixture.transferCount, 0, "VP-01 seed must precede business writes");
assert.equal(fixture.actors.find(x => x.username === "qa-checker").privileges[0], "CHECKER");
assert.notEqual(fixture.actors.find(x => x.username === "qa-checker").user_id, fixture.actors.find(x => x.username === "qa-maker").user_id);
assert.equal(fixture.accounts.filter(x => x.username === "qa-sender").length, 2);
assert.equal(fixture.accounts.filter(x => x.status === "LOCKED").length, 1);
writeFileSync(process.argv[2], JSON.stringify(fixture, null, 2) + "\n");
console.log("PASS: 6 actors; 2 customers; 4 accounts including same-owner/other-owner/LOCKED; maker != checker; Flyway V1–V27; no transfers.");

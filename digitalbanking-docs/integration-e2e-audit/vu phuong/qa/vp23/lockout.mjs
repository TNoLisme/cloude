import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [state, output] = process.argv.slice(2);
assert(state && output);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
assert.match(runtime.project, /^banking-qa-vp03-[0-9a-f]{8}$/);
const report = { runtime, status: "FAIL", stages: [] };
const username = "qa-receiver";

function sql(input, variables = {}) {
  return execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql", "-qAtX",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking",
    ...Object.entries(variables).flatMap(([key, value]) => ["-v", key + "=" + value])],
  { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 10000 }).trim();
}

async function login(expected, password) {
  const correlation = randomUUID();
  const response = await fetch("http://127.0.0.1:18190/api/v1/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Correlation-ID": correlation },
    body: JSON.stringify({ username, password }), signal: AbortSignal.timeout(7000),
  });
  assert.equal(response.status, expected);
  assert.equal(response.headers.get("X-Correlation-ID"), correlation);
  assert.equal(response.headers.get("Set-Cookie"), null);
  const body = await response.json();
  assert.equal(body.code, expected === 423 ? "AUTH_ACCOUNT_LOCKED" : "AUTH_INVALID_CREDENTIALS");
  assert.equal(body.correlationId, correlation);
  assert.equal(body.challenge, undefined);
  const actions = sql("SELECT action FROM banking.audit_log WHERE correlation_id=:'trace' ORDER BY audit_id;",
    { trace: correlation }).split("\n");
  return { correlation, status: expected, code: body.code, lockedUntil: body.lockedUntil ?? null, actions };
}

try {
  assert.equal(sql("SELECT count(*) FROM banking.auth_attempt;"), "0", "Expected a fresh QA DB");
  const userId = sql("SELECT user_id FROM banking.app_user WHERE username='qa-receiver';");
  assert.match(userId, /^\d{1,19}$/);
  sql(`INSERT INTO banking.auth_attempt(user_id,attempt_type,outcome,reason_code,correlation_id,attempted_at)
       VALUES (:'user','LOGIN','LOCKED','WRONG_PASSWORD','vp23-historical',now()-interval '25 hours'),
              (:'user','LOGIN','LOCKED','ACCOUNT_LOCKED','vp23-denial-during-lock',now());`, { user: userId });
  // Prime four failures without consuming the real password/IP rate limit on repeated test setup.
  for (let iteration = 1; iteration <= 3; iteration++) {
    sql("UPDATE banking.app_user SET failed_attempt_count=4 WHERE user_id=:'user' AND status='ACTIVE';", { user: userId });
    const denied = await login(423, "BadSyntheticPassword");
    assert.deepEqual(denied.actions, ["AUTH_LOGIN_FAILED", "AUTH_ACCOUNT_LOCKED"]);
    report.stages.push({ ...denied, lockNumber: iteration });
    if (iteration < 3) {
      assert(Date.parse(denied.lockedUntil) > Date.now());
      sql("UPDATE banking.app_user SET locked_until=now()-interval '1 second' WHERE user_id=:'user';", { user: userId });
      const afterExpiry = await login(401, "BadSyntheticPassword");
      assert.deepEqual(afterExpiry.actions, ["AUTH_LOGIN_FAILED"]);
      report.stages.push(afterExpiry);
    } else {
      assert.equal(denied.lockedUntil, null);
    }
  }
  const finalDenial = await login(423, secrets.APP_QA_PASSWORD);
  assert.deepEqual(finalDenial.actions, ["AUTH_LOGIN_FAILED"]);
  assert.equal(finalDenial.lockedUntil, null);
  report.stages.push(finalDenial);
  report.database = JSON.parse(sql(`
    SELECT jsonb_build_object('status',u.status,'lockExpires',u.locked_until,
      'sessions',(SELECT count(*) FROM banking.session s WHERE s.user_id=u.user_id),
      'challenges',(SELECT count(*) FROM banking.auth_challenge h WHERE h.user_id=u.user_id),
      'newLocks',(SELECT count(*) FROM banking.auth_attempt a WHERE a.user_id=u.user_id
        AND a.attempt_type='LOGIN' AND a.outcome='LOCKED' AND a.reason_code='WRONG_PASSWORD'
        AND a.attempted_at>now()-interval '24 hours'))
    FROM banking.app_user u WHERE u.user_id=:'user';`, { user: userId }));
  assert.deepEqual(report.database, { status: "LOCKED", lockExpires: null, sessions: 0, challenges: 0, newLocks: 3 });
  report.status = "PASS";
} finally {
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
}

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const [state, output] = process.argv.slice(2);
assert(state && output);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json"), "utf8"));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json"), "utf8"));
assert.match(runtime.project, /^banking-qa-vp03-[0-9a-f]{8}$/);
const report = { runtime, phase: "login", status: "FAIL", checks: [] };
mkdirSync(output);
const api = "http://127.0.0.1:18190/api/v1";

function sql(input) {
  return execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql",
    "-qAtX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"],
    { input, encoding: "utf8" }).trim();
}
function events(correlation) {
  assert.match(correlation, /^[a-f0-9-]{36}$/);
  return JSON.parse(sql(`BEGIN READ ONLY;
    SELECT coalesce(jsonb_agg(jsonb_build_object('auditId', audit_id::text, 'action', action, 'entityType', entity_type,
       'entityId', entity_id, 'actorType', actor_type, 'actorRole', actor_role, 'outcome', outcome,
       'reason', after_state->>'reasonCode') ORDER BY audit_id),'[]')
    FROM banking.audit_log WHERE correlation_id='${correlation}'; COMMIT;`));
}

function browserSession() {
  let cookie;
  let csrf;
  return async (path, expected, body, { allowRateWait = false } = {}) => {
    const correlation = randomUUID();
    const headers = { "X-Correlation-ID": correlation,
      ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }) };
    const options = {
      headers, method: body === undefined ? "GET" : "POST",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    };
    let response = await fetch(api + path, options);
    if (allowRateWait && response.status === 429) {
      const waitSeconds = Number(response.headers.get("Retry-After"));
      assert(waitSeconds > 0 && waitSeconds <= 60);
      await delay(waitSeconds * 1000 + 250);
      response = await fetch(api + path, options);
    }
    assert.equal(response.status, expected, path);
    const cookieHeader = response.headers.getSetCookie().find(v => v.startsWith("DB_SESSION="));
    if (cookieHeader) cookie = cookieHeader.split(";")[0];
    const result = response.status === 204 ? {} : await response.json();
    if (result.session?.csrfToken) csrf = result.session.csrfToken;
    return { result, correlation };
  };
}

async function otp(mailbox, correlation) {
  const response = await fetch("http://127.0.0.1:18191/messages?destination=" + mailbox, {
    headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN }, signal: AbortSignal.timeout(2500),
  });
  assert.equal(response.status, 200);
  const match = (await response.json()).find(x => x.type === "OTP" && x.correlationId === correlation);
  assert(match?.otp);
  return match.otp;
}

async function startLogin(request, username, phone) {
  const challenge = await request("/auth/login", 202, { username, password: secrets.APP_QA_PASSWORD }, { allowRateWait: true });
  return { challengeId: challenge.result.challenge.challengeId, otp: await otp(phone, challenge.correlation) };
}

function track(label, correlation, expected, statuses = {}) {
  const observed = events(correlation);
  assert.deepEqual(observed.map(x => x.action), expected, label);
  report.checks.push({ label, correlation, ...statuses, events: observed });
  return observed;
}

async function login(username, phone) {
  const request = browserSession();
  const challenge = await startLogin(request, username, phone);
  const verified = await request("/auth/otp/verify", 200, challenge);
  const [event] = track("login " + username, verified.correlation, ["AUTH_LOGIN_SUCCESS"], { status: 200 });
  assert.equal(event.outcome, "SUCCESS");
  assert.equal(event.entityId, verified.result.user.userId);
  return { request, user: verified.result.user };
}

try {
  const customer = await login("qa-sender", "0900000011");
  const maker = await login("qa-maker", "0900000021");
  const admin = await login("qa-admin", "0900000022");
  const auditor = await login("qa-auditor", "0900000024");

  report.phase = "C3 denials";
  const accountB = sql(`SELECT a.account_id FROM banking.account a JOIN banking.customer c USING(customer_id)
     JOIN banking.app_user u USING(user_id) WHERE u.username='qa-receiver';`);
  assert.match(accountB, /^[1-9][0-9]{0,18}$/);
  for (const [actor, path, expectedResource, body] of [
    [maker, "/limits", "LIMIT_CONFIG"],
    [customer, "/limits?accountId=" + accountB, "ACCOUNT"],
    [auditor, "/admin/approvals", "APPROVAL_REQUEST"],
    [auditor, "/admin/approvals/99999", "APPROVAL_REQUEST"],
    [customer, "/fraud-flags", "FRAUD_FLAG"],
    [auditor, "/fraud-flags/99999/review", "FRAUD_FLAG", { decision: "BLOCK" }],
    [admin, "/fraud-flags/99999/review", "FRAUD_FLAG", { decision: "ALLOW" }],
    [customer, "/audit", "AUDIT_LOG"],
    [customer, "/audit/99999", "AUDIT_LOG"],
    [maker, "/audit/export?format=CSV", "AUDIT_LOG"],
  ]) {
    const denied = await actor.request(path, 403, body);
    const [row] = track(path, denied.correlation, ["SECURITY_ACCESS_DENIED"], { status: 403 });
    assert.equal(row.entityType, expectedResource);
    assert.equal(row.outcome, "REJECTED");
    const detail = await auditor.request("/audit/" + row.auditId, 200);
    assert.equal(detail.result.afterState.reasonCode, row.reason);
  }

  report.phase = "logout";
  const loggedOut = await customer.request("/auth/logout", 204, {});
  const [logout] = track("logout", loggedOut.correlation, ["AUTH_SESSION_LOGOUT"], { status: 204 });
  assert.match(logout.entityId, /^[1-9][0-9]{0,18}$/);
  assert.equal(sql("SELECT status FROM banking.session WHERE session_id=" + logout.entityId), "LOGGED_OUT");
  await customer.request("/auth/session", 401);

  report.phase = "failed login and lockout";
  const anonymous = browserSession();
  const unknown = await anonymous("/auth/login", 401,
    { username: "qa-no-such-auth-user", password: "Synthetic-invalid-credential" }, { allowRateWait: true });
  const [unknownEvent] = track("unknown password login", unknown.correlation, ["AUTH_LOGIN_FAILED"], { status: 401 });
  assert.equal(unknownEvent.actorType, "SYSTEM");
  assert.match(unknownEvent.entityId, /^anon:[a-zA-Z0-9_-]{43}$/);
  for (let n = 1; n <= 5; n++) {
    const status = n === 5 ? 423 : 401;
    const failure = await anonymous("/auth/login", status,
      { username: "qa-receiver", password: "Synthetic-invalid-credential" }, { allowRateWait: true });
    track("known wrong password #" + n, failure.correlation,
      n === 5 ? ["AUTH_LOGIN_FAILED", "AUTH_ACCOUNT_LOCKED"] : ["AUTH_LOGIN_FAILED"], { status });
  }
  assert.equal(sql("SELECT status FROM banking.app_user WHERE username='qa-receiver'"), "LOCKED");

  report.phase = "audit writer faults";
  const checker = browserSession();
  const challenge = await startLogin(checker, "qa-checker", "0900000023");
  const before = sql(`SELECT count(*) FROM banking.session s JOIN banking.app_user u USING (user_id)
    WHERE u.username='qa-checker';`);
  sql("ALTER TABLE banking.audit_log ADD CONSTRAINT vp18_c2_fault CHECK (action <> 'AUTH_LOGIN_SUCCESS') NOT VALID;");
  try {
    const rejected = await checker("/auth/otp/verify", 500, challenge);
    assert.equal(rejected.result.code, "AUDIT_WRITE_FAILED");
    track("C2 failure: session rollback", rejected.correlation, ["AUTH_LOGIN_FAILED"], { status: 500 });
    assert.equal(sql(`SELECT count(*) FROM banking.session s JOIN banking.app_user u USING (user_id)
      WHERE u.username='qa-checker';`), before);
  } finally {
    sql("ALTER TABLE banking.audit_log DROP CONSTRAINT vp18_c2_fault;");
  }
  const retried = await checker("/auth/otp/verify", 200, challenge);
  track("C2 restored: same OTP completes", retried.correlation, ["AUTH_LOGIN_SUCCESS"], { status: 200 });
  sql("ALTER TABLE banking.audit_log ADD CONSTRAINT vp18_c3_fault CHECK (action <> 'SECURITY_ACCESS_DENIED') NOT VALID;");
  try {
    const rejected = await auditor.request("/admin/approvals", 403);
    track("C3 fault: denial remains 403", rejected.correlation, [], { status: 403 });
  } finally {
    sql("ALTER TABLE banking.audit_log DROP CONSTRAINT vp18_c3_fault;");
  }
  assert.equal(sql(`SELECT count(*) FROM (
       SELECT prev_hash, lag(record_hash) OVER (ORDER BY audit_id) AS preceding
       FROM banking.audit_log) chain WHERE prev_hash IS DISTINCT FROM coalesce(preceding, repeat('0', 64));`), "0");
  assert.equal(sql(`SELECT NOT has_table_privilege('banking_app','banking.audit_log','DELETE,UPDATE,TRUNCATE');`), "t");
  report.directLinkageAndAppendOnly = true;
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
}

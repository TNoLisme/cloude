import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [state, output] = process.argv.slice(2);
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
assert.match(runtime.project, /^banking-qa-vp03-[a-f0-9]{8}$/);
mkdirSync(output);
const report = { runtime, status: "FAIL", checks: [], vectors: [] };
async function session(username, phone) {
  const trace = randomUUID();
  const login = await fetch("http://127.0.0.1:18190/api/v1/auth/login", { method: "POST",
    headers: { "Content-Type": "application/json", "X-Correlation-ID": trace },
    body: JSON.stringify({ username, password: secrets.APP_QA_PASSWORD }) });
  assert.equal(login.status, 202);
  const { challenge } = await login.json();
  const mailbox = await fetch("http://127.0.0.1:18191/messages?destination=" + phone,
    { headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN } });
  const otp = (await mailbox.json()).find(row => row.type === "OTP" && row.correlationId === trace).otp;
  const verify = await fetch("http://127.0.0.1:18190/api/v1/auth/otp/verify", { method: "POST",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ challengeId: challenge.challengeId, otp }) });
  assert.equal(verify.status, 200);
  return { cookie: verify.headers.get("set-cookie").split(";")[0], csrf: (await verify.json()).session.csrfToken };
}
function audit(trace) {
  assert.match(trace, /^[a-f0-9-]{36}$/);
  return JSON.parse(execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql", "-qAtX",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"], {
    input: `BEGIN READ ONLY; SELECT coalesce(jsonb_agg(jsonb_build_object('action',action,'outcome',outcome,
      'entityType',entity_type) ORDER BY audit_id),'[]') FROM banking.audit_log WHERE correlation_id='${trace}'; COMMIT;`,
    encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 10000 }).trim());
}
async function deny(actor, method, path) {
  const trace = randomUUID();
  const response = await fetch("http://127.0.0.1:18190/api/v1" + path, { method,
    headers: { Cookie: actor.cookie, "X-CSRF-Token": actor.csrf, "X-Correlation-ID": trace,
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
    ...(method === "POST" ? { body: "{}" } : {}) });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("x-correlation-id"), trace);
  assert.equal((await response.json()).code, "AUTH_FORBIDDEN");
  const rows = audit(trace);
  return { method, path, status: 403, correlationId: trace, audit: rows,
    durableC3: rows.length === 1 && rows[0].action === "SECURITY_ACCESS_DENIED"
      && rows[0].outcome === "REJECTED" && rows[0].entityType === "APPROVAL_REQUEST" };
}
try {
  const customer = await session("qa-sender", "0900000011");
  const control = await deny(customer, "GET", "/admin/approvals");
  assert(control.durableC3, "Control read denial must prove healthy durable Audit wiring");
  report.checks.push({ name: "healthy C3 control", ...control });
  for (const path of ["/admin/limits", "/admin/roles"]) report.vectors.push(await deny(customer, "POST", path));
  const maker = await session("qa-maker", "0900000021");
  for (const path of ["/admin/limits/999999999/approve", "/admin/roles/999999999/approve"])
    report.vectors.push(await deny(maker, "POST", path));
  report.status = report.vectors.every(row => row.durableC3) ? "PASS" : "FAIL";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
}
process.exitCode = report.status === "PASS" ? 0 : 1;

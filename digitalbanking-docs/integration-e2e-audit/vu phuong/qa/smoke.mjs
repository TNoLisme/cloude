// Node 22.14.0. Loopback-only VP-01 read/auth smoke; no transfer writes.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const out = process.argv[2];
mkdirSync(out, { recursive: true });
const secrets = JSON.parse(readFileSync(join(homedir(), ".local/share/cloude-qa/vp01/secrets.json")));
const origin = "http://127.0.0.1:5181";
const backend = "http://127.0.0.1:18180";
const mailbox = "http://127.0.0.1:18181";
const events = [];
async function otp(phone) {
  const response = await fetch(`${mailbox}/messages?destination=${phone}`, { headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN } });
  assert.equal(response.status, 200);
  const message = (await response.json()).find(x => x.type === "OTP");
  assert(message, "OTP delivery missing");
  return message.otp;
}
async function actor(username, phone, role, customer) {
  let cookie;
  async function request(path, expected, payload, extra = {}) {
    const correlationId = randomUUID();
    const response = await fetch(`${origin}/api/v1${path}`, {
      method: payload ? "POST" : "GET",
      headers: { Origin: origin, "X-Correlation-ID": correlationId,
        ...(payload ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}), ...extra },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    const issued = response.headers.getSetCookie().find(x => x.startsWith("DB_SESSION="));
    if (issued) cookie = issued.split(";")[0];
    events.push({ actor: username, path, method: payload ? "POST" : "GET", expected, actual: response.status, correlationId, responseCorrelationId: response.headers.get("x-correlation-id") });
    assert.equal(response.status, expected, `${username} ${path}`);
    assert.equal(response.headers.get("x-correlation-id"), correlationId);
    return response.status === 204 ? null : response.json();
  }
  const challenge = await request("/auth/login", 202, { username, password: secrets.APP_QA_PASSWORD, deviceFingerprint: randomUUID() });
  const auth = await request("/auth/otp/verify", 200, { challengeId: challenge.challenge.challengeId, otp: await otp(phone) });
  const session = await request("/auth/session", 200);
  assert(session.user.roles.includes(role), `${username} role mismatch`);
  if (customer) {
    const profile = await request("/customers/me", 200);
    const accounts = await request("/accounts", 200);
    assert.equal(profile.customerId, session.user.customerId);
    assert.equal(accounts.items.length, 2);
    const limits = await request(`/limits?accountId=${accounts.items[0].accountId}`, 200);
    assert(limits, "Limit read required");
  } else if (role === "ADMIN" || role === "AUDITOR") {
    await request("/health", 200);
  }
  await request("/auth/logout", 204, {}, { "X-CSRF-Token": session.session.csrfToken });
  await request("/auth/session", 401);
  return { username, userId: auth.user.userId, customerId: auth.user.customerId,
    roles: auth.user.roles, privileges: auth.user.privileges };
}
const report = { startedAt: new Date().toISOString(), origin, backend, events, actors: [] };
try {
  const health = await fetch(`${backend}/actuator/health`);
  assert.equal(health.status, 200);
  report.health = await health.json();
  assert.equal(report.health.status, "UP");
  const denied = await fetch(`${backend}/api/v1/auth/login`, { method: "POST", headers: { Origin: "http://untrusted.invalid", "Content-Type": "application/json" }, body: "{}" });
  assert.equal(denied.status, 403);
  report.untrustedOrigin = { status: denied.status };
  for (const args of [
    ["qa-sender", "0900000011", "CUSTOMER", true],
    ["qa-receiver", "0900000012", "CUSTOMER", true],
    ["qa-maker", "0900000021", "OPERATIONS", false],
    ["qa-admin", "0900000022", "ADMIN", false],
    ["qa-checker", "0900000023", "ADMIN", false],
    ["qa-auditor", "0900000024", "AUDITOR", false],
  ]) report.actors.push(await actor(...args));
  assert(report.actors.find(x => x.username === "qa-checker").privileges.includes("CHECKER"));
  report.result = "PASS";
} finally {
  report.finishedAt = new Date().toISOString();
  writeFileSync(join(out, "http-smoke.json"), JSON.stringify(report, null, 2) + "\n");
}
console.log("PASS: health, allowed/denied Origin, 6 actors login→OTP→session→scope reads→logout→401; no money writes.");

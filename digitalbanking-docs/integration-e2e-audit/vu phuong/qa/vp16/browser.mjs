import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const [state, output] = process.argv.slice(2);
assert(state && output && process.env.VP03_PLAYWRIGHT_MODULE);
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
const origin = "http://127.0.0.1:5189";
const prefix = "/api/v1";
const viewport = { width: 1440, height: 900 };
const timezoneId = "Asia/Ho_Chi_Minh";
mkdirSync(output);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { runtime, viewport, timezoneId, browser: browser.version(), status: "FAIL", phase: "login", actions: [] };

async function mailboxOtp(phone, correlationId) {
  const url = "http://127.0.0.1:18191/messages?destination=" + phone;
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(url, { headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN },
      signal: AbortSignal.timeout(2500) });
    assert.equal(response.status, 200);
    const message = (await response.json()).find(x => x.type === "OTP" && x.correlationId === correlationId);
    if (message) return message.otp;
    await delay(200);
  }
  throw new Error("No synthetic OTP for the request");
}

async function session(username, phone) {
  const context = await browser.newContext({ locale: "vi-VN", timezoneId, viewport });
  let csrf;
  async function call(path, status, payload, extra = {}) {
    const correlationId = randomUUID();
    const response = await context.request.fetch(origin + prefix + path, {
      method: payload === undefined ? "GET" : "POST",
      headers: { Origin: origin, "X-Correlation-ID": correlationId,
        ...(csrf ? { "X-CSRF-Token": csrf } : {}), ...extra },
      data: payload,
    });
    assert.equal(response.status(), status, username + " " + path);
    const correlations = response.headers()["x-correlation-id"]?.split(",").map(value => value.trim());
    assert(correlations?.length && correlations.every(value => value === correlationId));
    return { body: await response.json(), correlationId };
  }
  const login = await call("/auth/login", 202, { username, password: secrets.APP_QA_PASSWORD });
  await call("/auth/otp/verify", 200, { challengeId: login.body.challenge.challengeId,
    otp: await mailboxOtp(phone, login.correlationId) });
  const auth = (await call("/auth/session", 200)).body;
  csrf = auth.session.csrfToken;
  return {
    context,
    call,
    user: auth.user,
    async mutate(path, status, payload) {
      // The workspace also bootstraps the session and rotates its CSRF token.
      csrf = (await call("/auth/session", 200)).body.session.csrfToken;
      const key = { "Idempotency-Key": randomUUID() };
      const pending = await call(path, 428, payload, key);
      assert.equal(pending.body.code, "STEP_UP_REQUIRED");
      assert.equal(pending.body.challenge.purpose, "SENSITIVE_ACTION");
      const challengeId = pending.body.challenge.challengeId;
      await call("/auth/step-up/verify", 200,
        { challengeId, method: "OTP", otp: await mailboxOtp(phone, pending.correlationId) });
      const result = await call(path, status, payload, { ...key, "X-Step-Up-Challenge": challengeId });
      report.actions.push({ actor: username, path, status, correlationId: result.correlationId });
      return result.body;
    },
  };
}

assert.match(runtime.project, /^banking-qa-vp03-[a-f0-9]{8}$/);
function sql(statement) {
  return execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql",
    "-qAtX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"],
    { input: statement, encoding: "utf8" }).trim();
}
function ruleVersions() {
  return JSON.parse(sql(`BEGIN READ ONLY; SELECT jsonb_agg(jsonb_build_object(
    'code',rule_code,'version',version,'threshold',threshold_amount::text,'frequency',threshold_count,
    'windowSeconds',window_seconds,'severity',severity,'from',effective_from,'to',effective_to,
    'autoBlock',auto_block,'enabled',enabled) ORDER BY rule_code,version)
    FROM banking.fraud_rule_config; COMMIT;`));
}
function transferEvidence(reference) {
  assert.match(reference, /^TXN[0-9]{8}[A-Z0-9]{8,20}$/);
  return JSON.parse(sql(`BEGIN READ ONLY; SELECT jsonb_build_object(
    'status',t.status,'amount',t.amount::text,'failureCode',t.failure_code,
    'ledgerCount',(SELECT count(*) FROM banking.ledger_entry l WHERE l.transfer_id=t.transfer_id),
    'effectCount',(SELECT count(*) FROM banking.limit_transfer_usage_effect e WHERE e.transfer_id=t.transfer_id),
    'flags',(SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',f.flag_id::text,'code',f.rule_code,'version',f.rule_version,'status',f.status,'severity',f.severity,
      'threshold',f.matched_value->>'thresholdAmount',
      'audit',(SELECT count(*) FROM banking.audit_log a WHERE a.action='FRAUD_FLAG_CREATED'
          AND a.entity_type='FRAUD_FLAG' AND a.entity_id=f.flag_id::text))), '[]')
        FROM banking.fraud_flag f WHERE f.transfer_id=t.transfer_id))
   FROM banking.transfer t WHERE t.reference_no='${reference}'; COMMIT;`));
}
async function postTransfer(actor, phone, sourceId, destinationId, amount, expected) {
  const key = { "Idempotency-Key": randomUUID() };
  const body = { sourceAccountId: sourceId, destination: { accountId: destinationId }, amount, currency: "VND" };
  if (expected === 422) {
    const denied = await actor.call("/transfers", 422, body, key);
    assert.equal(denied.body.code, "LIMIT_EXCEEDED");
    assert.equal(denied.body.reference, undefined);
    return { amount, status: 422, code: denied.body.code, correlationId: denied.correlationId };
  }
  const pending = await actor.call("/transfers", 428, body, key);
  assert.equal(pending.body.challenge.purpose, "TRANSFER_STEP_UP");
  const challengeId = pending.body.challenge.challengeId;
  await actor.call("/auth/step-up/verify", 200,
    { challengeId, method: "OTP", otp: await mailboxOtp(phone, pending.correlationId) });
  const result = await actor.call("/transfers", expected, body, key);
  let facts;
  if (result.body.reference) facts = transferEvidence(result.body.reference);
  return { reference: result.body.reference ?? null, code: result.body.code ?? null,
    failureCode: result.body.failureCode ?? null, amount, status: expected, correlationId: result.correlationId, facts };
}

try {
  report.phase = "rules";
  const rules = ruleVersions();
  const [v1,v2] = rules.filter(r => r.code === "LARGE_VALUE_TRANSFER");
  assert.deepEqual([v1.threshold, v2.threshold], ["10000000.00", "50000000.00"]);
  assert.equal(v1.to, v2.from);
  assert.equal(v2.to, null);
  assert.equal(v2.version, 2);
  assert.equal(v2.autoBlock, false);
  assert.equal(v2.severity, "HIGH");
  assert(rules.some(r => r.code === "HIGH_FREQUENCY_TRANSFER" && r.frequency === 5 && r.windowSeconds === 600));
  report.rules = rules;

  report.phase = "approve QA limit";
  const customer = await session("qa-sender", "0900000011");
  const receiver = await session("qa-receiver", "0900000012");
  const maker = await session("qa-maker", "0900000021");
  const checker = await session("qa-checker", "0900000023");
  const source = (await customer.call("/accounts", 200)).body.items[0].accountId;
  const target = (await receiver.call("/accounts", 200)).body.items[0].accountId;
  assert.match(source, /^[1-9][0-9]{0,18}$/);
  sql(`UPDATE banking.account SET available_balance=160000000.00, ledger_balance=160000000.00
    WHERE account_id=${source} AND account_no_last4='0011'
      AND NOT EXISTS (SELECT 1 FROM banking.transfer);`);
  const proposed = await maker.mutate("/admin/limits", 201, {
    customerId: customer.user.customerId, perTransactionLimit: "50000000.00", dailyLimit: "100000000.00",
    currency: "VND", reason: "VP-16 QA approved limits",
  });
  const approved = await checker.mutate("/admin/limits/" + proposed.approvalId + "/approve", 200, { decision: "APPROVE" });
  assert.equal(approved.status, "APPLIED");
  const limit = (await customer.call("/limits", 200)).body;
  assert.equal(limit.effectivePerTransactionLimit, "50000000.00");
  assert.equal(limit.effectiveRemainingDaily, "100000000.00");
  report.approvedLimit = { version: limit.items[0].version, perTransaction: limit.effectivePerTransactionLimit, daily: limit.effectiveRemainingDaily };

  report.phase = "transfer thresholds";
  const above = await postTransfer(customer, "0900000011", source, target, "50000000.01", 422);
  assert((above.failureCode ?? above.code) === "LIMIT_EXCEEDED");
  if (above.facts) {
    assert.deepEqual(above.facts.flags, []);
    assert.equal(above.facts.ledgerCount, 0);
    assert.equal(above.facts.effectCount, 0);
  }
  const below = await postTransfer(customer, "0900000011", source, target, "49999999.99", 201);
  const threshold = await postTransfer(customer, "0900000011", source, target, "50000000.00", 201);
  const otpOnly = await postTransfer(receiver, "0900000012", target, source, "10000000.00", 201);
  for (const result of [below, threshold, otpOnly]) {
    assert.equal(result.facts.ledgerCount, 2);
    assert.equal(result.facts.effectCount, 1);
  }
  assert.deepEqual(below.facts.flags, []);
  assert.deepEqual(otpOnly.facts.flags, []);
  assert.equal(threshold.facts.status, "COMPLETED");
  assert.equal(threshold.facts.flags.length, 1);
  const flag = threshold.facts.flags[0];
  assert.deepEqual({ ...flag, id: "ignored" }, { id: "ignored", code: "LARGE_VALUE_TRANSFER",
    version: 2, status: "OPEN", severity: "HIGH", threshold: "50000000.00", audit: 1 });
  report.transfers = { above, below, threshold, otpOnly };

  report.phase = "staff flag list";
  for (const actor of [maker, checker]) {
    const page = await actor.context.newPage();
    const [response] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === prefix + "/fraud-flags"),
      page.goto(origin + "/staff/risk"),
    ]);
    assert.equal(response.status(), 200);
    assert.equal(response.fromServiceWorker(), false);
    const body = await response.json();
    const item = body.items.find(x => x.flagId === flag.id);
    assert.equal(item.transferReference, threshold.reference);
    assert.equal(item.rule.code, "LARGE_VALUE_TRANSFER");
    assert.equal(item.rule.version, 2);
    await page.getByRole("button", { name: "#" + flag.id, exact: true }).click();
    await page.getByText(threshold.reference, { exact: true }).waitFor();
    await page.screenshot({ path: join(output, "staff-flag-" + actor.user.roles[0].toLowerCase() + ".png"), fullPage: true });
  }
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

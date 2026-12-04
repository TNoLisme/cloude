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
function snapshot() {
  return JSON.parse(sql(readFileSync(new URL("../vp14/snapshot.sql", import.meta.url), "utf8")));
}
function oneAudit(flagId, decision, correlation) {
  assert.match(flagId, /^[0-9]+$/);
  assert.match(correlation, /^[0-9a-f-]{36}$/);
  assert.match(decision, /^(ALLOW|BLOCK|ESCALATE|CLOSE)$/);
  return sql(`BEGIN READ ONLY; SELECT count(*) FROM banking.audit_log WHERE action='FRAUD_FLAG_REVIEWED'
    AND entity_type='FRAUD_FLAG' AND entity_id='${flagId}' AND correlation_id='${correlation}'
    AND after_state->>'decision'='${decision}'; COMMIT;`) === "1";
}
async function seed() {
  assert.equal(sql("SELECT count(*) FROM banking.transfer;"), "0");
  const sender = await session("qa-sender", "0900000011");
  const recipient = await session("qa-receiver", "0900000012");
  const source = (await sender.call("/accounts", 200)).body.items[0].accountId;
  const destination = (await recipient.call("/accounts", 200)).body.items[0].accountId;
  for (let n = 0; n < 5; n++) {
    const result = await sender.call("/transfers", 201, {
      sourceAccountId: source, destination: { accountId: destination },
      amount: "2500.00", currency: "VND", description: "VP-17 synthetic review fixture",
    }, { "Idempotency-Key": randomUUID() });
    assert.equal(result.body.status, "COMPLETED");
  }
  // Test-only seeded flags on real completed transfers, to isolate review from threshold generation.
  const flags = JSON.parse(sql(`
    WITH inserted AS (INSERT INTO banking.fraud_flag(transfer_id,rule_code,rule_version,severity,correlation_id)
       SELECT transfer_id,'LARGE_VALUE_TRANSFER',2,'HIGH','vp17-review-fixture'
       FROM banking.transfer WHERE description='VP-17 synthetic review fixture' ORDER BY transfer_id
       RETURNING flag_id)
    SELECT jsonb_agg(flag_id::text ORDER BY flag_id) FROM inserted;`));
  assert.equal(flags.length, 5);
  for (let n = 0; n < 30 && sql("SELECT count(*) FROM banking.notification WHERE status IN ('PENDING','RETRYING');") !== "0"; n++)
    await delay(250);
  return { flags, sender };
}
async function risk(actor) {
  const page = await actor.context.newPage();
  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === prefix + "/fraud-flags"),
    page.goto(origin + "/staff/risk"),
  ]);
  assert.equal(response.status(), 200);
  assert.equal(response.fromServiceWorker(), false);
  return page;
}
async function pick(page, id) {
  await page.getByRole("button", { name: "#" + id, exact: true }).click();
  return page.getByRole("main");
}
async function dialog(page, id, decision) {
  await pick(page, id);
  await page.getByRole("button", { name: "Thẩm định cờ", exact: true }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Quyết định", { exact: true }).selectOption(decision);
  await modal.getByLabel("Ghi chú nội bộ", { exact: true }).fill("Đối chiếu giao dịch QA");
  return modal;
}
const terminal = { ALLOW: "ALLOWED", BLOCK: "BLOCKED", ESCALATE: "UNDER_REVIEW", CLOSE: "CLOSED" };
async function approve(page, id, decision, screenshot) {
  const modal = await dialog(page, id, decision);
  const path = prefix + "/fraud-flags/" + id + "/review";
  const [r] = await Promise.all([
    page.waitForResponse(x => new URL(x.url()).pathname === path && x.request().method() === "POST"),
    modal.getByRole("button", { name: "Xác nhận quyết định" }).evaluate(btn => { btn.click(); btn.click(); }),
  ]);
  assert.equal(r.status(), 200);
  const body = await r.json();
  assert.equal(body.status, terminal[decision]);
  assert(body.reviewedAt && body.reviewedBy.userId);
  const correlation = (r.headers()["x-correlation-id"] ?? "").split(",")[0].trim();
  assert(oneAudit(id, decision, correlation));
  report.actions.push({ flagId: id, decision, status: body.status, http: 200, correlation, auditC2: true });
  await page.getByText("Người thẩm định", { exact: true }).waitFor();
  if (screenshot) await page.screenshot({ path: join(output, screenshot), fullPage: true });
}
async function readBack(page, id, status) {
  const [r] = await Promise.all([
    page.waitForResponse(x => new URL(x.url()).pathname === prefix + "/fraud-flags" && x.request().method() === "GET"),
    page.reload(),
  ]);
  assert.equal(r.status(), 200);
  const found = (await r.json()).items.find(x => x.flagId === id);
  assert.equal(found.status, status);
  await pick(page, id);
  if (status !== "UNDER_REVIEW")
    assert.equal(await page.getByRole("button", { name: "Thẩm định cờ", exact: true }).count(), 0);
}

try {
  report.phase = "fixtures";
  const { flags, sender } = await seed();
  const before = snapshot();
  const operator = await session("qa-maker", "0900000021");
  const independent = await session("qa-maker", "0900000021");
  const admin = await session("qa-admin", "0900000022");
  const auditor = await session("qa-auditor", "0900000024");
  const page = await risk(operator);

  report.phase = "review";
  // Use an OPEN filter and verify it remains selected when the reviewed item leaves the list.
  await page.getByRole("combobox", { name: "Trạng thái cờ" }).press("ArrowDown");
  await page.locator(".ant-select-dropdown:visible .ant-select-item-option-content").getByText("OPEN", { exact: true }).click();
  await approve(page, flags[0], "ALLOW", "01-allowed.png");
  assert.match(await page.locator(".ant-select-selection-item").first().innerText(), /OPEN/);
  await readBack(page, flags[0], "ALLOWED");
  await approve(page, flags[1], "BLOCK", "02-blocked.png");
  await readBack(page, flags[1], "BLOCKED");
  await approve(page, flags[2], "ESCALATE", "03-escalated.png");
  await readBack(page, flags[2], "UNDER_REVIEW");
  await approve(page, flags[2], "CLOSE", "04-closed.png");
  await readBack(page, flags[2], "CLOSED");

  report.phase = "stale modal";
  const stale = await dialog(page, flags[3], "ALLOW");
  const stalePath = "/fraud-flags/" + flags[3] + "/review";
  await independent.call(stalePath, 200, { decision: "CLOSE" });
  const [conflict] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === prefix + stalePath && r.request().method() === "POST"),
    stale.getByRole("button", { name: "Xác nhận quyết định" }).click(),
  ]);
  assert.equal(conflict.status(), 409);
  await stale.getByText(/Trạng thái cờ đã đổi/).waitFor();
  await stale.getByRole("button", { name: "Đọc lại trạng thái" }).click();
  await stale.getByText(/Đã đọc lại trạng thái/).waitFor();
  assert(await stale.getByRole("button", { name: "Xác nhận quyết định" }).isDisabled());
  await stale.getByRole("button", { name: "Đóng", exact: true }).click();
  report.stale409 = true;

  report.phase = "response loss";
  const lost = await dialog(page, flags[4], "BLOCK");
  const lostPath = prefix + "/fraud-flags/" + flags[4] + "/review";
  let sent = 0;
  let responseCorrelation;
  await page.route("**" + lostPath, async route => {
    sent++;
    const actual = await route.fetch();
    assert.equal(actual.status(), 200);
    responseCorrelation = (actual.headers()["x-correlation-id"] ?? "").split(",")[0].trim();
    await route.abort();
  });
  await lost.getByRole("button", { name: "Xác nhận quyết định" }).click();
  await lost.getByText(/Kết quả chưa được xác nhận/).waitFor();
  await lost.getByRole("button", { name: "Đọc lại trạng thái" }).click();
  await lost.getByText(/Đã đọc lại trạng thái/).waitFor();
  assert(await lost.getByRole("button", { name: "Xác nhận quyết định" }).isDisabled());
  assert.equal(sent, 1);
  assert(oneAudit(flags[4], "BLOCK", responseCorrelation));
  await lost.getByRole("button", { name: "Đóng", exact: true }).click();
  report.lostResponse = { sent, correlation: responseCorrelation, terminalAfterRead: true };

  report.phase = "roles and snapshot";
  for (const actor of [admin, auditor]) {
    const read = await risk(actor);
    await pick(read, flags[0]);
    assert.equal(await read.getByRole("button", { name: "Thẩm định cờ", exact: true }).count(), 0);
    const separate = await session(actor.user.displayName, actor.user.roles.includes("ADMIN") ? "0900000022" : "0900000024");
    const denied = await separate.call("/fraud-flags/" + flags[0] + "/review", 403, { decision: "ALLOW" });
    report.actions.push({ role: actor.user.roles[0], http: 403, correlation: denied.correlationId });
  }
  await sender.call("/fraud-flags/" + flags[0] + "/review", 403, { decision: "ALLOW" });
  const anonymous = await browser.newContext();
  assert.equal((await anonymous.request.post(origin + prefix + "/fraud-flags/" + flags[0] + "/review",
    { data: { decision: "ALLOW" }, headers: { Origin: origin } })).status(), 401);
  const after = snapshot();
  assert.deepEqual(after, before);
  writeFileSync(join(output, "money-before.json"), JSON.stringify(before, null, 2)+"\n");
  writeFileSync(join(output, "money-after.json"), JSON.stringify(after, null, 2)+"\n");
  report.moneyUnchanged = true;
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const [state, output] = process.argv.slice(2);
assert(state && output && process.env.VP03_PLAYWRIGHT_MODULE, "Supply private state, new output and Playwright path");
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
const origin = "http://127.0.0.1:5189";
const api = origin + "/api/v1";
const viewport = { width: 1440, height: 900 };
const timezoneId = "Asia/Ho_Chi_Minh";
const report = { runtime, viewport, timezoneId, steps: [], status: "FAIL", phase: "setup" };
mkdirSync(output);
const browser = await chromium.launch({ ...(process.env.VP03_CHROMIUM_EXECUTABLE ? { executablePath: process.env.VP03_CHROMIUM_EXECUTABLE } : { channel: "chrome" }), headless: true });
report.browser = browser.version();

async function otp(phone, correlationId) {
  const url = "http://127.0.0.1:18191/messages?destination=" + phone;
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(url, { headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN },
      signal: AbortSignal.timeout(2500) });
    assert.equal(response.status, 200);
    const message = (await response.json()).find(x => x.type === "OTP" && x.correlationId === correlationId);
    if (message) return message.otp;
    await delay(200);
  }
  throw new Error("Missing synthetic OTP for request");
}

async function staff(username, phone) {
  const context = await browser.newContext();
  let csrf;
  async function call(path, expected, payload, extra = {}) {
    const correlationId = randomUUID();
    const headers = { Origin: origin, "X-Correlation-ID": correlationId,
      ...(csrf ? { "X-CSRF-Token": csrf } : {}), ...extra };
    const response = payload
      ? await context.request.post(api + path, { data: payload, headers })
      : await context.request.get(api + path, { headers });
    assert.equal(response.status(), expected, username + " " + path);
    const correlations = response.headers()["x-correlation-id"]?.split(",").map(value => value.trim());
    assert(correlations?.length && correlations.every(value => value === correlationId),
      "Response correlation must match the request");
    return { body: await response.json(), correlationId };
  }
  const login = await call("/auth/login", 202, { username, password: secrets.APP_QA_PASSWORD });
  await call("/auth/otp/verify", 200, { challengeId: login.body.challenge.challengeId,
    otp: await otp(phone, login.correlationId) });
  csrf = (await call("/auth/session", 200)).body.session.csrfToken;

  return async (path, expected, payload) => {
    const key = { "Idempotency-Key": randomUUID() };
    const pending = await call(path, 428, payload, key);
    assert.equal(pending.body.code, "STEP_UP_REQUIRED");
    assert.equal(pending.body.challenge.purpose, "SENSITIVE_ACTION");
    const challengeId = pending.body.challenge.challengeId;
    await call("/auth/step-up/verify", 200,
      { challengeId, method: "OTP", otp: await otp(phone, pending.correlationId) });
    const result = await call(path, expected, payload, { ...key, "X-Step-Up-Challenge": challengeId });
    report.steps.push({ actor: username, path, correlationId: result.correlationId, status: expected });
    return result.body;
  };
}

async function customer() {
  const context = await browser.newContext({ viewport, timezoneId, locale: "vi-VN" });
  const page = await context.newPage();
  await page.goto(origin + "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("qa-sender");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const login = page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/auth/login");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  const challenge = await login;
  assert.equal(challenge.status(), 202);
  await page.getByLabel("Mã OTP", { exact: true }).fill(
    await otp("0900000011", await challenge.headerValue("x-correlation-id")));
  await page.getByRole("button", { name: "Xác minh OTP", exact: true }).click();
  await page.waitForURL("**/customer");
  const sw = await page.evaluate(async () => ({
    controlled: Boolean(navigator.serviceWorker.controller),
    registrations: (await navigator.serviceWorker.getRegistrations()).length,
  }));
  assert.deepEqual(sw, { controlled: false, registrations: 0 });
  report.serviceWorker = sw;
  return page;
}

async function readLimits(page, name) {
  const waiting = page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/limits");
  await page.goto(origin + "/customer/limits");
  const response = await waiting;
  assert.equal(response.status(), 200);
  assert.equal(response.fromServiceWorker(), false);
  const body = await response.json();
  const expected = new Intl.NumberFormat("vi-VN").format(Number(body.effectivePerTransactionLimit));
  const view = page.getByRole("region", { name: "Hạn mức của tôi" });
  await view.getByText("Hạn mức hiệu lực").waitFor();
  assert.match(await view.innerText(), new RegExp(expected.replaceAll(".", "\\.")));
  report.steps.push({ name, correlationId: await response.headerValue("x-correlation-id"), body });
  await page.screenshot({ path: join(output, name + ".png"), fullPage: true, animations: "disabled" });
  return body;
}

try {
  report.phase = "login";
  const page = await customer();
  const maker = await staff("qa-maker", "0900000021");
  const checker = await staff("qa-checker", "0900000023");
  report.phase = "initial";
  const initial = await readLimits(page, "01-initial");
  assert.equal(initial.effectivePerTransactionLimit, "20000000.00");
  assert.equal(initial.effectiveRemainingDaily, "50000000.00");

  report.phase = "approval";
  const cutover = new Date(Date.parse(initial.asOf) + 45000).toISOString();
  const proposal = await maker("/admin/limits", 201, { customerId: initial.customerId,
    perTransactionLimit: "5000000.00", dailyLimit: "20000000.00", effectiveFrom: cutover,
    currency: "VND", reason: "QA VP-12 controlled future cutover" });
  const applied = await checker("/admin/limits/" + proposal.approvalId + "/approve", 200, { decision: "APPROVE" });
  assert.equal(applied.status, "APPLIED");
  assert.equal(Date.parse(applied.result.effectiveFrom), Date.parse(cutover));
  report.approval = { id: proposal.approvalId, effectiveFrom: applied.result.effectiveFrom,
    version: applied.result.version, status: applied.status };

  report.phase = "before cutover";
  const before = await readLimits(page, "02-approved-before-cutover");
  assert(Date.parse(before.asOf) < Date.parse(cutover));
  assert.equal(before.items[0].limitId, initial.items[0].limitId);
  assert.equal(before.items[0].version, initial.items[0].version);
  assert.equal(before.effectivePerTransactionLimit, "20000000.00");
  assert.equal(before.effectiveRemainingDaily, "50000000.00");

  report.phase = "after cutover";
  // Use backend asOf for the assertions and a bounded local wait for navigation.
  await delay(Math.max(0, Date.parse(cutover) - Date.now()) + 1200);
  const after = await readLimits(page, "03-after-cutover");
  assert(Date.parse(after.asOf) >= Date.parse(cutover));
  assert.equal(after.items[0].version, applied.result.version);
  assert.equal(after.items[0].limitId, applied.result.limitConfigId);
  assert.equal(after.effectivePerTransactionLimit, "5000000.00");
  assert.equal(after.effectiveRemainingDaily, "20000000.00");
  assert.equal(after.items[0].usedToday, before.items[0].usedToday);
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

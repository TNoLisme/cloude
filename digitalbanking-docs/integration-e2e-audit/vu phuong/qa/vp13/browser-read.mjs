import assert from "node:assert/strict";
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

async function showDetail(page, approvalId, status, file) {
  const path = "/admin/approvals/" + approvalId;
  const waiting = page.waitForResponse(r => new URL(r.url()).pathname === prefix + path);
  await page.goto(origin + "/staff/approvals/" + approvalId);
  const response = await waiting;
  assert.equal(response.status(), 200);
  assert.equal(response.fromServiceWorker(), false);
  const body = await response.json();
  assert.equal(body.status, status);
  await page.getByText(status, { exact: true }).waitFor();
  assert(await page.getByRole("button", { name: "Duyệt / từ chối", exact: true }).isDisabled());
  if (status === "APPLIED") {
    await page.getByText(body.checker.displayName, { exact: true }).last().waitFor();
    await page.getByText("Quyết định lúc", { exact: true }).waitFor();
    await page.getByText("Áp dụng lúc", { exact: true }).waitFor();
  } else {
    assert.equal(await page.getByText("Áp dụng lúc", { exact: true }).count(), 0);
  }
  assert.equal(await page.getByText(/QA VP-13 metadata fixture/).count(), 0);
  report.actions.push({ path, status: 200, approvalStatus: status,
    correlationId: await response.headerValue("x-correlation-id"),
    payloadKeys: Object.keys(body.payload).sort(),
    resultPresent: Object.hasOwn(body, "result"),
    checkerPresent: Boolean(body.checker), decidedAt: body.decidedAt, appliedAt: body.appliedAt });
  await page.screenshot({ path: join(output, file), fullPage: true, animations: "disabled" });
}

try {
  const customer = await session("qa-sender", "0900000011");
  const maker = await session("qa-maker", "0900000021");
  const checker = await session("qa-checker", "0900000023");
  report.sessionMetadata = { roles: checker.user.roles, privileges: checker.user.privileges,
    userKeys: Object.keys(checker.user).sort() };
  report.phase = "fixture";
  const approval = await maker.mutate("/admin/limits", 201, {
    customerId: customer.user.customerId,
    perTransactionLimit: "5000000.00",
    dailyLimit: "20000000.00",
    reason: "QA VP-13 metadata fixture",
  });
  const approvalId = approval.approvalId;
  const page = await checker.context.newPage();
  const mutationRequests = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith(prefix + "/admin/") && request.method() !== "GET")
      mutationRequests.push(request.method());
  });
  report.phase = "pending";
  await showDetail(page, approvalId, "PENDING", "01-pending.png");
  report.phase = "approved";
  await checker.mutate("/admin/limits/" + approvalId + "/approve", 200, { decision: "APPROVE" });
  await showDetail(page, approvalId, "APPLIED", "02-applied.png");
  assert.deepEqual(mutationRequests, []);
  report.browserMutationRequests = mutationRequests;
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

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
mkdirSync(output);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { runtime, chrome: browser.version(), checks: [], status: "FAIL", phase: "login" };
const viewport = { width: 1440, height: 900 };
const timezoneId = "Asia/Ho_Chi_Minh";

function wait(page, path, method) {
  return page.waitForResponse(r => new URL(r.url()).pathname === prefix + path &&
    r.request().method() === method);
}

async function otp(phone, response) {
  const correlation = (await response.headerValue("x-correlation-id"))?.split(",")[0].trim();
  assert(correlation);
  for (let attempt = 0; attempt < 20; attempt++) {
    const r = await fetch("http://127.0.0.1:18191/messages?destination=" + phone, {
      headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN }, signal: AbortSignal.timeout(2500),
    });
    assert.equal(r.status, 200);
    const match = (await r.json()).find(x => x.type === "OTP" && x.correlationId === correlation);
    if (match) return match.otp;
    await delay(200);
  }
  throw new Error("Missing synthetic OTP");
}

async function login(username, phone, pagePrefix) {
  const context = await browser.newContext({ locale: "vi-VN", timezoneId, viewport });
  const page = await context.newPage();
  await page.goto(origin + "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const loginResponse = wait(page, "/auth/login", "POST");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  const challenge = await loginResponse;
  assert.equal(challenge.status(), 202);
  await page.getByLabel("Mã OTP", { exact: true }).fill(await otp(phone, challenge));
  await page.getByRole("button", { name: "Xác minh OTP", exact: true }).click();
  await page.waitForURL(u => u.pathname.startsWith(pagePrefix));
  const sw = await page.evaluate(async () => ({
    controlled: Boolean(navigator.serviceWorker.controller),
    registrations: (await navigator.serviceWorker.getRegistrations()).length,
  }));
  assert.deepEqual(sw, { controlled: false, registrations: 0 });
  return { context, page, phone, username };
}

async function sensitive(actor, path, expected) {
  const { page, phone, username } = actor;
  const dialog = page.getByRole("dialog");
  let writes = 0;
  const countWrite = request => {
    if (request.method() === "POST" && new URL(request.url()).pathname === prefix + path)
      writes++;
  };
  page.on("request", countWrite);
  const pending = wait(page, path, "POST");
  await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  const challenge = await pending;
  assert.equal(challenge.status(), 428);
  const problem = await challenge.json();
  assert.equal(problem.challenge.purpose, "SENSITIVE_ACTION");
  await dialog.getByLabel("Mã OTP").fill(await otp(phone, challenge));
  // Two clicks in one browser task exercise the synchronous request guard.
  const [verified, result] = await Promise.all([
    wait(page, "/auth/step-up/verify", "POST"),
    wait(page, path, "POST"),
    dialog.getByRole("button", { name: "Xác minh OTP", exact: true })
      .evaluate(button => { button.click(); button.click(); }),
  ]);
  assert.equal(verified.status(), 200);
  assert.equal(result.status(), expected);
  const firstHeaders = await challenge.request().allHeaders();
  const lastHeaders = await result.request().allHeaders();
  assert(firstHeaders["idempotency-key"]);
  assert.equal(firstHeaders["idempotency-key"], lastHeaders["idempotency-key"]);
  assert.deepEqual(challenge.request().postDataJSON(), result.request().postDataJSON());
  assert.equal(lastHeaders["x-step-up-challenge"], problem.challenge.challengeId);
  const body = await result.json();
  page.off("request", countWrite);
  assert.equal(writes, 2);
  report.checks.push({ actor: username, path, status: expected, approvalId: body.approvalId,
    approvalStatus: body.status, sameKeyAndBody: true, verifiedChallenge: true, writes,
    correlationId: await result.headerValue("x-correlation-id") });
  return body;
}

async function showApproval(actor, approvalId, state) {
  const path = "/admin/approvals/" + approvalId;
  const pending = wait(actor.page, path, "GET");
  await actor.page.goto(origin + "/staff/approvals/" + approvalId);
  const r = await pending;
  assert.equal(r.status(), 200);
  assert.equal(r.fromServiceWorker(), false);
  const result = await r.json();
  assert.equal(result.status, state);
  await actor.page.getByText(state, { exact: true }).waitFor();
  return result;
}

async function limits(actor) {
  const waiting = wait(actor.page, "/limits", "GET");
  await actor.page.goto(origin + "/customer/limits");
  const r = await waiting;
  assert.equal(r.status(), 200);
  const body = await r.json();
  await actor.page.getByText("Hạn mức hiệu lực").waitFor();
  return body;
}

async function propose(actor, customerId, per, daily, effectiveFrom) {
  await actor.page.goto(origin + "/staff/customers/" + customerId);
  await actor.page.getByRole("button", { name: "Đề xuất hạn mức", exact: true }).click();
  await actor.page.getByLabel("Hạn mức mỗi giao dịch (VND)").fill(per);
  await actor.page.getByLabel("Hạn mức trong ngày (VND)").fill(daily);
  if (effectiveFrom)
    await actor.page.getByLabel(/^Hiệu lực dự kiến/).fill(effectiveFrom);
  await actor.page.getByRole("button", { name: "Xem lại đề xuất" }).click();
  return sensitive(actor, "/admin/limits", 201);
}

async function directAsAuditor(auditor, id) {
  const session = await auditor.context.request.get(origin + prefix + "/auth/session");
  assert.equal(session.status(), 200);
  const auth = await session.json();
  const response = await auditor.context.request.post(origin + prefix + "/admin/limits/" + id + "/approve", {
    data: { decision: "APPROVE" },
    headers: { Origin: origin, "X-CSRF-Token": auth.session.csrfToken, "Idempotency-Key": randomUUID() },
  });
  assert.equal(response.status(), 403);
  report.checks.push({ actor: "qa-auditor", blockedAction: "approve", status: response.status() });
}

try {
  const customer = await login("qa-sender", "0900000011", "/customer");
  const maker = await login("qa-maker", "0900000021", "/staff");
  const checker = await login("qa-checker", "0900000023", "/staff");
  const auditor = await login("qa-auditor", "0900000024", "/staff");
  const initial = await limits(customer);
  assert.equal(initial.effectivePerTransactionLimit, "20000000.00");
  assert.equal(initial.effectiveRemainingDaily, "50000000.00");
  const cutover = new Date(Date.parse(initial.asOf) + 45000).toISOString();
  report.phase = "maker";
  const created = await propose(maker, initial.customerId, "5000000.00", "20000000.00", cutover);
  await showApproval(maker, created.approvalId, "PENDING");
  assert(await maker.page.getByRole("button", { name: "Duyệt / từ chối" }).isDisabled());
  await auditor.page.goto(origin + "/staff/approvals/" + created.approvalId);
  await auditor.page.getByText("Bạn không có quyền mở khu vực này.").waitFor();
  assert.equal(await auditor.page.getByRole("button", { name: "Phê duyệt", exact: true }).count(), 0);
  await directAsAuditor(auditor, created.approvalId);
  assert.equal((await limits(customer)).items[0].limitId, initial.items[0].limitId);

  report.phase = "checker approve";
  const review = await showApproval(checker, created.approvalId, "PENDING");
  assert.equal(review.payload.current.version, 1);
  assert.equal(review.payload.current.perTransactionLimit, "20000000.00");
  assert.equal(review.payload.proposed.perTransactionLimit, "5000000.00");
  await checker.page.getByRole("button", { name: "Phê duyệt", exact: true }).click();
  const applied = await sensitive(checker, "/admin/limits/" + created.approvalId + "/approve", 200);
  await checker.page.getByText("APPLIED", { exact: true }).waitFor();
  await checker.page.screenshot({ path: join(output, "01-applied.png"), fullPage: true });
  const before = await limits(customer);
  assert(Date.parse(before.asOf) < Date.parse(cutover));
  assert.equal(before.items[0].limitId, initial.items[0].limitId);
  assert.equal(Date.parse(applied.result.effectiveFrom), Date.parse(cutover));

  report.phase = "cutover";
  await delay(Math.max(0, Date.parse(cutover) - Date.now()) + 1200);
  const after = await limits(customer);
  assert.equal(after.items[0].limitId, applied.result.limitConfigId);
  assert.equal(after.effectivePerTransactionLimit, "5000000.00");
  assert.equal(after.effectiveRemainingDaily, "20000000.00");
  await customer.page.screenshot({ path: join(output, "02-cutover.png"), fullPage: true });

  report.phase = "checker reject";
  const declined = await propose(maker, initial.customerId, "4500000.00", "18000000.00");
  await showApproval(checker, declined.approvalId, "PENDING");
  await checker.page.getByRole("button", { name: "Từ chối", exact: true }).click();
  await sensitive(checker, "/admin/limits/" + declined.approvalId + "/approve", 200);
  await checker.page.getByText("REJECTED", { exact: true }).waitFor();
  await checker.page.screenshot({ path: join(output, "03-rejected.png"), fullPage: true });
  const final = await limits(customer);
  assert.deepEqual(final.items, after.items);
  report.limits = { initial: initial.items, before: before.items, after: after.items, final: final.items };
  report.cutover = { requested: cutover, approved: applied.result.effectiveFrom, beforeRead: before.asOf, afterRead: after.asOf };
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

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
  // Read the navigation-triggering receipt immediately; later header awaits can outlive its CDP body.
  const [verified, receipt] = await Promise.all([
    wait(page, "/auth/step-up/verify", "POST"),
    wait(page, path, "POST").then(async response => ({ response, body: await response.json() })),
    dialog.getByRole("button", { name: "Xác minh OTP", exact: true })
      .evaluate(button => { button.click(); button.click(); }),
  ]);
  const { response: result, body } = receipt;
  assert.equal(verified.status(), 200);
  assert.equal(result.status(), expected);
  const firstHeaders = await challenge.request().allHeaders();
  const lastHeaders = await result.request().allHeaders();
  assert(firstHeaders["idempotency-key"]);
  assert.equal(firstHeaders["idempotency-key"], lastHeaders["idempotency-key"]);
  assert.deepEqual(challenge.request().postDataJSON(), result.request().postDataJSON());
  assert.equal(lastHeaders["x-step-up-challenge"], problem.challenge.challengeId);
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

assert.match(runtime.project, /^banking-qa-vp03-[a-f0-9]{8}$/);
function assignment(userId) {
  assert.match(userId, /^[1-9][0-9]{0,18}$/);
  const sql = `BEGIN READ ONLY; SELECT jsonb_build_object(
    'version',role_assignment_version,
    'roles',ARRAY(SELECT role_code FROM banking.user_role ur JOIN banking.role r USING(role_id)
      WHERE ur.user_id=u.user_id ORDER BY role_code),
    'privileges',ARRAY(SELECT privilege_code FROM banking.user_privilege p
      WHERE p.user_id=u.user_id AND p.status='ACTIVE' ORDER BY privilege_code))
    FROM banking.app_user u WHERE user_id=${userId}; COMMIT;`;
  return JSON.parse(execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql",
    "-qAtX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"], { input: sql, encoding: "utf8" }));
}
function audit(id) {
  assert.match(id, /^[1-9][0-9]{0,18}$/);
  const sql = `BEGIN READ ONLY; SELECT jsonb_agg(action ORDER BY audit_id) FROM banking.audit_log
    WHERE entity_type='APPROVAL_REQUEST' AND entity_id='${id}'; COMMIT;`;
  return JSON.parse(execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql",
    "-qAtX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"], { input: sql, encoding: "utf8" }));
}
async function session(actor, status) {
  const response = await actor.context.request.get(origin + prefix + "/auth/session");
  assert.equal(response.status(), status, actor.username + " session");
  return response.json();
}

async function propose(maker, selfId, targetId, operation) {
  await maker.page.getByRole("link", { name: "Quản trị vai trò", exact: true }).click();
  const input = maker.page.getByLabel("Mã người dùng");
  const review = maker.page.getByRole("button", { name: "Xem lại đề xuất" });
  await input.locator(`option[value="${targetId}"]`).waitFor({ state: "attached" });
  assert.equal(await input.locator(`option[value="${selfId}"]`).count(), 0);
  assert(await review.isDisabled());
  await input.selectOption(targetId);
  await maker.page.getByLabel("Thao tác", { exact: true }).selectOption(operation);
  if (operation.endsWith("_ROLE")) await maker.page.getByLabel("Vai trò", { exact: true }).selectOption("AUDITOR");
  await maker.page.getByLabel("Lý do", { exact: true }).fill("QA VP-15 role change");
  await review.click();
  return sensitive(maker, "/admin/roles", 201);
}

try {
  const maker = await login("qa-admin", "0900000022", "/staff");
  const checker = await login("qa-checker", "0900000023", "/staff");
  let target = await login("qa-maker", "0900000021", "/staff");
  let targetSession = await session(target, 200);
  const targetId = targetSession.user.userId;
  const makerId = (await session(maker, 200)).user.userId;
  await maker.page.reload();
  const start = assignment(targetId);
  assert.deepEqual(start.roles, ["OPERATIONS"]);
  assert.deepEqual(start.privileges, []);
  await target.page.goto(origin + "/staff/roles");
  await target.page.getByText("Bạn không có quyền mở khu vực này.").waitFor();
  assert.equal(await target.page.getByRole("link", { name: "Quản trị vai trò" }).count(), 0);
  const operatorToken = (await session(target, 200)).session.csrfToken;
  const denied = await target.context.request.post(origin + prefix + "/admin/roles", {
    headers: { Origin: origin, "X-CSRF-Token": operatorToken, "Idempotency-Key": randomUUID() },
    data: { operation: "ASSIGN_ROLE", targetUserId: targetId, roleCode: "AUDITOR" },
  });
  assert.equal(denied.status(), 403);
  report.unauthorizedProposal = 403;

  const operations = [
    ["ASSIGN_ROLE", ["AUDITOR", "OPERATIONS"], []],
    ["REVOKE_ROLE", ["OPERATIONS"], []],
    ["GRANT_PRIVILEGE", ["OPERATIONS"], ["CHECKER"]],
    ["REVOKE_PRIVILEGE", ["OPERATIONS"], []],
    ["ASSIGN_ROLE", ["OPERATIONS"], []],
  ];
  report.transitions = [];
  for (const [index, [operation, roles, privileges]] of operations.entries()) {
    report.phase = operation + " #" + index;
    const rejecting = index === operations.length - 1;
    const before = assignment(targetId);
    const proposal = await propose(maker, makerId, targetId, operation);
    await showApproval(maker, proposal.approvalId, "PENDING");
    assert(await maker.page.getByRole("button", { name: "Duyệt / từ chối" }).isDisabled());
    const pending = await showApproval(checker, proposal.approvalId, "PENDING");
    assert.equal(pending.payload.operation, operation);
    assert.equal(pending.payload.targetUserId, targetId);
    assert(!Object.hasOwn(pending.payload, "expectedVersion"));
    assert.deepEqual(assignment(targetId), before);
    const pendingSession = await session(target, 200);
    assert.deepEqual(pendingSession.user.roles.toSorted(), before.roles);
    assert.deepEqual(pendingSession.user.privileges.toSorted(), before.privileges);
    if (index === 0)
      await checker.page.screenshot({ path: join(output, "01-pending.png"), fullPage: true });
    await checker.page.getByRole("button", { name: rejecting ? "Từ chối" : "Phê duyệt", exact: true }).click();
    const decision = await sensitive(checker, "/admin/roles/" + proposal.approvalId + "/approve", 200);
    const state = rejecting ? "REJECTED" : "APPLIED";
    await checker.page.getByText(state, { exact: true }).waitFor();
    assert.equal(decision.status, state);
    assert.deepEqual(audit(proposal.approvalId), ["ROLE_CHANGE_REQUESTED", rejecting ? "ROLE_CHANGE_REJECTED" : "ROLE_CHANGE_APPROVED"]);
    if (!rejecting) {
      assert.equal(decision.result.targetUserId, targetId);
      assert.equal(decision.result.resultingVersion, before.version + 1);
      assert(decision.result.revokedSessionCount >= 1);
      assert.equal((await session(target, 401)).code, "AUTH_SESSION_EXPIRED");
      await target.page.reload();
      await target.page.waitForURL("**/login");
      await target.context.close();
      target = await login("qa-maker", "0900000021", "/staff");
    }
    targetSession = await session(target, 200);
    assert.deepEqual(targetSession.user.roles.toSorted(), roles);
    assert.deepEqual(targetSession.user.privileges.toSorted(), privileges);
    const after = assignment(targetId);
    assert.deepEqual(after, { version: before.version + (rejecting ? 0 : 1), roles, privileges });
    report.transitions.push({ operation, approvalId: proposal.approvalId, state, before, after,
      targetOldSession: rejecting ? 200 : 401, targetNewSession: 200 });
    if (index === 3 || rejecting)
      await checker.page.screenshot({ path: join(output, rejecting ? "03-rejected.png" : "02-applied.png"), fullPage: true });
  }
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

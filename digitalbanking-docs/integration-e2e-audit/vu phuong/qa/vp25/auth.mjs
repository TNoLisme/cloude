import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createCipheriv, createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const [state, output] = process.argv.slice(2);
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
assert.match(runtime.project, /^banking-qa-vp03-[a-f0-9]{8}$/);
mkdirSync(output);
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const origin = "http://127.0.0.1:5189";
const report = { runtime, browser: browser.version(), status: "FAIL", checks: [], network: [], pageErrors: [] };
const check = (name, observation) => report.checks.push({ name, ...observation });
const wait = (page, path) => page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1" + path && r.request().method() === "POST");
const here = dirname(fileURLToPath(import.meta.url));
const sql = (input, variables = {}) => execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1",
  "psql", "-qAtX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking",
  ...Object.entries(variables).flatMap(([key, value]) => ["-v", key + "=" + value])],
  { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 15000 }).trim();
async function click(page, path, button) {
  const [response] = await Promise.all([wait(page, path), page.getByRole("button", { name: button, exact: true }).click()]);
  return response;
}
async function capture(page, name) {
  await page.screenshot({ path: join(output, name + ".png"), fullPage: true,
    mask: [page.getByLabel("Mật khẩu", { exact: true }), page.getByLabel("Mã OTP", { exact: true })] });
}
async function otp(phone, response) {
  const trace = await response.headerValue("x-correlation-id");
  for (let i = 0; i < 20; i++) {
    const mailbox = await fetch("http://127.0.0.1:18191/messages?destination=" + phone,
      { headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN } });
    const message = (await mailbox.json()).find(row => row.type === "OTP" && row.correlationId === trace);
    if (message) return message.otp;
    await delay(200);
  }
  throw new Error("Synthetic OTP missing");
}
async function begin(username, phone) {
  const context = await browser.newContext({ locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("pageerror", error => report.pageErrors.push(error.name));
  context.on("response", response => {
    if (!new URL(response.url()).pathname.startsWith("/api/v1/")) return;
    report.network.push({ method: response.request().method(),
      path: new URL(response.url()).pathname.replace(/\/challenges\/[^/]+\/resend$/, "/challenges/{id}/resend"),
      status: response.status(), correlationId: response.headers()["x-correlation-id"], fromServiceWorker: response.fromServiceWorker() });
  });
  await page.goto(origin + "/login");
  const usernameField = page.getByLabel("Tên đăng nhập", { exact: true });
  await usernameField.focus();
  await page.keyboard.press("Tab");
  assert(await page.getByLabel("Mật khẩu", { exact: true }).evaluate(element => element === document.activeElement));
  await usernameField.fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const login = await click(page, "/auth/login", "Đăng nhập");
  assert.equal(login.status(), 202);
  const body = await login.json();
  return { context, page, phone, challenge: body.challenge.challengeId, lastCode: await otp(phone, login) };
}
async function verify(actor, code = actor.lastCode, expected = 200) {
  await actor.page.getByLabel("Mã OTP", { exact: true }).fill(code);
  const response = await click(actor.page, "/auth/otp/verify", "Xác minh OTP");
  assert.equal(response.status(), expected);
  if (expected === 200) await actor.page.waitForURL(url => url.pathname === "/customer" || url.pathname === "/staff/approvals");
}
async function resend(actor) {
  const path = "/auth/challenges/" + actor.challenge + "/resend";
  return click(actor.page, path, "Gửi lại mã OTP");
}
async function verifyRemainsAvailable(actor) {
  await actor.page.waitForFunction(() => !document.querySelector("#v2-otp")?.disabled);
  assert(await actor.page.getByLabel("Mã OTP", { exact: true }).isEnabled());
  assert(await actor.page.getByRole("button", { name: "Xác minh OTP", exact: true }).isEnabled());
}
try {
  const customer = await begin("qa-sender", "0900000011");
  const limited = await resend(customer);
  assert.equal(limited.status(), 429);
  await verifyRemainsAvailable(customer);
  await capture(customer.page, "01-resend-cooldown-verify-available");
  await verify(customer);
  await customer.page.getByRole("button", { name: "Đăng xuất", exact: true }).waitFor({ state: "visible" });
  check("VP04 cooldown429 permits current OTP", { status: [202, 429, 200] });

  for (const width of [360, 768, 1440]) {
    await customer.page.setViewportSize({ width, height: 900 });
    const dimensions = await customer.page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    assert(dimensions.content <= dimensions.viewport + 1);
    await capture(customer.page, "02-workspace-" + width);
    check("responsive " + width, dimensions);
  }
  await customer.page.evaluate(() => { document.documentElement.style.zoom = "2"; });
  await capture(customer.page, "03-workspace-css-zoom200");
  assert(await customer.page.getByRole("button", { name: "Đăng xuất", exact: true }).isVisible());
  await customer.page.evaluate(() => { document.documentElement.style.zoom = ""; });
  check("keyboard and zoom smoke", { tabToPassword: true, cssZoom: 200, browserNativeZoomTested: false });

  // Account-owned QA provisioning per Modules contract: add one ACTIVE same-owner
  // zero-balance account using the existing canonical fixture AES-GCM/HMAC shape.
  const number = "000000000013";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(secrets.APP_PII_AES_KEY_BASE64, "base64"), iv);
  const encrypted = Buffer.concat([iv, cipher.update(number, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("hex");
  const blindIndex = createHmac("sha256", Buffer.from(secrets.APP_HMAC_KEY_BASE64, "base64")).update(number).digest("hex");
  sql(`INSERT INTO banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4,status,available_balance,ledger_balance)
    SELECT customer_id,decode(:'encrypted','hex'),:'hash','0013','ACTIVE',0,0
    FROM banking.customer c JOIN banking.app_user u USING(user_id) WHERE u.username='qa-sender';`, { encrypted, hash: blindIndex });
  const ids = JSON.parse(sql("SELECT jsonb_object_agg(account_no_last4,account_id::text) FROM banking.account WHERE account_no_last4 IN ('0011','0013');"));
  const snapshot = reference => JSON.parse(sql(readFileSync(join(here, "../vp03/snapshot.sql"), "utf8"),
    { source: ids["0011"], destination: ids["0013"], reference }));
  const before = snapshot("");
  await customer.page.goto(origin + "/customer/transfers/new");
  for (const [selector, text] of [["#transfer-source", "0011"], ["#transfer-kind", "Giữa tài khoản của tôi"], ["#transfer-destination", "0013"]]) {
    await customer.page.locator(".ant-select:has(" + selector + ") .ant-select-selector").click();
    const listId = await customer.page.locator(selector).getAttribute("aria-controls");
    assert(listId);
    await customer.page.locator(".ant-select-dropdown").filter({ has: customer.page.locator("#" + listId) }).locator(".ant-select-item-option-content").filter({ hasText: text }).click();
  }
  await customer.page.getByLabel("Số tiền (VND)", { exact: true }).fill("2000.50");
  await customer.page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  const created = await click(customer.page, "/transfers", "Xác nhận chuyển tiền");
  assert.equal(created.status(), 201);
  const receipt = await created.json();
  await customer.page.getByText("Chuyển tiền thành công", { exact: true }).waitFor();
  for (const text of ["**** **** 0011", "**** **** 0013"])
    assert(await customer.page.getByRole("main").getByText(text, { exact: false }).count());
  assert(await customer.page.getByRole("main").getByText(/Thời điểm|Thời gian|Hoàn tất lúc/).count());
  const after = snapshot(receipt.reference);
  const minor = value => BigInt(value.replace(".", ""));
  assert.equal(after.pairTransferCount, before.pairTransferCount + 1);
  assert.equal(after.transfer.status, "COMPLETED");
  assert.equal(after.transfer.correlationId, receipt.correlationId);
  assert.deepEqual(after.ledger.map(row => [row.type, row.accountId, row.amount]), [["DEBIT", ids["0011"], "2000.50"], ["CREDIT", ids["0013"], "2000.50"]]);
  for (const account of after.accounts) {
    assert(minor(account.available) >= 0n && minor(account.ledger) >= 0n);
    assert.equal(account.available, account.ledger);
    assert.equal(after.ledger.find(row => row.accountId === account.id).balanceAfter, account.ledger);
    const old = before.accounts.find(row => row.id === account.id);
    assert.equal(minor(account.available) - minor(old.available), account.id === ids["0011"] ? -200050n : 200050n);
  }
  assert.equal(after.idempotency.status, "COMPLETED");
  assert.equal(after.reservation.state, "SETTLED");
  assert.equal(after.movement.amount, "2000.50");
  assert.equal(after.movement.sourceAccountId, ids["0011"]);
  assert.equal(after.movement.destinationAccountId, ids["0013"]);
  assert.equal(after.usageEffects.length, after.reservation.effectCount);
  assert.deepEqual(after.audit.map(row => row.action), ["TRANSFER_CREATED", "TRANSFER_COMPLETED"]);
  assert([...after.ledger, ...after.audit, ...after.outbox].every(row => row.correlationId === receipt.correlationId));
  assert(after.usageEffects.every(row => row.amount === "2000.50" && row.count === 1));
  assert.equal(after.outbox.length, 1);
  writeFileSync(join(output, "own-transfer-before.json"), JSON.stringify(before, null, 2) + "\n");
  writeFileSync(join(output, "own-transfer-after.json"), JSON.stringify(after, null, 2) + "\n");
  await capture(customer.page, "03b-own-transfer-receipt");
  check("VP06 same-owner receipt and money", { reference: receipt.reference, correlationId: receipt.correlationId, amount: "2000.50", maskedAccountsAndTime: true });

  const second = await customer.context.newPage();
  const bootstrap = second.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/auth/session" && r.status() === 200);
  await second.goto(origin + "/customer");
  await bootstrap;
  const start = report.network.length;
  const confirmedLogout = customer.page.waitForResponse(response =>
    new URL(response.url()).pathname === "/api/v1/auth/logout" && response.status() === 204);
  await customer.page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await confirmedLogout;
  await customer.page.waitForURL(url => url.pathname === "/login");
  await second.waitForURL(url => url.pathname === "/login");
  const logoutStatuses = report.network.slice(start).filter(row => row.path === "/api/v1/auth/logout").map(row => row.status);
  assert.deepEqual(logoutStatuses, [204]);
  const lifecycle = report.network.slice(start);
  const refreshed = lifecycle.findIndex(row => row.path === "/api/v1/auth/session" && row.status === 200);
  const revoked = lifecycle.findIndex(row => row.path === "/api/v1/auth/logout");
  assert(refreshed >= 0 && refreshed < revoked, "Refresh CSRF before the single logout POST");
  const statuses = await Promise.all([customer.page, second].map(page => page.evaluate(async () => (await fetch("/api/v1/auth/session")).status)));
  assert.deepEqual(statuses, [401, 401]);
  await capture(customer.page, "04-multitab-confirmed-logout");
  check("VP05 rotated-CSRF logout", { logoutStatuses, sessionsAfterLogout: statuses });
  await customer.context.close();

  const offline = await begin("qa-receiver", "0900000012");
  await verify(offline);
  await offline.page.route("**/api/v1/auth/logout", route => route.abort("failed"), { times: 1 });
  await offline.page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await offline.page.getByText(/chưa xác nhận thu hồi phiên trên máy chủ/).waitFor();
  assert.equal(await offline.page.evaluate(async () => (await fetch("/api/v1/auth/session")).status), 200);
  await capture(offline.page, "05-offline-logout-unconfirmed");
  check("VP05 offline logout", { serverSessionStillActive: true, unconfirmedWarning: true });
  await offline.context.close();

  const admin = await begin("qa-admin", "0900000022");
  const previousCodes = [];
  const resendStatuses = [];
  for (let sent = 0; sent < 3;) {
    const response = await resend(admin);
    resendStatuses.push(response.status());
    if (response.status() === 429) {
      await verifyRemainsAvailable(admin);
      const seconds = Number(await response.headerValue("retry-after"));
      assert(seconds > 0 && seconds <= 61);
      await delay(seconds * 1000 + 1100);
    } else {
      assert.equal(response.status(), 202);
      previousCodes.push(admin.lastCode);
      admin.lastCode = await otp(admin.phone, response);
      sent++;
    }
  }
  const exhausted = await resend(admin);
  assert.equal(exhausted.status(), 429);
  assert(Number(await exhausted.headerValue("retry-after")) > 60);
  await verifyRemainsAvailable(admin);
  await capture(admin.page, "06-resend-quota-verify-available");
  assert.notEqual(previousCodes.at(-1), admin.lastCode);
  await verify(admin, previousCodes.at(-1), 401);
  await verify(admin);
  check("VP04 resend quota permits latest OTP", { resendStatuses, quotaStatus: 429, staleOtpStatus: 401, verifiedStatus: 200 });
  assert(!report.network.some(row => row.fromServiceWorker));
  assert.deepEqual(report.pageErrors, []);
  report.status = "PASS";
} finally {
  report.finishedAt = new Date().toISOString();
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

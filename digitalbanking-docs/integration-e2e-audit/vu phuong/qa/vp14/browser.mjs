import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createCipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const [state, output, mode] = process.argv.slice(2);
assert(state && output && process.env.VP03_PLAYWRIGHT_MODULE);
assert(mode === undefined || mode === "--reuse-fixture");
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
assert.match(runtime.project, /^banking-qa-vp03-[a-f0-9]{8}$/);
const origin = "http://127.0.0.1:5189";
const prefix = "/api/v1";
mkdirSync(output);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { runtime, chrome: browser.version(), timezone: "Asia/Ho_Chi_Minh", checks: [], status: "FAIL", phase: "setup" };
const waitGet = (page, path) => page.waitForResponse(r => new URL(r.url()).pathname === prefix + path && r.request().method() === "GET", { timeout: 15000 });
const save = (file, value) => writeFileSync(join(output, file), JSON.stringify(value, null, 2) + "\n");
const screenshot = (page, name) => page.screenshot({ path: join(output, name + ".png"), fullPage: true, animations: "disabled" });

function sql(input) {
  return execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql", "-qAtX",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"],
    { input, encoding: "utf8" }).trim();
}
function seed() {
  assert.equal(sql("SELECT count(*) FROM banking.transfer;"), "0");
  const number = "000000000013";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(secrets.APP_PII_AES_KEY_BASE64, "base64"), iv);
  const encrypted = Buffer.concat([iv, cipher.update(number), cipher.final(), cipher.getAuthTag()]).toString("hex");
  const hash = createHmac("sha256", Buffer.from(secrets.APP_HMAC_KEY_BASE64, "base64")).update(number).digest("hex");
  sql("INSERT INTO banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4) " +
    "SELECT c.customer_id,decode('" + encrypted + "','hex'),'" + hash + "','0013' " +
    "FROM banking.customer c JOIN banking.app_user u USING(user_id) WHERE u.username='qa-sender';");
  sql(readFileSync(new URL("./fixtures.sql", import.meta.url), "utf8"));
}
function snapshot() {
  return JSON.parse(sql(readFileSync(new URL("./snapshot.sql", import.meta.url), "utf8")));
}
function observe(status, label, response, data) {
  report.checks.push({ label, status, correlationId: response.headers()["x-correlation-id"], ...data });
}

function waitGetLogout(page) {
  return page.waitForResponse(r => new URL(r.url()).pathname === prefix + "/auth/logout" && r.request().method() === "POST");
}

async function login(username, suffix, context, existingPage) {
  const session = context ?? await browser.newContext({ locale: "vi-VN", timezoneId: report.timezone, viewport: { width: 1440, height: 900 } });
  const page = existingPage ?? await session.newPage();
  await page.goto(origin + "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const [challenge] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === prefix + "/auth/login"),
    page.getByRole("button", { name: "Đăng nhập", exact: true }).click(),
  ]);
  assert.equal(challenge.status(), 202);
  const correlation = (await challenge.headerValue("x-correlation-id"))?.split(",")[0].trim();
  let otp;
  for (let i = 0; i < 20 && !otp; i++) {
    const response = await fetch("http://127.0.0.1:18191/messages?destination=090000" + suffix, {
      headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN }, signal: AbortSignal.timeout(2500),
    });
    assert.equal(response.status, 200);
    otp = (await response.json()).find(x => x.type === "OTP" && x.correlationId === correlation)?.otp;
    if (!otp) await delay(200);
  }
  assert(otp);
  await page.getByLabel("Mã OTP", { exact: true }).fill(otp);
  await page.getByRole("button", { name: "Xác minh OTP", exact: true }).click();
  await page.waitForURL(url => /^\/(customer|staff)(\/|$)/.test(url.pathname));
  assert.equal(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)), false);
  return { username, page, context: session };
}

async function read(actor, path, status) {
  const response = await actor.context.request.get(origin + prefix + path);
  assert.equal(response.status(), status, actor.username + " " + path);
  const data = await response.json();
  observe(status, actor.username + " GET " + path, response, status >= 400 ? { code: data.code } : {});
  return data;
}

async function open(actor, url, path, status = 200) {
  const [response] = await Promise.all([waitGet(actor.page, path), actor.page.goto(origin + url)]);
  assert.equal(response.status(), status, actor.username + " browser " + url);
  assert.equal(response.fromServiceWorker(), false);
  const data = await response.json();
  observe(status, actor.username + " browser " + url, response, status >= 400 ? { code: data.code } : {});
  return { data, url: new URL(response.url()) };
}

const actors = {
  sender: ["qa-sender", "0011"], receiver: ["qa-receiver", "0012"],
  operations: ["qa-maker", "0021"], admin: ["qa-admin", "0022"],
  checker: ["qa-checker", "0023"], auditor: ["qa-auditor", "0024"],
};
const missingReference = "TXN20261203VP14NONE";
const foreignReference = "TXN20261203VP140001";
const missingId = "9000000000000999";
try {
  if (!mode) seed();
  const a = await login(...actors.sender);
  const receiver = await login(...actors.receiver);
  const bAccounts = await read(receiver, "/accounts", 200);
  const aProfile = await read(a, "/customers/me", 200);
  const aAccounts = await read(a, "/accounts", 200);
  const source = aAccounts.items.find(x => x.accountNumberLast4 === "0011");
  const destination = bAccounts.items.find(x => x.accountNumberLast4 === "0012");
  assert(source && destination);
  let transfer;
  if (mode) {
    const reference = sql("SELECT reference_no FROM banking.transfer WHERE description='VP-14 synthetic transfer';");
    assert.match(reference, /^TXN[0-9]{8}[A-Z0-9]{8,20}$/);
    transfer = await read(a, "/transfers/" + reference, 200);
  } else {
    const auth = await read(a, "/auth/session", 200);
    const fixture = await a.context.request.post(origin + prefix + "/transfers", {
      headers: { Origin: origin, "X-CSRF-Token": auth.session.csrfToken, "Idempotency-Key": randomUUID() },
      data: { sourceAccountId: source.accountId, destination: { accountId: destination.accountId },
        currency: "VND", amount: "2100.01", description: "VP-14 synthetic transfer" },
    });
    assert.equal(fixture.status(), 201);
    transfer = await fixture.json();
    observe(201, "Create synthetic transfer fixture", fixture, {});
  }
  assert.equal(transfer.status, "COMPLETED");
  report.fixture = { reference: transfer.reference, amount: transfer.amount, source: source.accountId, destination: destination.accountId };
  // Finish the fixture's asynchronous notification before freezing the read baseline.
  for (let i = 0; i < 20 && sql("SELECT count(*) FROM banking.notification WHERE status IN ('PENDING','RETRYING');") !== "0"; i++)
    await delay(300);
  const before = snapshot();
  save("db-before.json", before);

  report.phase = "customer A";
  await open(a, "/customer/profile", "/customers/me");
  await a.page.waitForLoadState("networkidle");
  await open(a, "/customer", "/accounts");
  const [accountResponse] = await Promise.all([
    waitGet(a.page, "/accounts/" + source.accountId),
    a.page.getByRole("button", { name: source.accountNumberMasked, exact: true }).first().click(),
  ]);
  assert.equal(accountResponse.status(), 200);
  const aAccount = await accountResponse.json();
  assert.equal(aAccount.owner.customerId, aProfile.customerId);
  assert.match(aAccount.accountNumberMasked, /^\*{4} \*{4} 0011$/);
  assert.equal(aAccount.availableBalance, "49997899.99");
  await screenshot(a.page, "01-customer-account");
  await open(a, "/customer/accounts/" + source.accountId, "/accounts/" + source.accountId);
  await open(a, "/customer/accounts/" + destination.accountId, "/accounts/" + destination.accountId, 403);
  await open(a, "/customer/accounts/" + missingId, "/accounts/" + missingId, 404);
  await open(a, "/customer/history", "/transactions");
  await a.page.getByLabel("Từ ngày", { exact: true }).fill("2026-12-03");
  await a.page.getByLabel("Đến ngày (không bao gồm)", { exact: true }).fill("2026-12-04");
  const [history] = await Promise.all([waitGet(a.page, "/transactions"), a.page.getByRole("button", { name: "Lọc", exact: true }).click()]);
  const filters = new URL(history.url()).searchParams;
  assert.equal(filters.get("from"), "2026-12-02T17:00:00.000Z");
  assert.equal(filters.get("to"), "2026-12-03T17:00:00.000Z");
  const first = await history.json();
  assert.equal(first.items.length, 20);
  assert.equal(first.page.totalElements, 22);
  const [next] = await Promise.all([waitGet(a.page, "/transactions"), a.page.getByRole("button", { name: "Trang sau" }).click()]);
  const second = await next.json();
  assert.equal(second.items.length, 2);
  assert.equal(second.page.number, 1);
  assert.deepEqual([...first.items,...second.items].map(i => i.amount),
    Array.from({ length: 22 }, (_, i) => (3022-i).toFixed(2)));
  observe(200, "Customer A date filter / pagination", history, { from: filters.get("from"), to: filters.get("to"), pageSizes: [20,2] });
  await screenshot(a.page, "02-history-page-2");
  const selected = second.items[0].reference;
  const [historyItem] = await Promise.all([waitGet(a.page, "/transactions/" + selected),
    a.page.getByRole("button", { name: new RegExp(selected) }).click()]);
  assert.equal((await historyItem.json()).reference, selected);
  assert.equal((await Promise.all([waitGet(a.page, "/transactions/" + selected), a.page.reload()]))[0].status(), 200);
  await Promise.all([waitGet(a.page, "/transactions"), a.page.goBack()]);
  assert.equal(new URL(a.page.url()).searchParams.get("page"), "1");
  await open(a, "/customer/history?from=2026-12-01T17%3A00%3A00.000Z&to=2026-12-02T17%3A00%3A00.000Z", "/transactions");
  await a.page.getByText("Chưa có giao dịch phù hợp.").waitFor();
  await open(a, "/customer/history/" + missingReference, "/transactions/" + missingReference, 404);
  assert.equal((await read(a, "/transactions/" + transfer.reference, 200)).direction, "DEBIT");

  report.phase = "customer A to B";
  const [aLogout] = await Promise.all([waitGetLogout(a.page), a.page.getByRole("button", { name: "Đăng xuất", exact: true }).click()]);
  assert.equal(aLogout.status(), 204);
  await a.page.waitForURL("**/login");
  const b = await login(...actors.receiver, a.context, a.page);
  assert.equal((await open(b, "/customer/history/" + transfer.reference, "/transactions/" + transfer.reference)).data.direction, "CREDIT");
  assert.equal((await open(b, "/customer/history/" + foreignReference, "/transactions/" + foreignReference, 403)).data.code, "AUTH_FORBIDDEN");
  await open(b, "/customer/accounts/" + source.accountId, "/accounts/" + source.accountId, 403);
  assert.equal(await b.page.getByText("49.997.899,99 ₫", { exact: true }).count(), 0);
  await read(b, "/transactions?accountId=" + source.accountId, 403);
  await read(b, "/admin/customers/" + aProfile.customerId, 403);
  await screenshot(b.page, "03-customer-foreign-account");

  report.phase = "staff roles";
  const staff = {};
  for (const role of ["operations", "admin", "auditor"]) {
    const actor = await login(...actors[role]);
    staff[role] = actor;
    const profileStatus = 200;
    await read(actor, "/admin/customers/" + aProfile.customerId, profileStatus);
    await open(actor, "/staff/customers/" + aProfile.customerId, "/admin/customers/" + aProfile.customerId + "/accounts");
    assert.equal(await actor.page.getByText("Hồ sơ", { exact: true }).count(), 1);
    const [detail] = await Promise.all([waitGet(actor.page, "/accounts/" + source.accountId),
      actor.page.getByRole("link", { name: source.accountNumberMasked, exact: true }).click()]);
    assert.equal(detail.status(), 200);
    const account = await detail.json();
    assert.equal(account.accountId, source.accountId);
    assert.equal(account.ledgerBalance, aAccount.ledgerBalance);
    assert.equal(account.accountNumberMasked, source.accountNumberMasked);
    if (role === "auditor") await screenshot(actor.page, "04-auditor-account");
    const [reloaded] = await Promise.all([waitGet(actor.page, "/accounts/" + source.accountId), actor.page.reload()]);
    assert.equal(reloaded.status(), 200);
    await actor.page.getByRole("link", { name: "Tra cứu giao dịch" }).click();
    await actor.page.getByLabel("Mã giao dịch", { exact: true }).fill(transfer.reference);
    const [looked] = await Promise.all([waitGet(actor.page, "/transactions/" + transfer.reference),
      actor.page.getByRole("button", { name: "Xem giao dịch", exact: true }).click()]);
    assert.equal(looked.status(), 200);
    const result = await looked.json();
    assert.equal(result.amount, transfer.amount);
    assert.equal(result.sourceAccount.accountNumberMasked, source.accountNumberMasked);
    assert.equal(result.destinationAccount.accountNumberMasked, destination.accountNumberMasked);
    await actor.page.getByText(transfer.reference, { exact: true }).waitFor();
    observe(200, role + " browser account and transfer", looked, { reference: transfer.reference, masked: true });
    if (role === "operations") await screenshot(actor.page, "05-staff-transfer");
    await open(actor, "/staff/transactions/" + missingReference, "/transactions/" + missingReference, 404);
    await read(actor, "/transactions?customerId=" + aProfile.customerId + "&size=20", 200);
    await read(actor, "/transactions/" + transfer.reference, 200);
  }

  report.phase = "approval scope";
  const checker = await login(...actors.checker);
  const limit = (await read(checker, "/admin/approvals?requestType=LIMIT_CHANGE", 200)).items.find(x => x.correlationId === "vp14-limit-read-fixture");
  const role = (await read(checker, "/admin/approvals?requestType=ROLE_CHANGE", 200)).items.find(x => x.correlationId === "vp14-role-read-fixture");
  assert(limit && role);
  for (const approval of [limit, role]) {
    const detailPath = "/admin/approvals/" + approval.approvalId;
    const { data } = await open(checker, "/staff/approvals/" + approval.approvalId, detailPath);
    assert.equal(data.status, "APPLIED");
    assert(data.maker.userId !== data.checker.userId && data.decidedAt && data.appliedAt);
    await checker.page.getByText("Người xử lý", { exact: true }).waitFor();
    await checker.page.getByText("Quyết định lúc", { exact: true }).waitFor();
    await checker.page.getByText("Áp dụng lúc", { exact: true }).waitFor();
    assert.equal(await checker.page.getByText("expectedVersion").count(), 0);
    if (approval.requestType === "ROLE_CHANGE") await screenshot(checker.page, "06-role-approval");
  }
  assert.equal((await read(staff.operations, "/admin/approvals?requestType=ROLE_CHANGE", 200)).items.length, 0);
  await open(staff.operations, "/staff/approvals/" + role.approvalId, "/admin/approvals/" + role.approvalId, 404);
  await read(staff.admin, "/admin/approvals/" + limit.approvalId, 404);
  await read(staff.auditor, "/admin/approvals", 403);

  report.phase = "staff session switch";
  const [checkerLogout] = await Promise.all([waitGetLogout(checker.page), checker.page.getByRole("button", { name: "Đăng xuất", exact: true }).click()]);
  assert.equal(checkerLogout.status(), 204);
  await checker.page.waitForURL("**/login");
  const switched = await login(...actors.auditor, checker.context, checker.page);
  const forbiddenPath = "/admin/approvals/" + limit.approvalId;
  const requests = [];
  switched.page.on("request", request => {
    if (new URL(request.url()).pathname === prefix + forbiddenPath) requests.push(request.method());
  });
  await switched.page.goto(origin + "/staff/approvals/" + limit.approvalId);
  await switched.page.getByText("Bạn không có quyền mở khu vực này.").waitFor();
  assert.deepEqual(requests, []);
  assert.equal(await switched.page.getByText("APPLIED", { exact: true }).count(), 0);
  await read(switched, forbiddenPath, 403);
  report.staffSessionIsolated = true;
  await screenshot(switched.page, "07-staff-session-switch");

  report.phase = "snapshot";
  const after = snapshot();
  save("db-after.json", after);
  assert.deepEqual(after, before);
  report.snapshotUnchanged = true;
  report.status = "PASS";
} finally {
  save("result.json", report);
  await browser.close();
}

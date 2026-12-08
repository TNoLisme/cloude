import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://127.0.0.1:5189";
const prefix = "/api/v1";
const amount = "2000.01";
const sender = { name: "qa-sender", phone: "0900000011", suffix: "0011", home: "/customer" };
const receiver = { name: "qa-receiver", phone: "0900000012", suffix: "0012", home: "/customer" };
const [stateArg, outputArg] = process.argv.slice(2);
if (!stateArg || !outputArg) {
  console.error("Usage: node browser.mjs <private VP-03 state> <new evidence directory>");
  process.exit(2);
}
const state = resolve(stateArg);
const output = resolve(outputArg);
mkdirSync(output);
mkdirSync(join(output, "browser"));
const scriptDir = dirname(fileURLToPath(import.meta.url));
const repo = resolve(scriptDir, "../../../../..");
const report = { startedAt: new Date().toISOString(), origin, node: process.version,
  viewport: { width: 1440, height: 900 }, timezone: "Asia/Ho_Chi_Minh",
  assertions: [], network: [], sessions: [], pageErrors: [], runner: "Started", business: "Blocked" };
const responseTasks = [];
let browser, config, project, phase = "setup", step;

const json = (name, value) => writeFileSync(join(output, name), JSON.stringify(value, null, 2) + "\n");
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const select = (data, keys) => Object.fromEntries(keys.filter((key) => Object.hasOwn(data ?? {}, key))
  .map((key) => [key, data[key]]));
const firstHeader = (value) => value?.split(",")[0]?.trim() ?? null;
const docker = (args, options = {}) => execFileSync("docker", args, { encoding: "utf8", timeout: 12000, ...options }).trim();

function check(id, pass, observation) {
  report.assertions.push({ phase, id, status: pass ? "Pass" : "Fail", observation });
}

function requireCheck(id, pass, observation) {
  check(id, pass, observation);
  assert(pass, id);
}

function snapshot(source, destination, reference = "") {
  assert(/^\d+$/.test(source) && /^\d+$/.test(destination), "QA account IDs must be numeric");
  assert(!reference || /^TXN[A-Z0-9]{12,32}$/.test(reference), "Unexpected transfer reference");
  const command = ["exec", "-i", project + "-postgres-1", "psql", "-qAtX", "-U", "postgres",
    "-d", "digital_banking", "-v", "ON_ERROR_STOP=1", "-v", "source=" + source,
    "-v", "destination=" + destination, "-v", "reference=" + reference];
  return JSON.parse(docker(command, { input: readFileSync(join(scriptDir, "snapshot.sql"), "utf8") }));
}

async function capture(page, name) {
  await page.screenshot({
    path: join(output, "browser", name + ".png"),
    fullPage: true,
    animations: "disabled",
    maskColor: "#e5e7eb",
    mask: [
      page.getByLabel("Mật khẩu", { exact: true }),
      page.getByLabel("Mã OTP", { exact: true }),
      page.getByLabel("Số tài khoản người nhận", { exact: true }),
    ],
  });
}

function observe(page, actor) {
  page.on("pageerror", (error) => report.pageErrors.push({ actor: actor.name, name: error.name }));
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.origin !== origin || !url.pathname.startsWith(prefix + "/")) return;
    const req = response.request();
    const row = { actor: actor.name, phase, method: req.method(),
      path: url.pathname.replace(/\/challenges\/[^/]+\/resend$/, "/challenges/{challengeId}/resend"),
      status: response.status(), fromServiceWorker: response.fromServiceWorker() };
    report.network.push(row);
    const headers = response.headers();
    row.responseCorrelationHeader = headers["x-correlation-id"] ?? null;
    row.correlationId = firstHeader(row.responseCorrelationHeader);
    row.requestId = headers["x-request-id"] ?? null;
    if (row.status >= 400) {
      // Navigation/logout can interrupt body collection. Keep metadata either way.
      responseTasks.push(Promise.race([response.json().catch(() => null), delay(2000)])
        .then((problem) => { row.problem = select(problem, ["code", "status", "correlationId"]); }));
    }
  });
}

async function clickFor(page, method, path, button) {
  const [response] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === prefix + path && r.request().method() === method),
    button.click(),
  ]);
  return response;
}

async function mailboxOtp(actor, correlationId) {
  assert(correlationId, "Login response must have a correlation ID");
  const mailbox = "http://127.0.0.1:18191/messages?destination=" + actor.phone;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(mailbox, { headers: { "X-QA-SMS-Token": config.secrets.QA_SMS_TOKEN },
      signal: AbortSignal.timeout(2500) });
    assert.equal(response.status, 200, "QA mailbox should be readable");
    // Match the OTP to this login response. Old OTPs in the dev mailbox stay unused.
    const message = (await response.json()).find((entry) => entry.type === "OTP" && entry.correlationId === correlationId);
    if (message) {
      assert(/^\d{6,8}$/.test(message.otp) && message.destination === actor.phone, "Invalid QA OTP delivery metadata");
      return message.otp;
    }
    await delay(200);
  }
  throw new Error("No OTP delivered for this login");
}

// Reuse this helper for later staff cases by passing a staff fixture and home route.
async function login(actor, { screenshots = false } = {}) {
  const context = await browser.newContext({ viewport: report.viewport, locale: "vi-VN", timezoneId: report.timezone });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  observe(page, actor);
  await page.goto(origin + "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(actor.name);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(config.secrets.APP_QA_PASSWORD);
  const challenge = await clickFor(page, "POST", "/auth/login", page.getByRole("button", { name: "Đăng nhập", exact: true }));
  requireCheck("Login requests OTP", challenge.status() === 202, { actor: actor.name, status: challenge.status() });
  const otpInput = page.getByLabel("Mã OTP", { exact: true });
  await otpInput.waitFor();
  if (screenshots) await capture(page, "01-otp");
  await otpInput.fill(await mailboxOtp(actor, firstHeader(await challenge.headerValue("x-correlation-id"))));
  const verified = await clickFor(page, "POST", "/auth/otp/verify",
    page.getByRole("button", { name: "Xác minh OTP", exact: true }));
  requireCheck("OTP creates a session", verified.status() === 200, { actor: actor.name, status: verified.status() });
  await page.waitForURL((url) => url.pathname === actor.home || url.pathname.startsWith(actor.home + "/"));
  const [sessionCookie] = (await context.cookies()).filter((cookie) => cookie.name === "DB_SESSION");
  const sw = await page.evaluate(async () => ({ controller: Boolean(navigator.serviceWorker.controller),
    registrations: (await navigator.serviceWorker.getRegistrations()).length }));
  const evidence = { actor: actor.name, route: new URL(page.url()).pathname, serviceWorker: sw,
    sessionCookie: select(sessionCookie, ["name", "httpOnly", "secure", "sameSite", "path"]) };
  report.sessions.push(evidence);
  requireCheck("QA cookie and no MSW", sessionCookie?.httpOnly && !sw.controller && sw.registrations === 0, evidence);
  if (screenshots) await capture(page, "02-customer");
  return { page, context };
}

async function getAccount(page, suffix) {
  // The real dashboard has already loaded. Use the read endpoint to resolve the
  // fixture identity without relying on account IDs being 1 and 2 on every run.
  const response = await page.evaluate(async () => {
    const r = await fetch("/api/v1/accounts", { cache: "no-store" });
    const body = await r.json();
    return { status: r.status, accounts: body.items?.map(({ accountId, accountNumberMasked }) => ({ accountId, accountNumberMasked })) };
  });
  const matches = response.accounts?.filter((entry) => entry.accountNumberMasked.endsWith(suffix)) ?? [];
  requireCheck("Actor owns the fixture account", response.status === 200 && matches.length === 1, { suffix, status: response.status });
  return matches[0].accountId;
}

async function openHistory(page, reference, direction, screenshot) {
  const history = await clickFor(page, "GET", "/transactions",
    page.getByRole("navigation", { name: "Điều hướng khách hàng", exact: true }).getByRole("link", { name: "Lịch sử giao dịch", exact: true }));
  const rows = (await history.json()).items ?? [];
  const index = rows.findIndex((entry) => entry.reference === reference);
  const match = rows[index];
  requireCheck("History contains the same transfer", history.status() === 200 && match?.direction === direction
    && match.amount === amount, { reference, direction: match?.direction, status: history.status() });
  const detailButton = page.getByRole("main").getByRole("button", { name: new RegExp(reference) });
  const detail = await clickFor(page, "GET", "/transactions/" + reference, detailButton);
  requireCheck("History detail matches the transfer", detail.status() === 200 && (await detail.json()).reference === reference,
    { reference, status: detail.status() });
  await page.getByText(reference, { exact: true }).waitFor();
  await capture(page, screenshot);
}

function reconcile(before, after, source, destination, wire) {
  const fromBefore = before.accounts.find((account) => account.id === source);
  const toBefore = before.accounts.find((account) => account.id === destination);
  const fromAfter = after.accounts.find((account) => account.id === source);
  const toAfter = after.accounts.find((account) => account.id === destination);
  const minor = (value) => BigInt(value.replace(".", ""));
  const delta = minor(amount);
  requireCheck("One terminal transfer with matching API/DB correlation",
    after.pairTransferCount === before.pairTransferCount + 1 && after.transfer?.reference === wire.reference
    && after.transfer.status === "COMPLETED" && after.transfer.correlationId === wire.correlationId
    && after.transfer.amount === amount && after.transfer.currency === "VND", after.transfer);
  check("One debit, one credit and conserved balances",
    after.ledger.length === 2 && after.ledger.every((row) => row.amount === amount
      && row.currency === "VND" && row.correlationId === wire.correlationId)
    && after.ledger[0].sequence === 1 && after.ledger[0].type === "DEBIT" && after.ledger[0].accountId === source
    && after.ledger[1].sequence === 2 && after.ledger[1].type === "CREDIT" && after.ledger[1].accountId === destination
    && minor(fromBefore.available) - minor(fromAfter.available) === delta
    && minor(fromBefore.ledger) - minor(fromAfter.ledger) === delta
    && minor(toAfter.available) - minor(toBefore.available) === delta
    && minor(toAfter.ledger) - minor(toBefore.ledger) === delta
    && after.ledger[0].balanceAfter === fromAfter.ledger && after.ledger[1].balanceAfter === toAfter.ledger,
    { ledger: after.ledger, before: before.accounts, after: after.accounts });
  check("Movement, idempotency, reservation and usage settled once",
    after.movement?.amount === amount && after.movement.sourceAccountId === source && after.movement.destinationAccountId === destination
    && after.idempotency?.status === "COMPLETED" && after.idempotency.responseStatus === 201
    && after.reservation?.state === "SETTLED" && after.reservation.amount === amount
    && after.reservation.effectCount === after.usageEffects.length && after.usageEffects.some((row) => row.scope === "CUSTOMER")
    && after.usageEffects.every((row) => row.amount === amount && row.count === 1),
    select(after, ["movement", "idempotency", "reservation", "usageEffects"]));
  check("Audit C1 and outbox match the transaction",
    after.audit.length === 2 && after.audit[0].action === "TRANSFER_CREATED" && after.audit[1].action === "TRANSFER_COMPLETED"
    && after.audit.every((entry) => entry.correlationId === wire.correlationId)
    && after.outbox.length === 1 && after.outbox[0].reference === wire.reference
    && after.outbox[0].correlationId === wire.correlationId && after.outbox[0].outcome === "COMPLETED"
    && after.outbox[0].channel === "SMS" && /^\*{4} \*{4} \d{4}$/.test(after.outbox[0].accountMasked),
    select(after, ["audit", "outbox"]));
}

function matchedRequests() {
  const logText = docker(["logs", "--since", report.startedAt, project + "-backend-1"],
    { stdio: ["ignore", "pipe", "pipe"] });
  const log = logText.split("\n").flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  }).filter((entry) => entry.event === "HTTP_REQUEST_COMPLETED");
  const byRequest = new Map(log.map((entry) => [entry.request_id, entry]));
  return report.network.map((row) => {
    const match = byRequest.get(row.requestId);
    return { ...select(row, ["actor", "method", "path", "status", "correlationId", "requestId"]),
      matched: Boolean(match && match.correlation_id === row.correlationId && match.status === row.status
        && match.method === row.method) };
  });
}

function correlate() {
  const matched = matchedRequests();
  json("be-correlation.json", matched);
  check("Browser responses reach BE with MSW inactive",
    matched.length > 0 && matched.every((row) => row.matched) && report.network.every((row) => !row.fromServiceWorker && !row.evidenceError),
    { matched: matched.filter((row) => row.matched).length, total: matched.length });
}

async function main() {
  config = read(join(state, "config.json"));
  const runtime = read(join(state, "runtime.json"));
  project = config.project;
  assert(/^banking-qa-vp03-[0-9a-f]{8}$/.test(project) && runtime.project === project, "VP-03 requires isolated state");
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", cwd: repo }).trim();
  assert.equal(runtime.sourceSha, head, "Rebuild the QA stack for the current revision");
  const backendContainer = project + "-backend-1";
  assert.equal(docker(["inspect", "--format", '{{index .Config.Labels "qa.task"}}', backendContainer]), "VP-03");
  const image = docker(["inspect", "--format", "{{.Image}}", backendContainer]);
  const jarSha256 = docker(["exec", project + "-backend-1", "sha256sum", "/vp03/app.jar"]).split(/\s/)[0];
  assert.equal(jarSha256, runtime.jarSha256, "Running JAR does not match the VP-03 manifest");
  const api = readFileSync(join(repo, "digitalbanking-docs/openapi/digital-banking-v1.yaml"));
  report.runtime = { ...runtime, imageId: image, openapiVersion: api.toString().match(/^  version: (.+)$/m)?.[1],
    openapiSha256: createHash("sha256").update(api).digest("hex") };
  const entry = resolve(process.env.VP03_PLAYWRIGHT_MODULE ?? "playwright/index.mjs");
  report.playwright = read(join(dirname(entry), "package.json")).version;
  assert.equal(report.playwright, "1.62.1", "VP-03 pins Playwright 1.62.1");
  const { chromium } = await import(pathToFileURL(entry).href);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  report.chrome = browser.version();

  phase = "auth";
  const senderSession = await login(sender, { screenshots: true });
  const receiverSession = await login(receiver);
  const page = senderSession.page;
  const source = await getAccount(page, sender.suffix);
  const destination = await getAccount(receiverSession.page, receiver.suffix);
  assert.notEqual(source, destination, "Fixture requires different owners and accounts");
  await Promise.all(responseTasks);
  const bootstrap = matchedRequests().filter((row) => row.path === prefix + "/auth/otp/verify");
  requireCheck("Both sessions were created by the VP-03 backend before submitting money",
    bootstrap.length === 2 && bootstrap.every((row) => row.matched));
  const before = snapshot(source, destination);
  json("db-before.json", before);

  phase = "transfer";
  step = "select source account";
  await page.goto(origin + "/customer/transfers/new");
  await page.locator("#transfer-source").click();
  await page.locator(".ant-select-dropdown:visible .ant-select-item-option-content")
    .filter({ hasText: sender.suffix }).click();
  const amountInput = page.getByLabel("Số tiền (VND)", { exact: true });
  await amountInput.fill(amount);
  await page.getByLabel("Nội dung", { exact: true }).fill("VP-03 smoke");
  await page.getByLabel("Số tài khoản người nhận", { exact: true }).fill("000000000012");
  step = "resolve recipient";
  const [resolved] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/transfer-recipients/resolve" && r.request().method() === "POST"),
    page.getByLabel("Số tài khoản người nhận", { exact: true }).blur(),
  ]);
  requireCheck("Recipient resolution", resolved.status() === 200, { status: resolved.status() });
  step = "review and submit";
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await capture(page, "03-transfer-review");
  const created = await clickFor(page, "POST", "/transfers",
    page.getByRole("button", { name: "Xác nhận chuyển tiền", exact: true }));
  const body = await created.json();
  requireCheck("Transfer returns 201 COMPLETED", created.status() === 201 && body.status === "COMPLETED",
    { http: created.status(), status: body.status });
  const wire = { ...select(body, ["reference", "correlationId", "amount", "completedAt"]),
    sourceMasked: body.sourceAccount?.accountNumberMasked, destinationMasked: body.destinationAccount?.accountNumberMasked };
  report.transfer = wire;
  requireCheck("Transfer correlation available in body and header",
    Boolean(wire.correlationId) && wire.correlationId === firstHeader(await created.headerValue("x-correlation-id")), wire);
  const mainArea = page.getByRole("main");
  await mainArea.getByText("Chuyển tiền thành công", { exact: true }).waitFor();
  await mainArea.getByText(wire.reference, { exact: true }).waitFor();
  await capture(page, "04-receipt");
  const receipt = {
    sourceMasked: Boolean(wire.sourceMasked) && await mainArea.getByText(wire.sourceMasked, { exact: false }).count() > 0,
    destinationMasked: Boolean(wire.destinationMasked) && await mainArea.getByText(wire.destinationMasked, { exact: false }).count() > 0,
    completedAt: await mainArea.getByText(/Thời điểm|Thời gian|Hoàn tất lúc/i).count() > 0,
  };
  check("VP-06 receipt includes timestamp and masked accounts", Object.values(receipt).every(Boolean), receipt);
  step = "snapshot and reconcile";
  const after = snapshot(source, destination, wire.reference);
  json("db-after.json", after);
  reconcile(before, after, source, destination, wire);

  phase = "history";
  step = undefined;
  await openHistory(page, wire.reference, "DEBIT", "05-sender-history");
  await openHistory(receiverSession.page, wire.reference, "CREDIT", "06-receiver-history");
  phase = "logout";
  for (const session of [senderSession, receiverSession]) {
    const signout = await clickFor(session.page, "POST", "/auth/logout",
      session.page.getByRole("button", { name: "Đăng xuất", exact: true }));
    await session.page.getByLabel("Tên đăng nhập", { exact: true }).waitFor();
    const sessionStatus = await session.page.evaluate(async () => (await fetch("/api/v1/auth/session", { cache: "no-store" })).status);
    check("Logout clears cookie and protected session", signout.status() === 204 && sessionStatus === 401
      && !(await session.context.cookies()).some((cookie) => cookie.name === "DB_SESSION"),
      { signout: signout.status(), session: sessionStatus });
  }
  await capture(page, "07-logout");
  report.runner = "Completed";
}

try {
  await main();
} catch (error) {
  // Playwright exceptions can contain input value or locator arguments. Keep the phase
  // and type and use safe assertion metadata for diagnostics.
  report.failure = { phase, step, name: error.name,
    ...(error.name === "AssertionError" ? { assertion: report.assertions.findLast((entry) => entry.status === "Fail")?.id } : {}) };
  report.runner = "Interrupted";
} finally {
  await Promise.all(responseTasks);
  if (project && report.network.length) {
    try { correlate(); } catch { check("BE correlation log available", false); }
  }
  check("No browser JavaScript errors", report.pageErrors.length === 0, report.pageErrors);
  const failed = report.assertions.filter((entry) => entry.status === "Fail");
  report.business = report.runner === "Completed" ? (failed.length ? "Fail" : "Pass") : (failed.length ? "Fail" : "Blocked");
  report.finishedAt = new Date().toISOString();
  json("result.json", report);
  process.exitCode = report.business === "Pass" ? 0 : report.business === "Fail" ? 1 : 2;
  console.log(JSON.stringify({ runner: report.runner, business: report.business, failure: report.failure,
    failed: failed.map((entry) => entry.id), requests: report.network.length }));
  await browser?.close();
}

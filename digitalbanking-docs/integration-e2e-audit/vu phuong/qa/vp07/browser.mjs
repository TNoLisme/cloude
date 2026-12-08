import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const [state, output] = process.argv.slice(2).map((p) => resolve(p));
assert(state && output, "Usage: browser.mjs <VP-03 private state> <new evidence directory>");
mkdirSync(output); // Refuse to overwrite an earlier run.
mkdirSync(join(output, "browser"));
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../../../..");
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const config = read(join(state, "config.json"));
const runtime = read(join(state, "runtime.json"));
const project = config.project;
assert(/^banking-qa-vp03-[0-9a-f]{8}$/.test(project) && runtime.project === project);
const origin = "http://127.0.0.1:5189";
const flag = "db.transfer-review-required.v1";
const report = { startedAt: new Date().toISOString(), runtime, assertions: [], network: [], bindings: [], runner: "Started" };
const write = (name, data) => writeFileSync(join(output, name), JSON.stringify(data, null, 2) + "\n");
const hash = (data) => createHash("sha256").update(data).digest("hex");
const docker = (args, input) => execFileSync("docker", args, { encoding: "utf8", input, timeout: 15000, stdio: ["pipe", "pipe", "pipe"] });
const money = (s) => BigInt(s.replace(".", ""));
let browser, source, destination, currentPage;
const rawPosts = []; // Never serialize these: keys and payloads remain in memory.
const responseTasks = [];
function check(id, pass, observation = {}) {
  report.assertions.push({ id, status: pass ? "Pass" : "Fail", observation });
  assert(pass, id);
}
function snapshot(name, reference = "") {
  assert(/^\d+$/.test(source) && /^\d+$/.test(destination));
  assert(!reference || /^TXN[0-9]{8}[A-Z0-9]{8,20}$/.test(reference));
  const data = JSON.parse(docker(["exec", "-i", project + "-postgres-1", "psql", "-qAtX", "-U", "postgres", "-d", "digital_banking",
    "-v", "ON_ERROR_STOP=1", "-v", "source=" + source, "-v", "destination=" + destination, "-v", "reference=" + reference],
  readFileSync(join(here, "../vp03/snapshot.sql"), "utf8")));
  write(name + ".json", data);
  return data;
}
async function capture(page, name) {
  await page.screenshot({ path: join(output, "browser", name + ".png"), fullPage: true, animations: "disabled",
    mask: [page.getByLabel("Mật khẩu", { exact: true }), page.getByLabel("Mã OTP", { exact: true }),
      page.getByLabel("Số tài khoản người nhận", { exact: true })] });
}
function observe(page) {
  page.on("request", (req) => {
    if (req.method() === "POST" && new URL(req.url()).pathname === "/api/v1/transfers") {
      rawPosts.push({ key: req.headers()["idempotency-key"], body: req.postData() });
    }
  });
  page.on("response", (res) => {
    const url = new URL(res.url());
    if (url.origin !== origin || !url.pathname.startsWith("/api/v1/")) return;
    const headers = res.headers();
    const row = { method: res.request().method(), path: url.pathname.replace(/\/challenges\/[^/]+\/resend/, "/challenges/{id}/resend"),
      status: res.status(), correlationId: headers["x-correlation-id"]?.split(",")[0], requestId: headers["x-request-id"],
      replayed: headers["idempotent-replayed"] === "true", fromServiceWorker: res.fromServiceWorker() };
    report.network.push(row);
    if (url.pathname === "/api/v1/transfers") responseTasks.push(res.json().then((body) => {
      row.code = body.code; row.reference = body.reference; row.bodyCorrelationId = body.correlationId;
    }).catch(() => {}));
  });
}
async function clickFor(page, path, name) {
  const [res] = await Promise.all([page.waitForResponse((r) => new URL(r.url()).pathname === "/api/v1" + path && r.request().method() === "POST"),
    page.getByRole("button", { name, exact: true }).click()]);
  return res;
}
async function otp(correlationId, phone = "0900000011") {
  for (let i = 0; i < 30; i++) {
    const res = await fetch("http://127.0.0.1:18191/messages?destination=" + phone,
      { headers: { "X-QA-SMS-Token": config.secrets.QA_SMS_TOKEN }, signal: AbortSignal.timeout(3000) });
    assert.equal(res.status, 200);
    const message = (await res.json()).find((m) => m.type === "OTP" && m.correlationId === correlationId);
    if (message) return message.otp;
    await delay(200);
  }
  throw new Error("No matching OTP delivery");
}
async function login(page, name = "qa-sender", phone = "0900000011") {
  await page.goto(origin + "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(name);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(config.secrets.APP_QA_PASSWORD);
  const challenge = await clickFor(page, "/auth/login", "Đăng nhập");
  assert.equal(challenge.status(), 202);
  await page.getByLabel("Mã OTP", { exact: true }).fill(await otp((await challenge.headerValue("x-correlation-id")).split(",")[0], phone));
  const verified = await clickFor(page, "/auth/otp/verify", "Xác minh OTP");
  assert.equal(verified.status(), 200);
  await page.waitForURL((url) => url.pathname === "/customer");
}
async function form(page, amount, description) {
  await page.goto(origin + "/customer/transfers/new");
  await page.locator("#transfer-source").click();
  await page.locator(".ant-select-dropdown:visible .ant-select-item-option-content").filter({ hasText: "0011" }).click();
  await page.getByLabel("Số tiền (VND)", { exact: true }).fill(amount);
  await page.getByLabel("Nội dung", { exact: true }).fill(description);
  await page.getByLabel("Số tài khoản người nhận", { exact: true }).fill("000000000012");
  const [recipient] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/transfer-recipients/resolve" && r.request().method() === "POST"),
    page.getByLabel("Số tài khoản người nhận", { exact: true }).blur(),
  ]);
  assert.equal(recipient.status(), 200);
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
}
function binding(id, start) {
  const posts = rawPosts.slice(start);
  check(id, posts.length >= 2 && posts.every((p) => p.key === posts[0].key && p.body === posts[0].body));
  report.bindings.push({ id, posts: posts.length, sameKey: true, sameBody: true, keySha256: hash(posts[0].key), bodySha256: hash(posts[0].body) });
}
function reconcile(id, before, after, amount) {
  const delta = money(amount);
  const account = (s, accountId) => s.accounts.find((a) => a.id === accountId);
  check(id + ": one transfer and balanced ledger", after.pairTransferCount === before.pairTransferCount + 1
    && after.transfer.status === "COMPLETED" && after.transfer.amount === amount && after.ledger.length === 2
    && after.ledger[0].type === "DEBIT" && after.ledger[0].accountId === source
    && after.ledger[1].type === "CREDIT" && after.ledger[1].accountId === destination
    && after.ledger.every((l) => l.amount === amount && l.currency === "VND")
    && money(account(before, source).available) - money(account(after, source).available) === delta
    && money(account(after, destination).available) - money(account(before, destination).available) === delta
    && money(account(before, source).ledger) - money(account(after, source).ledger) === delta
    && money(account(after, destination).ledger) - money(account(before, destination).ledger) === delta);
  check(id + ": movement, usage, reservation, audit and outbox", after.movement?.amount === amount
    && after.idempotency.status === "COMPLETED" && after.idempotency.responseStatus === 201
    && after.reservation.state === "SETTLED" && after.reservation.amount === amount
    && after.usageEffects.length === after.reservation.effectCount && after.usageEffects.some((e) => e.scope === "CUSTOMER")
    && after.usageEffects.every((e) => e.amount === amount && e.count === 1)
    && after.audit.length === 2 && after.audit.map((a) => a.action).join() === "TRANSFER_CREATED,TRANSFER_COMPLETED"
    && after.audit.every((a) => a.correlationId === after.transfer.correlationId)
    && after.outbox.length === 1 && after.outbox[0].reference === after.transfer.reference
    && after.outbox[0].correlationId === after.transfer.correlationId && after.outbox[0].outcome === "COMPLETED");
}
async function loseCommittedResponse(page, name) {
  let committed;
  await page.route("**/api/v1/transfers", async (route) => {
    const res = await route.fetch(); // Real request reaches BE and commits before response is dropped.
    assert.equal(res.status(), 201);
    committed = await res.json();
    snapshot(name + "-committed", committed.reference);
    await route.abort("failed");
  }, { times: 1 });
  await page.getByRole("button", { name: "Xác nhận chuyển tiền", exact: true }).click();
  await page.getByRole("heading", { name: "Chưa xác định kết quả", exact: true }).waitFor();
  assert(committed?.reference);
  await capture(page, name + "-unknown");
  return committed;
}
async function main() {
  assert.equal(execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(), runtime.sourceSha);
  assert.equal(docker(["inspect", "--format", "{{.State.Health.Status}}", project + "-backend-1"]).trim(), "healthy");
  assert.equal(docker(["exec", project + "-backend-1", "sha256sum", "/vp03/app.jar"]).split(/\s/)[0], runtime.jarSha256);
  const entry = process.env.VP03_PLAYWRIGHT_MODULE;
  assert(entry, "Set VP03_PLAYWRIGHT_MODULE to Playwright 1.62.1 index.mjs");
  assert.equal(read(join(dirname(entry), "package.json")).version, "1.62.1");
  const { chromium } = await import(pathToFileURL(entry).href);
  browser = await chromium.launch({ ...(process.env.VP03_CHROMIUM_EXECUTABLE ? { executablePath: process.env.VP03_CHROMIUM_EXECUTABLE } : { channel: "chrome" }), headless: true });
  report.chrome = browser.version();
  report.node = process.version;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  const page = await context.newPage();
  currentPage = page;
  page.setDefaultTimeout(15000);
  observe(page);
  await login(page);
  const accounts = await page.evaluate(async () => (await (await fetch("/api/v1/accounts")).json()).items);
  source = accounts.find((a) => a.accountNumberLast4 === "0011" || a.accountNumberMasked.endsWith("0011")).accountId;
  destination = JSON.parse(docker(["exec", project + "-postgres-1", "psql", "-qAtX", "-U", "postgres", "-d", "digital_banking", "-c",
    "SELECT to_json(account_id::text) FROM banking.account WHERE account_no_last4='0012'"]));
  check("Real QA session without MSW", await page.evaluate(async () => !navigator.serviceWorker.controller && (await navigator.serviceWorker.getRegistrations()).length === 0));
  const before = snapshot("stepup-before");
  await form(page, "10000000.00", "VP-07 step-up");
  let start = rawPosts.length;
  const pendingChallenge = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/v1/transfers");
  await page.getByRole("button", { name: "Xác nhận chuyển tiền", exact: true }).evaluate((button) => { button.click(); button.click(); });
  const challengeResponse = await pendingChallenge;
  const challenge = await challengeResponse.json();
  check("428 before T1", challengeResponse.status() === 428 && challenge.challenge.purpose === "TRANSFER_STEP_UP");
  const after428 = snapshot("stepup-428");
  check("428 keeps money and transfer count unchanged", JSON.stringify(before.accounts) === JSON.stringify(after428.accounts)
    && before.pairTransferCount === after428.pairTransferCount);
  await capture(page, "01-stepup-428");
  const code = await otp((await challengeResponse.headerValue("x-correlation-id")).split(",")[0]);
  await page.getByLabel("Mã OTP", { exact: true }).fill((code[0] === "0" ? "1" : "0") + code.slice(1));
  check("Wrong OTP rejected", (await clickFor(page, "/auth/step-up/verify", "Xác minh OTP")).status() === 401);
  await page.getByLabel("Mã OTP", { exact: true }).fill(code);
  const completed = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/v1/transfers" && r.status() === 201);
  check("OTP verified", (await clickFor(page, "/auth/step-up/verify", "Xác minh OTP")).status() === 200);
  const body = await (await completed).json();
  await page.getByText(body.reference, { exact: true }).waitFor();
  binding("428 continuation keeps actor/key/body", start);
  check("Double click creates only one initial POST", rawPosts.length - start === 2);
  reconcile("Step-up", before, snapshot("stepup-after", body.reference), "10000000.00");
  await capture(page, "02-stepup-completed");

  await form(page, "2000.01", "VP-07 lost response retry");
  const lostBefore = snapshot("lost-before");
  start = rawPosts.length;
  const lost = await loseCommittedResponse(page, "03-lost");
  check("Unknown persists only generic warning", await page.evaluate((key) => localStorage.getItem(key), flag) === "1");
  const replay = await clickFor(page, "/transfers", "Gửi lại cùng lệnh");
  check("Exact terminal replay after dropped committed response", replay.status() === 201 && await replay.headerValue("idempotent-replayed") === "true"
    && JSON.stringify(await replay.json()) === JSON.stringify(lost));
  await page.getByText(lost.reference, { exact: true }).waitFor();
  binding("Lost response retry keeps key/body", start);
  reconcile("Lost response retry", lostBefore, snapshot("lost-after", lost.reference), "2000.01");
  await capture(page, "04-replay-completed");

  await form(page, "1000.01", "VP-07 unknown reload");
  const reloadBefore = snapshot("reload-before");
  const committed = await loseCommittedResponse(page, "05-reload");
  const countBeforeReload = rawPosts.length;
  await page.reload();
  await page.getByText("Có yêu cầu chuyển tiền cần kiểm tra kết quả.", { exact: true }).waitFor();
  const tab = await context.newPage();
  observe(tab);
  await tab.goto(origin + "/customer/transfers/new");
  await tab.getByText("Có yêu cầu chuyển tiền cần kiểm tra kết quả.", { exact: true }).waitFor();
  await form(tab, "500.01", "VP-07 blocked fresh intent");
  await tab.getByRole("button", { name: "Xác nhận chuyển tiền", exact: true }).click();
  await tab.getByText("Cần đối chiếu kết quả trước khi tạo yêu cầu mới.", { exact: true }).waitFor();
  await capture(page, "06-reload-guard");
  await capture(tab, "07-new-tab-guard");
  check("Reload and new tab never resend", rawPosts.length === countBeforeReload);
  const storage = await page.evaluate(() => ({ local: Object.entries(localStorage), session: Object.entries(sessionStorage) }));
  const raw = rawPosts.flatMap((p) => [p.key, p.body, JSON.parse(p.body).description]);
  check("Storage has no raw intent, reference or OTP", !raw.some((v) => JSON.stringify(storage).includes(v))
    && !JSON.stringify(storage).includes(committed.reference) && !JSON.stringify(storage).includes(code));
  // The multi-tab guard left this page in the background. Simulate a user selecting it.
  await page.bringToFront();
  await page.goto(origin + "/customer/transfers/recovery");
  await page.getByLabel("Mã giao dịch", { exact: true }).fill("TXN20261204ZZZZZZZZZZZZZZZZZZZZ");
  await Promise.all([page.waitForResponse((r) => r.url().includes("/api/v1/transfers/TXN20261204ZZZZZZZZZZZZZZZZZZZZ")),
    page.getByRole("button", { name: "Kiểm tra trạng thái", exact: true }).click()]);
  await page.getByText("Chưa tìm thấy giao dịch theo mã này. Điều đó không chứng minh yêu cầu trước chưa được thực hiện.", { exact: true }).waitFor();
  // A response event precedes React's error/finally render; do not click through its loading guard.
  await page.getByText("Chưa tìm thấy giao dịch theo mã này. Điều đó không chứng minh yêu cầu trước chưa được thực hiện.", { exact: true }).waitFor();
  check("404 never clears unknown warning", await page.evaluate((key) => localStorage.getItem(key), flag) === "1");
  await capture(page, "08a-not-found-remains-unknown");
  await page.getByLabel("Mã giao dịch", { exact: true }).fill(committed.reference);
  const [lookup] = await Promise.all([page.waitForResponse((r) => new URL(r.url()).pathname === "/api/v1/transfers/" + committed.reference),
    page.getByRole("button", { name: "Kiểm tra trạng thái", exact: true }).click()]);
  check("Manual GET terminal after reload cannot rebind old attempt", lookup.status() === 200
    && (await lookup.json()).status === "COMPLETED" && await page.evaluate((key) => localStorage.getItem(key), flag) === "1");
  await capture(page, "08-before-session-switch");
  await clickFor(page, "/auth/logout", "Đăng xuất");
  await login(page, "qa-receiver", "0900000012");
  await page.goto(origin + "/customer/transfers/new");
  await page.getByText("Có yêu cầu chuyển tiền cần kiểm tra kết quả.", { exact: true }).waitFor();
  check("Actor switch retains warning without resend", rawPosts.length === countBeforeReload
    && await page.evaluate((key) => localStorage.getItem(key), flag) === "1");
  reconcile("Reload without retry", reloadBefore, snapshot("reload-after", committed.reference), "1000.01");
  await capture(page, "09-other-actor-guard");
  await Promise.all(responseTasks);
  const log = docker(["logs", "--since", report.startedAt, project + "-backend-1"]).split("\n").flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
  const byRequest = new Map(log.filter((r) => r.event === "HTTP_REQUEST_COMPLETED").map((r) => [r.request_id, r]));
  const matches = report.network.map((r) => ({ ...r, matched: byRequest.get(r.requestId)?.correlation_id === r.correlationId
    && byRequest.get(r.requestId)?.status === r.status }));
  write("be-correlation.json", matches);
  check("All observed API responses match real backend logs", matches.length > 0 && matches.every((r) => r.matched && !r.fromServiceWorker));
  report.runner = "Completed";
}
try { await main(); } catch (error) {
  report.runner = "Failed";
  if (currentPage) await capture(currentPage, "failure-state").catch(() => {});
  // Avoid dumping credentials or a request body from browser/transport exceptions.
  report.failure = { name: error.name, message: error.message.split("\n")[0].slice(0, 220) };
  process.exitCode = 1;
} finally {
  await Promise.allSettled(responseTasks);
  report.finishedAt = new Date().toISOString();
  write("result.json", report);
  await browser?.close();
}
console.log(JSON.stringify({ runner: report.runner, assertions: report.assertions.length, failure: report.failure }));

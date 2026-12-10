// Real Chromium + API. No MSW routes, auth storage dump, HAR or raw payload output.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

assert(process.env.VP01_PLAYWRIGHT_MODULE, "Set VP01_PLAYWRIGHT_MODULE to playwright/index.mjs (1.65.1)");
const { chromium } = await import(pathToFileURL(process.env.VP01_PLAYWRIGHT_MODULE).href);
const secrets = JSON.parse(readFileSync(join(homedir(), ".local/share/cloude-qa/vp01/secrets.json")));
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const report = { startedAt: new Date().toISOString(), browser: browser.version(),
  origin: "http://127.0.0.1:5181", viewport: { width: 1440, height: 1000 }, requests: [], pageErrors: [] };
const pending = [];
page.on("pageerror", error => report.pageErrors.push(error.name));
page.on("response", response => {
  if (!new URL(response.url()).pathname.startsWith("/api/v1/")) return;
  pending.push((async () => {
    const headers = await response.allHeaders();
    const requestHeaders = await response.request().allHeaders();
    report.requests.push({ method: response.request().method(), path: new URL(response.url()).pathname,
      status: response.status(), fromServiceWorker: response.fromServiceWorker(),
      requestCorrelationId: requestHeaders["x-correlation-id"] ?? null,
      correlationId: headers["x-correlation-id"] ?? null, requestId: headers["x-request-id"] ?? null });
  })());
});
try {
  await page.goto(`${report.origin}/login`);
  await page.getByLabel("Tên đăng nhập", { exact: true }).waitFor();
  await page.screenshot({ path: join(out, "01-login.png"), fullPage: true });
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("qa-sender");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const loginResponse = page.waitForResponse(x => new URL(x.url()).pathname === "/api/v1/auth/login");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  assert.equal((await loginResponse).status(), 202);
  await page.getByLabel("Mã OTP", { exact: true }).waitFor();
  await page.screenshot({ path: join(out, "02-otp-challenge.png"), fullPage: true });
  const messages = await fetch("http://127.0.0.1:18181/messages?destination=0900000011", {
    headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN } });
  assert.equal(messages.status, 200);
  const otp = (await messages.json()).find(x => x.type === "OTP")?.otp;
  assert(otp, "OTP delivery missing");
  await page.getByLabel("Mã OTP", { exact: true }).fill(otp);
  const verified = page.waitForResponse(x => new URL(x.url()).pathname === "/api/v1/auth/otp/verify");
  const accountsLoaded = page.waitForResponse(x => new URL(x.url()).pathname === "/api/v1/accounts" && x.status() === 200);
  await page.getByRole("button", { name: "Xác minh OTP", exact: true }).click();
  assert.equal((await verified).status(), 200);
  const accountsResponse = await accountsLoaded;
  const accounts = await accountsResponse.json();
  assert.equal(accounts.items.length, 2);
  await page.waitForURL("**/customer");
  await page.getByText("0011", { exact: false }).first().waitFor();
  await page.screenshot({ path: join(out, "03-customer-accounts.png"), fullPage: true });
  report.accounts = accounts.items.map(x => ({ accountId: x.accountId, accountNumberMasked: x.accountNumberMasked, availableBalance: x.availableBalance }));
  report.serviceWorkers = await page.evaluate(async () => ({
    controller: navigator.serviceWorker.controller?.scriptURL ?? null,
    registrations: (await navigator.serviceWorker.getRegistrations()).map(x => x.active?.scriptURL ?? null),
  }));
  assert.equal(report.serviceWorkers.controller, null);
  assert.equal(report.serviceWorkers.registrations.length, 0);
  report.cookie = (await context.cookies()).filter(x => x.name === "DB_SESSION")
    .map(x => ({ name: x.name, httpOnly: x.httpOnly, secure: x.secure, sameSite: x.sameSite, path: x.path }));
  assert.equal(report.cookie.length, 1);
  assert.equal(report.cookie[0].httpOnly, true);
  await page.reload();
  await page.getByText("0011", { exact: false }).first().waitFor();
  await page.screenshot({ path: join(out, "04-reloaded-accounts.png"), fullPage: true });
  await Promise.all(pending);
  assert(report.requests.every(x => !x.fromServiceWorker && x.correlationId));
  assert(report.requests.some(x => x.path === "/api/v1/accounts" && x.status === 200));
  assert.equal(report.pageErrors.length, 0);
  report.result = "PASS";
} finally {
  await Promise.allSettled(pending);
  report.finishedAt = new Date().toISOString();
  writeFileSync(join(out, "browser-smoke.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}
console.log("PASS: real browser login202→OTP200→accounts200→reload; MSW controller/registrations absent; safe evidence saved.");

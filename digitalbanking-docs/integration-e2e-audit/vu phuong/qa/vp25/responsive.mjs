import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
const [state, output] = process.argv.slice(2);
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
assert.match(runtime.project, /^banking-qa-vp03-[a-f0-9]{8}$/);
mkdirSync(output);
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { status: "FAIL", browser: browser.version(), scope: "loaded dashboard; CSS zoom only", checks: [], network: [], pageErrors: [] };
try {
  const context = await browser.newContext({ locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  const page = await context.newPage();
  page.on("pageerror", error => report.pageErrors.push(error.name));
  page.on("response", response => {
    const path = new URL(response.url()).pathname;
    if (path.startsWith("/api/v1/")) report.network.push({ path, status: response.status(), fromServiceWorker: response.fromServiceWorker() });
  });
  await page.goto("http://127.0.0.1:5189/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("qa-sender");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const [login] = await Promise.all([page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/auth/login"), page.getByRole("button", { name: "Đăng nhập", exact: true }).click()]);
  assert.equal(login.status(), 202);
  const trace = login.headers()["x-correlation-id"];
  let code;
  for (let i = 0; i < 20 && !code; i++) {
    const response = await fetch("http://127.0.0.1:18191/messages?destination=0900000011", { headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN } });
    code = (await response.json()).find(row => row.type === "OTP" && row.correlationId === trace)?.otp;
    if (!code) await delay(200);
  }
  assert(code);
  await page.getByLabel("Mã OTP", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Xác minh OTP", exact: true }).click();
  await page.waitForURL("**/customer");
  await page.getByText("**** **** 0011", { exact: true }).first().waitFor();
  await page.getByLabel("Số dư đang được che", { exact: true }).first().waitFor();
  await page.getByRole("status").filter({ hasText: "Đang tải dữ liệu" }).waitFor({ state: "hidden" });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    assert(dimensions.content <= dimensions.viewport + 1);
    await page.screenshot({ path: join(output, "loaded-" + width + ".png"), fullPage: true });
    report.checks.push({ width, ...dimensions, dashboardLoaded: true });
  }
  await page.evaluate(() => { document.documentElement.style.zoom = "2"; });
  assert(await page.getByRole("button", { name: "Đăng xuất", exact: true }).isVisible());
  await page.screenshot({ path: join(output, "loaded-css-zoom200.png"), fullPage: true });
  report.checks.push({ cssZoom: 200, nativeBrowserZoomTested: false });
  assert.deepEqual(report.pageErrors, []);
  assert(!report.network.some(row => row.fromServiceWorker));
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

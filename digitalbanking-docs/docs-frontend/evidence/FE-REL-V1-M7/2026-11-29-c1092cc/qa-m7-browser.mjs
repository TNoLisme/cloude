import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const { chromium } = await import(
  pathToFileURL(process.env.QA_PLAYWRIGHT_MODULE).href
);
const base = "http://127.0.0.1:5178";
const mailbox = "http://127.0.0.1:18091";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
page.setDefaultTimeout(18000);
const faults = [];
const layoutDefects = [];
page.on("pageerror", (error) => faults.push(error.name));

const goto = (path) =>
  page.goto(base + path, { waitUntil: "domcontentloaded" });
const label = (name) => page.getByLabel(name, { exact: true });
const button = (name) => page.getByRole("button", { name, exact: true });
const heading = (name) => page.getByRole("heading", { name, exact: true });

async function inbox(phone) {
  const response = await fetch(`${mailbox}/messages?destination=${phone}`, {
    headers: { "X-QA-SMS-Token": process.env.QA_SMS_TOKEN },
  });
  assert.equal(response.status, 200, "QA mailbox");
  return (await response.json()).find((message) => message.type === "OTP")?.otp;
}

async function login(user, phone, landing) {
  await label("Tên đăng nhập").fill(user);
  await label("Mật khẩu").fill(process.env.APP_QA_PASSWORD);
  await button("Đăng nhập").click();
  await label("Mã OTP").waitFor();
  const otp = await inbox(phone);
  assert.ok(otp, "OTP was delivered to the disposable mailbox");
  await label("Mã OTP").fill(otp);
  await button("Xác minh OTP").click();
  await page.waitForURL(base + landing);
  const session = await context.request.get(base + "/api/v1/auth/session");
  assert.equal(session.status(), 200, "session through the FE proxy");
  const cookie = (await context.cookies()).find(
    ({ name }) => name === "DB_SESSION",
  );
  assert.ok(cookie?.httpOnly, "HttpOnly session cookie");
  assert.equal(cookie.path, "/");
  assert.equal(cookie.sameSite, "Strict");
}

async function logout() {
  await button("Đăng xuất").click();
  await label("Tên đăng nhập").waitFor();
  assert.equal(
    (await context.request.get(base + "/api/v1/auth/session")).status(),
    401,
  );
}

async function layout(name) {
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(async () => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      return document.documentElement.scrollWidth - innerWidth;
    });
    console.log(`LAYOUT ${name} ${width}px horizontal-overflow=${overflow}px`);
    if (overflow > 1) layoutDefects.push(`${name}@${width}:${overflow}px`);
  }
}

try {
  console.log(`BROWSER Chrome ${browser.version()}`);
  assert.equal(
    (await goto("/staff/risk")).status(),
    200,
    "built SPA serves deep link",
  );
  await label("Tên đăng nhập").waitFor();
  if (!process.argv.includes("--staff-review-only")) {
    assert.equal(
      await page.evaluate(() => navigator.serviceWorker?.controller ?? null),
      null,
    );
    await layout("login");
    await label("Tên đăng nhập").focus();
    await page.keyboard.press("Tab");
    assert.equal(
      await label("Mật khẩu").evaluate(
        (input) => input === document.activeElement,
      ),
      true,
    );
    console.log(
      "PASS FET-14 login keyboard order; FET-15 built SPA deep link and no mock worker",
    );

    await login("qa-sender", "0900000011", "/customer");
    await heading("Tổng quan").waitFor();
    await layout("customer");
    const history = await context.request.get(
      base + "/api/v1/transactions?page=0&size=20",
    );
    assert.equal(history.status(), 200);
    const { items } = await history.json();
    assert.ok(items.length, "seed HTTP smoke created transfer history");
    await goto(`/customer/history/${items[0].reference}`);
    await page.getByText("Thông tin giao dịch", { exact: true }).waitFor();
    await button("Hạn mức").click();
    await page.getByText("Hạn mức hiệu lực", { exact: true }).waitFor();
    await page.reload();
    await page.getByText("Hạn mức hiệu lực", { exact: true }).waitFor();
    await logout();
    console.log(
      "PASS FET-01/08/09 subset customer OTP, history deep link, limits, reload and logout",
    );

    await login("qa-auditor", "0900000024", "/staff/audit");
    await goto("/staff/approvals");
    await page.getByText("Bạn không có quyền mở khu vực này.").waitFor();
    await goto("/staff/audit");
    await heading("Nhật ký kiểm toán").waitFor();
    await page
      .getByRole("link", { name: /^#[0-9]+$/ })
      .first()
      .waitFor();
    await layout("staff-audit");
    await button("Xuất nhật ký").click();
    const exportDialog = page.getByRole("dialog");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      exportDialog
        .getByRole("button", { name: "Tải tệp", exact: true })
        .click(),
    ]);
    assert.match(download.suggestedFilename(), /\.csv$/);
    const contents = await readFile(await download.path(), "utf8");
    assert.match(contents, /TRANSFER_COMPLETED/);
    await goto("/staff/risk");
    await page
      .getByRole("button", { name: /^#[0-9]+$/ })
      .first()
      .click();
    await heading("Cờ rủi ro").waitFor();
    assert.equal(await button("Thẩm định cờ rủi ro").count(), 0);
    await logout();
    console.log(
      "PASS FET-10/11/13 subset Auditor forbidden approvals URL, read-only fraud and real CSV download",
    );
  }

  await login("qa-maker", "0900000021", "/staff/approvals");
  await goto("/staff/risk");
  await heading("Cờ rủi ro").waitFor();
  const flag = page
    .locator("li")
    .filter({ hasText: / · OPEN$/ })
    .first();
  await flag.getByRole("button", { name: /^#[0-9]+$/ }).click();
  await layout("staff-fraud-detail");
  await button("Thẩm định cờ rủi ro").click();
  await page.getByRole("combobox", { name: "Quyết định thẩm định" }).click();
  await page.getByTitle("BLOCK", { exact: true }).click();
  await page
    .getByText("Đánh dấu cờ là BLOCKED. Giao dịch và số dư không thay đổi.")
    .waitFor();
  await button("Xác nhận quyết định").click();
  await page.getByText("Đã ghi nhận quyết định BLOCK.").waitFor();
  await logout();
  console.log(
    "PASS FET-10 subset Operations confirms BLOCK on disposable QA flag",
  );

  await login("qa-admin", "0900000022", "/staff/approvals");
  await goto("/staff/audit");
  await page
    .getByRole("link", { name: /^#[0-9]+$/ })
    .first()
    .waitFor();
  assert.equal(await button("Xuất nhật ký").count(), 0);
  await logout();
  console.log(
    "PASS FET-11 subset Admin can read audit without the export action",
  );

  assert.deepEqual(faults, [], "browser page errors");
  assert.deepEqual(layoutDefects, [], "horizontal document overflow");
} finally {
  await browser.close();
}

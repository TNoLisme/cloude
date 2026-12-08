import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const { chromium } = await import(
  pathToFileURL(process.env.QA_PLAYWRIGHT_MODULE).href
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const base = "http://127.0.0.1:5178";
const folder = new URL("./", import.meta.url);
const errors = [];
page.on("pageerror", (error) => errors.push(error.name));
const button = (name) => page.getByRole("button", { name, exact: true });
try {
  await page.goto(base + "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("qa-sender");
  await page
    .getByLabel("Mật khẩu", { exact: true })
    .fill(process.env.APP_QA_PASSWORD);
  await button("Đăng nhập").click();
  await page.getByLabel("Mã OTP", { exact: true }).waitFor();
  const inbox = await fetch(
    "http://127.0.0.1:18091/messages?destination=0900000011",
    { headers: { "X-QA-SMS-Token": process.env.QA_SMS_TOKEN } },
  );
  assert.equal(inbox.status, 200);
  const otp = (await inbox.json()).find(
    (message) => message.type === "OTP",
  )?.otp;
  assert.ok(otp);
  await page.getByLabel("Mã OTP", { exact: true }).fill(otp);
  const [response] = await Promise.all([
    page.waitForResponse(
      (item) =>
        item.url().includes("/transactions?") &&
        new URL(item.url()).searchParams.get("direction") === "DEBIT",
    ),
    button("Xác minh OTP").click(),
  ]);
  assert.equal(response.status(), 200);
  const query = new URL(response.url()).searchParams;
  assert.equal(query.get("size"), "5");
  assert.equal(query.get("status"), "COMPLETED");
  assert.ok(query.get("accountId"));
  assert.equal((await response.json()).items.length, 5);
  const recent = page.getByRole("region", { name: "Giao dịch gần đây" });
  await recent.getByRole("listitem").first().waitFor();
  assert.equal(await recent.getByRole("listitem").count(), 5);
  await page.getByLabel("Số dư đang được che").waitFor();
  await button("Hiện số dư").click();
  await page.getByLabel("Số dư đang được che").waitFor({ state: "hidden" });
  await button("Ẩn số dư").click();
  await page.getByLabel("Số dư đang được che").waitFor();
  await page.screenshot({
    path: new URL("home-outgoing-desktop.jpg", folder).pathname.replace(
      /^\/(\w:)/,
      "$1",
    ),
    type: "jpeg",
    quality: 90,
    fullPage: true,
  });
  const [credit] = await Promise.all([
    page.waitForResponse(
      (item) =>
        item.url().includes("/transactions?") &&
        new URL(item.url()).searchParams.get("direction") === "CREDIT",
    ),
    button("Xem 5 giao dịch nhận tiền gần nhất").click(),
  ]);
  assert.equal(credit.status(), 200);
  assert.equal((await credit.json()).items.length, 0);
  await page.getByText("Chưa có giao dịch nhận tiền hoàn tất.").waitFor();
  await page.screenshot({
    path: new URL("home-incoming-desktop.jpg", folder).pathname.replace(
      /^\/(\w:)/,
      "$1",
    ),
    type: "jpeg",
    quality: 90,
    fullPage: true,
  });
  await button("Xem 5 giao dịch chuyển đi gần nhất").click();
  await recent.getByRole("listitem").first().waitFor();
  for (const width of [1440, 768, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    console.log(`Viewport ${width}px overflow=${overflow}px`);
    assert.ok(overflow <= 1);
    if (width === 360)
      await page.screenshot({
        path: new URL("home-mobile.jpg", folder).pathname.replace(
          /^\/(\w:)/,
          "$1",
        ),
        type: "jpeg",
        quality: 90,
        fullPage: true,
      });
  }
  await recent
    .getByRole("button")
    .filter({ hasText: "Tài khoản" })
    .first()
    .click();
  await page.getByText("Thông tin giao dịch", { exact: true }).waitFor();
  await button("Trang chủ").click();
  await page.getByLabel("Số dư đang được che").waitFor();
  await button("Đăng xuất").click();
  await page.getByLabel("Tên đăng nhập", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS Chrome " +
      browser.version() +
      ": balance visibility, DEBIT/CREDIT, recent detail and default reset",
  );
} finally {
  await browser.close();
}

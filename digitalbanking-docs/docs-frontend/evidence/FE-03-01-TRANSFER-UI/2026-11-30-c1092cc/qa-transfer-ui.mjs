import assert from "node:assert/strict";
import { pathToFileURL, fileURLToPath } from "node:url";
const { chromium } = await import(pathToFileURL(process.env.QA_PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
const resolves = [];
let transfers = 0;
page.on("pageerror", error => errors.push(error.name));
page.on("request", request => {
  if (request.url().endsWith("/transfer-recipients/resolve")) resolves.push(request.postDataJSON());
  if (request.method() === "POST" && request.url().endsWith("/transfers")) transfers++;
});
const button = name => page.getByRole("button", { name, exact: true });
const screenshot = name => page.screenshot({ path: fileURLToPath(new URL(name, import.meta.url)), type: "jpeg", quality: 90, fullPage: true, animations: "disabled" });
try {
  await page.goto("http://127.0.0.1:5178/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("qa-sender");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(process.env.APP_QA_PASSWORD);
  await button("Đăng nhập").click();
  await page.getByLabel("Mã OTP", { exact: true }).waitFor();
  const inbox = await fetch("http://127.0.0.1:18091/messages?destination=0900000011", { headers: { "X-QA-SMS-Token": process.env.QA_SMS_TOKEN } });
  assert.equal(inbox.status, 200);
  const otp = (await inbox.json()).find(item => item.type === "OTP")?.otp;
  assert.ok(otp);
  await page.getByLabel("Mã OTP", { exact: true }).fill(otp);
  await button("Xác minh OTP").click();
  await page.waitForURL("**/customer");
  await button("Chuyển tiền").click();
  await page.getByRole("combobox", { name: "Tài khoản nguồn" }).click();
  await page.getByRole("option").first().waitFor({ state: "attached" });
  await page.getByRole("combobox", { name: "Tài khoản nguồn" }).press("Enter");
  const number = page.getByLabel("Số tài khoản người nhận", { exact: true });
  const name = page.getByLabel("Tên người nhận", { exact: true });
  const amount = page.getByLabel("Số tiền (VND)", { exact: true });
  await number.fill("000000000012");
  assert.equal(resolves.length, 0);
  const [resolved] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith("/transfer-recipients/resolve")),
    amount.focus(),
  ]);
  assert.equal(resolved.status(), 200);
  await page.waitForFunction(() => document.getElementById("recipient-name")?.value === "qa-receiver");
  assert.equal(await name.getAttribute("readonly"), "");
  await number.focus();
  await amount.focus();
  assert.equal(resolves.length, 1);
  await amount.fill("2000.00");
  await page.getByLabel("Nội dung", { exact: true }).fill("Kiem tra giao dien noi bo");
  await button("Tiếp tục").waitFor();
  await page.waitForFunction(() => ![...document.querySelectorAll("button")].find(item => item.textContent === "Tiếp tục")?.disabled);
  const body = await page.getByRole("main").innerText();
  assert.doesNotMatch(body, /Hạn mức mỗi giao dịch|còn lại trong ngày|BE kiểm tra|chờ.*contract/i);
  assert.equal(await button("Xác minh người nhận").count(), 0);
  await screenshot("transfer-desktop.jpg");
  await button("Tiếp tục").click();
  await button("Xác nhận chuyển tiền").waitFor();
  assert.equal(await page.getByText("qa-receiver", { exact: true }).count(), 1);
  await screenshot("transfer-review.jpg");
  await button("Sửa thông tin").click();
  await number.fill("123");
  assert.equal(await name.inputValue(), "");
  assert.equal(await button("Tiếp tục").isDisabled(), true);
  await amount.focus();
  await page.getByText("Số tài khoản gồm 6–20 chữ số.", { exact: true }).waitFor();
  assert.equal(resolves.length, 1);
  await number.fill("000000000012");
  const [again] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith("/transfer-recipients/resolve")),
    amount.focus(),
  ]);
  assert.equal(again.status(), 200);
  await page.waitForFunction(() => document.getElementById("recipient-name")?.value === "qa-receiver");
  for (const width of [768, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await screenshot(`transfer-${width}.jpg`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  }
  assert.equal(transfers, 0);
  assert.deepEqual(errors, []);
  console.log(`PASS Chrome ${browser.version()}: real login/OTP, blur resolve200 x2, unchanged no relookup, edit clears name/locks review, invalid input no network, review, 1440/768/360 no overflow, 0 transfer POST, 0 page errors.`);
} finally {
  await browser.close();
}

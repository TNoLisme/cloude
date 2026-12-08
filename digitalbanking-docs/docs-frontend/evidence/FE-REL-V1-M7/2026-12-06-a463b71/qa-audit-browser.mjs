import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const base = "http://localhost:5186";
const mailbox = "http://127.0.0.1:18127";
const { chromium } = await import(
  pathToFileURL(process.env.QA_PLAYWRIGHT_MODULE)
);
const env = Object.fromEntries(
  (await readFile(process.env.QA_ENV_FILE, "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => [
      line.slice(0, line.indexOf("=")),
      line.slice(line.indexOf("=") + 1),
    ]),
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
page.setDefaultTimeout(30000);
page.setDefaultNavigationTimeout(30000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.name));
page.on("response", (response) => {
  const path = new URL(response.url()).pathname;
  if (
    [
      "/api/v1/auth/login",
      "/api/v1/auth/otp/verify",
      "/api/v1/auth/fido/verify",
      "/api/v1/transfers",
    ].includes(path)
  ) {
    console.log(`HTTP ${path} ${response.status()}`);
  }
});
const button = (name) => page.getByRole("button", { name, exact: true });
const label = (name) => page.getByLabel(name, { exact: true });
const heading = (name) => page.getByRole("heading", { name, exact: true });
const customerHeading = () => page.getByRole("heading", { name: /^Xin chào,/ });
const go = (path) => page.goto(base + path);

async function mailboxMessages(destination) {
  const result = await fetch(`${mailbox}/messages?destination=${destination}`, {
    headers: { "X-QA-SMS-Token": env.QA_SMS_TOKEN },
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(result.status, 200, "local SMS mailbox");
  return (await result.json()).filter((message) => message.type === "OTP");
}
async function nextOtp(destination, before) {
  for (let i = 0; i < 20; i++) {
    const items = await mailboxMessages(destination);
    if (items.length > before) return items[0].otp;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.fail("No new OTP delivered");
}
async function login(user, destination, path) {
  const before = (await mailboxMessages(destination)).length;
  await label("Tên đăng nhập").fill(user);
  await label("Mật khẩu").fill(env.APP_QA_PASSWORD);
  const challenge = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/auth/login") &&
      response.request().method() === "POST",
  );
  await button("Đăng nhập").click();
  assert.equal((await challenge).status(), 202);
  await label("Mã OTP").waitFor();
  console.log("STEP login challenge visible");
  await label("Mã OTP").fill(await nextOtp(destination, before));
  await button("Xác minh OTP").click();
  await page.waitForURL(base + path);
}
async function logout() {
  const revoked = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/auth/logout") &&
      response.request().method() === "POST",
  );
  await button("Đăng xuất").click();
  assert.equal((await revoked).status(), 204);
  await label("Tên đăng nhập").waitFor();
  assert.equal(
    (await context.request.get(base + "/api/v1/auth/session")).status(),
    401,
  );
}

try {
  console.log(`Chrome ${browser.version()}`);
  await go("/login");
  assert.equal(
    await page.evaluate(() => !!navigator.serviceWorker?.controller),
    false,
  );
  await login("qa-sender", "0900000011", "/customer");
  const session = (await context.cookies()).find(
    (cookie) => cookie.name === "DB_SESSION",
  );
  assert.equal(session?.httpOnly, true);
  assert.equal(session?.sameSite, "Strict");
  assert.equal(session?.path, "/");
  await customerHeading().waitFor();
  await go("/customer/limits");
  await heading("Hạn mức hiệu lực").waitFor();
  await page.reload();
  await heading("Hạn mức hiệu lực").waitFor();
  console.log("PASS customer OTP, cookie, limits and reload");

  await go("/customer/transfers/new");
  const source = label("Tài khoản nguồn");
  await source.click();
  await source.press("ArrowDown");
  await source.press("Enter");
  await label("Số tài khoản người nhận").fill("000000000012");
  await label("Số tiền (VND)").fill("10000000.00");
  await page.getByText("qa-receiver", { exact: true }).waitFor();
  await button("Tiếp tục").click();
  const previousOtp = (await mailboxMessages("0900000011")).length;
  const transferPost = (response) =>
    response.url().endsWith("/api/v1/transfers") &&
    response.request().method() === "POST";
  const challenged = page.waitForResponse(transferPost);
  await button("Xác nhận chuyển tiền").click();
  const pendingTransfer = await challenged;
  assert.equal(pendingTransfer.status(), 428);
  await label("Mã OTP").fill(await nextOtp("0900000011", previousOtp));
  const transferFinished = page.waitForResponse(transferPost);
  await button("Xác minh OTP").click();
  const done = await transferFinished;
  assert.equal(done.status(), 201);
  assert.ok(
    pendingTransfer.request().postData() === done.request().postData(),
    "same transfer payload",
  );
  const key = await pendingTransfer.request().headerValue("Idempotency-Key");
  assert.ok(
    key && key === (await done.request().headerValue("Idempotency-Key")),
    "same request key",
  );
  console.log("PASS transfer step-up and same-intent completion");

  const profileResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/customers/me"),
  );
  await go("/customer/profile");
  const { customerId } = await (await profileResponse).json();
  assert.match(customerId, /^[0-9]+$/);
  await button("CCCD của tôi").click();
  await page.getByText(/CCCD đã lưu:/).waitFor();
  await label("CCCD mới (12 chữ số)").fill("000000000001");
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/customers/me/national-id") &&
      response.request().method() === "POST",
  );
  await button("Lưu CCCD").click();
  const nationalId = await saved;
  assert.equal(nationalId.status(), 200);
  assert.deepEqual(await nationalId.json(), {
    nationalIdMasked: "********0001",
  });
  await page.getByText("CCCD đã lưu: ********0001").waitFor();
  console.log("PASS masked CCCD read and authenticated update");

  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await go("/security/passcode");
  await page.waitForURL(base + "/security/devices");
  await button("Thiết bị tin cậy").click();
  const deviceName = `QA WebAuthn ${Date.now()}`;
  await label("Tên thiết bị").fill(deviceName);
  const registered = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/auth/devices/registration/verify"),
  );
  await button("Đăng ký thiết bị").click();
  assert.equal((await registered).status(), 200);
  await page.getByText("Đang tin cậy", { exact: true }).first().waitFor();
  await go("/customer");
  await logout();
  await label("Tên đăng nhập").fill("qa-sender");
  await button("Đăng nhập bằng PIN / sinh trắc / FIDO").click();
  await page.waitForURL(base + "/customer");
  await customerHeading().waitFor();
  await logout();
  await login("qa-sender", "0900000011", "/customer");
  await go("/security/devices");
  await button("Thiết bị tin cậy").click();
  const deviceRow = page
    .locator(".ant-list-item")
    .filter({ hasText: deviceName });
  const revokedDevice = page.waitForResponse((response) =>
    /\/api\/v1\/auth\/devices\/[^/]+\/revoke$/.test(response.url()),
  );
  await deviceRow.getByRole("button", { name: "Thu hồi" }).click();
  assert.equal((await revokedDevice).status(), 204);
  await deviceRow.getByText("Đã thu hồi", { exact: true }).waitFor();
  await go("/customer");
  await logout();
  assert.equal(
    await button("Đăng nhập bằng PIN / sinh trắc / FIDO").count(),
    0,
  );
  console.log(
    "PASS virtual WebAuthn registration, signed login and revocation",
  );

  await login("qa-admin", "0900000022", "/staff/approvals");
  await go("/staff/maker-checker");
  const requestType = page.getByRole("combobox", { name: "Loại thay đổi" });
  await requestType.focus();
  await requestType.press("ArrowDown");
  await page.getByText("Role / privilege", { exact: true }).click();
  const target = page.getByRole("combobox", { name: "Nhân viên đích" });
  await target.waitFor();
  await target.focus();
  await target.press("ArrowDown");
  const option = page.getByRole("option", { name: /#9000000000000021/ });
  await option.waitFor();
  assert.equal(
    await page.getByRole("option", { name: /#9000000000000022/ }).count(),
    0,
  );
  await option.click();
  await button("Kiểm tra yêu cầu").click();
  await page.getByText("Kiểm tra trước khi gửi", { exact: true }).waitFor();
  await logout();
  console.log("PASS staff directory selection and role proposal review");

  await login("qa-auditor", "0900000024", "/staff/audit");
  const maskedProfile = page.waitForResponse((response) =>
    response.url().endsWith(`/api/v1/admin/customers/${customerId}`),
  );
  await go(`/staff/customers/${customerId}`);
  assert.equal((await maskedProfile).status(), 200);
  await heading("Hồ sơ").waitFor();
  await go("/staff/audit");
  await button("Xuất nhật ký").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Tải tệp", exact: true })
      .click(),
  ]);
  assert.match(download.suggestedFilename(), /\.csv$/);
  await logout();
  console.log("PASS auditor exact-ID route, audit CSV and logout");
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(error.message);
  console.error(
    `Browser path: ${new URL(page.url()).pathname}; page-error types: ${errors.join(", ")}`,
  );
  process.exitCode = 1;
} finally {
  await Promise.race([
    browser.close(),
    new Promise((resolve) => {
      const timer = setTimeout(resolve, 5000);
      timer.unref();
    }),
  ]);
}

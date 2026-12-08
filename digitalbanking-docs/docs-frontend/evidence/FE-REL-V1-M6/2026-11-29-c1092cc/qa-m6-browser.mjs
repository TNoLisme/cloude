import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const { chromium } = await import(
  pathToFileURL(process.env.QA_PLAYWRIGHT_MODULE).href
);
const base = "http://127.0.0.1:5179";
const api = `${base}/api/v1`;
const { password, smsToken } = JSON.parse(
  await readFile(process.env.M6_QA_SECRETS, "utf8"),
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const pageErrors = [];
const page = await newPage();

async function newPage() {
  const tab = await context.newPage();
  tab.setDefaultTimeout(18000);
  tab.on("pageerror", (error) => pageErrors.push(error.name));
  return tab;
}

const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const goto = (tab, path) =>
  tab.goto(base + path, { waitUntil: "domcontentloaded" });
const urlMatches = (response, path, method) =>
  new URL(response.url()).pathname === path &&
  response.request().method() === method;

async function login(username, destination, landing) {
  await goto(page, "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await button(page, "Đăng nhập").click();
  const otpInput = page.getByLabel("Mã OTP", { exact: true });
  await otpInput.waitFor();
  const response = await fetch(
    `http://127.0.0.1:18095/messages?destination=${destination}`,
    {
      headers: { "X-QA-SMS-Token": smsToken },
    },
  );
  assert.equal(response.status, 200, "QA mailbox");
  const otp = (await response.json()).find(
    (message) => message.type === "OTP",
  )?.otp;
  assert.ok(otp, "QA OTP delivered");
  await otpInput.fill(otp);
  const [verified] = await Promise.all([
    page.waitForResponse((receipt) =>
      urlMatches(receipt, "/api/v1/auth/otp/verify", "POST"),
    ),
    button(page, "Xác minh OTP").click(),
  ]);
  assert.equal(verified.status(), 200);
  await page.waitForURL(base + landing);
  return (await verified.json()).session.csrfToken;
}

async function logout() {
  const [loggedOut] = await Promise.all([
    page.waitForResponse((receipt) =>
      urlMatches(receipt, "/api/v1/auth/logout", "POST"),
    ),
    button(page, "Đăng xuất").click(),
  ]);
  assert.equal(loggedOut.status(), 204);
  await page.getByLabel("Tên đăng nhập", { exact: true }).waitFor();
  assert.equal(
    (await context.request.get(`${api}/auth/session`)).status(),
    401,
  );
}

async function seed() {
  const csrfToken = await login("qa-sender", "0900000011", "/customer");
  const accounts = await context.request.get(`${api}/accounts`);
  assert.equal(accounts.status(), 200);
  const { items } = await accounts.json();
  const data = {
    sourceAccountId: items[0].accountId,
    destination: { accountNumber: "000000000012" },
    amount: "2000.00",
    currency: "VND",
    description: "M6 disposable browser fixture",
  };
  let reference;
  for (let index = 0; index < 12; index++) {
    const response = await context.request.post(`${api}/transfers`, {
      headers: { "Idempotency-Key": randomUUID(), "X-CSRF-Token": csrfToken },
      data,
    });
    assert.equal(response.status(), 201, "seed transfer");
    const receipt = await response.json();
    assert.equal(receipt.status, "COMPLETED");
    reference = receipt.reference;
  }
  await logout();
  console.log("PASS fixture: 12 disposable QA transfers completed");
  return reference;
}

async function audit(reference) {
  await login("qa-auditor", "0900000024", "/staff/audit");
  const filteredAudit = await context.request.get(
    `${api}/audit?${new URLSearchParams({ reference })}`,
  );
  assert.equal(filteredAudit.status(), 200);
  assert.ok(
    (await filteredAudit.json()).items.length > 1,
    "reference has multiple audit rows",
  );
  await page
    .getByRole("textbox", { name: "Reference", exact: true })
    .fill(reference);
  await button(page, "Tra cứu").click();

  const dialog = page.getByRole("dialog");
  const applied = dialog.getByText(`Reference đang áp dụng: ${reference}`, {
    exact: true,
  });
  const exportPath = "/api/v1/audit/export";
  await button(page, "Xuất nhật ký").click();
  await applied.waitFor();
  await dialog.getByRole("radio", { name: "JSONL", exact: true }).check();
  const [download, response] = await Promise.all([
    page.waitForEvent("download"),
    page.waitForResponse((receipt) => urlMatches(receipt, exportPath, "GET")),
    button(dialog, "Tải tệp").click(),
  ]);
  assert.equal(response.status(), 200);
  assert.match(response.headers()["content-type"], /^application\/x-ndjson\b/);
  const query = new URL(response.url()).searchParams;
  assert.equal(query.get("format"), "JSONL");
  assert.equal(query.get("reference"), reference);
  assert.match(download.suggestedFilename(), /\.jsonl$/);
  const contents = await readFile(await download.path(), "utf8");
  const rows = contents
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  assert.ok(
    rows.length > 1 &&
      rows.some(({ action }) => action === "TRANSFER_COMPLETED"),
  );
  assert.ok(contents.includes(reference));
  await page
    .getByRole("status")
    .filter({ hasText: "Đã gửi tệp đến trình duyệt" })
    .waitFor();
  console.log(
    `PASS Audit JSONL: 200, attachment, applied reference, ${rows.length} valid JSON lines`,
  );

  const extraDownloads = [];
  page.on("download", (file) => extraDownloads.push(file.suggestedFilename()));
  await button(page, "Xuất nhật ký").click();
  await applied.waitFor();
  await dialog.getByRole("radio", { name: "JSONL", exact: true }).check();
  await dialog.getByRole("spinbutton", { name: "Số dòng tối đa" }).fill("1");
  const [rejected] = await Promise.all([
    page.waitForResponse((receipt) => urlMatches(receipt, exportPath, "GET")),
    button(dialog, "Tải tệp").click(),
  ]);
  assert.equal(rejected.status(), 413);
  assert.equal((await rejected.json()).code, "EXPORT_TOO_LARGE");
  assert.equal(new URL(rejected.url()).searchParams.get("maxRows"), "1");
  await dialog
    .getByText("Kết quả vượt giới hạn dòng. Hãy thu hẹp bộ lọc rồi xuất lại.", {
      exact: true,
    })
    .waitFor();
  assert.deepEqual(extraDownloads, []);
  await button(dialog, "Đóng").click();
  await logout();
  console.log(
    "PASS Audit 413: server EXPORT_TOO_LARGE, guidance in dialog, no extra download",
  );
}

async function selectOpenFlag(tab) {
  await goto(tab, "/staff/risk");
  const flag = tab
    .locator("li")
    .filter({ hasText: / · OPEN$/ })
    .first()
    .getByRole("button", { name: /^#[0-9]+$/ });
  const flagId = (await flag.innerText()).slice(1);
  await flag.click();
  return flagId;
}

async function review(tab, flagId, decision) {
  await button(tab, "Thẩm định cờ rủi ro").click();
  await tab.getByRole("combobox", { name: "Quyết định thẩm định" }).click();
  await tab.getByTitle(decision, { exact: true }).click();
  const [response] = await Promise.all([
    tab.waitForResponse((receipt) =>
      urlMatches(receipt, `/api/v1/fraud-flags/${flagId}/review`, "POST"),
    ),
    button(tab, "Xác nhận quyết định").click(),
  ]);
  return response;
}

async function assertReviewed(tab, response, decision, status) {
  assert.equal(response.status(), 200);
  const flag = await response.json();
  assert.equal(flag.decision, decision);
  assert.equal(flag.status, status);
  assert.ok(flag.reviewedBy?.userId && flag.reviewedAt);
  await tab
    .getByText(`Đã ghi nhận quyết định ${decision}.`, { exact: true })
    .waitFor();
  assert.equal(
    await button(tab, "Thẩm định cờ rủi ro").isVisible(),
    status === "UNDER_REVIEW",
  );
  console.log(`PASS Fraud ${decision}: 200, ${status}, reviewer metadata`);
  return flag;
}

async function fraud() {
  await login("qa-maker", "0900000021", "/staff/approvals");
  for (const [decision, status] of [
    ["ALLOW", "ALLOWED"],
    ["ESCALATE", "UNDER_REVIEW"],
    ["CLOSE", "CLOSED"],
  ]) {
    const flagId = await selectOpenFlag(page);
    await assertReviewed(
      page,
      await review(page, flagId, decision),
      decision,
      status,
    );
  }

  const [sessionResponse, flagId] = await Promise.all([
    page.waitForResponse((receipt) =>
      urlMatches(receipt, "/api/v1/auth/session", "GET"),
    ),
    selectOpenFlag(page),
  ]);
  assert.equal(sessionResponse.status(), 200);
  const {
    session: { csrfToken },
  } = await sessionResponse.json();
  // A real competing write while this tab still shows OPEN. Loading the SPA in
  // another tab of the same staff session would rotate CSRF before the test.
  const winnerResponse = await context.request.post(
    `${api}/fraud-flags/${flagId}/review`,
    {
      headers: { "X-CSRF-Token": csrfToken },
      data: { decision: "CLOSE" },
    },
  );
  assert.equal(winnerResponse.status(), 200);
  const winner = await winnerResponse.json();
  assert.equal(winner.status, "CLOSED");
  const writes = [];
  page.on("request", (request) => {
    if (
      new URL(request.url()).pathname ===
        `/api/v1/fraud-flags/${flagId}/review` &&
      request.method() === "POST"
    ) {
      writes.push(request.method());
    }
  });
  const [readBack, conflict] = await Promise.all([
    page.waitForResponse(
      (receipt) =>
        urlMatches(receipt, "/api/v1/fraud-flags", "GET") &&
        new URL(receipt.url()).searchParams.get("reference") ===
          winner.transferReference,
    ),
    review(page, flagId, "ALLOW"),
  ]);
  assert.equal(conflict.status(), 409);
  assert.equal((await conflict.json()).code, "FRAUD_FLAG_ALREADY_CLOSED");
  assert.equal(readBack.status(), 200);
  const observed = (await readBack.json()).items.find(
    (item) => item.flagId === flagId,
  );
  assert.equal(observed?.status, "CLOSED");
  await page
    .getByText("Trạng thái đọc từ hệ thống: CLOSED.", { exact: true })
    .waitFor();
  assert.equal(await button(page, "Thẩm định cờ rủi ro").count(), 0);
  assert.deepEqual(writes, ["POST"]);
  await logout();
  console.log(
    "PASS Fraud 409: competing QA API close, exact GET readback, terminal UI, one browser POST",
  );
}

try {
  console.log(`BROWSER Chrome ${browser.version()}`);
  if (!process.argv.includes("--fraud-only")) await audit(await seed());
  if (!process.argv.includes("--audit-only")) await fraud();
  assert.deepEqual(pageErrors, [], "browser page errors");
} finally {
  await browser.close();
}

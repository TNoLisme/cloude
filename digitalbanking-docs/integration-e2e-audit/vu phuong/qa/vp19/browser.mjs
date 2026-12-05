import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const [state, output] = process.argv.slice(2);
assert(state && output && process.env.VP03_PLAYWRIGHT_MODULE);
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
const origin = "http://127.0.0.1:5189";
const prefix = "/api/v1";
const viewport = { width: 1440, height: 900 };
const timezoneId = "Asia/Ho_Chi_Minh";
mkdirSync(output);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { runtime, viewport, timezoneId, browser: browser.version(), status: "FAIL", phase: "login", actions: [] };

async function mailboxOtp(phone, correlationId) {
  const url = "http://127.0.0.1:18191/messages?destination=" + phone;
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(url, { headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN },
      signal: AbortSignal.timeout(2500) });
    assert.equal(response.status, 200);
    const message = (await response.json()).find(x => x.type === "OTP" && x.correlationId === correlationId);
    if (message) return message.otp;
    await delay(200);
  }
  throw new Error("No synthetic OTP for the request");
}

async function session(username, phone) {
  const context = await browser.newContext({ locale: "vi-VN", timezoneId, viewport });
  let csrf;
  async function call(path, status, payload, extra = {}) {
    const correlationId = randomUUID();
    const response = await context.request.fetch(origin + prefix + path, {
      method: payload === undefined ? "GET" : "POST",
      headers: { Origin: origin, "X-Correlation-ID": correlationId,
        ...(csrf ? { "X-CSRF-Token": csrf } : {}), ...extra },
      data: payload,
    });
    assert.equal(response.status(), status, username + " " + path);
    const correlations = response.headers()["x-correlation-id"]?.split(",").map(value => value.trim());
    assert(correlations?.length && correlations.every(value => value === correlationId));
    return { body: await response.json(), correlationId };
  }
  const login = await call("/auth/login", 202, { username, password: secrets.APP_QA_PASSWORD });
  await call("/auth/otp/verify", 200, { challengeId: login.body.challenge.challengeId,
    otp: await mailboxOtp(phone, login.correlationId) });
  const auth = (await call("/auth/session", 200)).body;
  csrf = auth.session.csrfToken;
  return {
    context,
    call,
    user: auth.user,
    async mutate(path, status, payload) {
      // The workspace also bootstraps the session and rotates its CSRF token.
      csrf = (await call("/auth/session", 200)).body.session.csrfToken;
      const key = { "Idempotency-Key": randomUUID() };
      const pending = await call(path, 428, payload, key);
      assert.equal(pending.body.code, "STEP_UP_REQUIRED");
      assert.equal(pending.body.challenge.purpose, "SENSITIVE_ACTION");
      const challengeId = pending.body.challenge.challengeId;
      await call("/auth/step-up/verify", 200,
        { challengeId, method: "OTP", otp: await mailboxOtp(phone, pending.correlationId) });
      const result = await call(path, status, payload, { ...key, "X-Step-Up-Challenge": challengeId });
      report.actions.push({ actor: username, path, status, correlationId: result.correlationId });
      return result.body;
    },
  };
}

assert.match(runtime.project, /^banking-qa-vp03-[a-f0-9]{8}$/);
function sql(statement) {
  return execFileSync("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql", "-qAtX",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"], { input: statement, encoding: "utf8" }).trim();
}
const wait = (page, target) => page.waitForResponse(r => new URL(r.url()).pathname === prefix + target && r.request().method() === "GET");
const save = (file, value) => writeFileSync(join(output, file), JSON.stringify(value, null, 2) + "\n");
const photo = (page, file) => page.screenshot({ path: join(output, file), fullPage: true, animations: "disabled" });
const modal = page => page.getByRole("dialog", { name: "Xuất nhật ký kiểm toán" });
const finance = "2100.01";

async function exportFile(page, format, applied, expectedReference) {
  await page.getByRole("button", { name: "Xuất nhật ký" }).click();
  await modal(page).getByRole("radio", { name: format }).check();
  const [response, download] = await Promise.all([
    wait(page, "/audit/export"),
    page.waitForEvent("download"),
    modal(page).getByRole("button", { name: "Tải tệp" }).click(),
  ]);
  assert.equal(response.status(), 200);
  const headers = response.headers();
  const filename = download.suggestedFilename();
  assert.match(filename, format === "CSV" ? /^audit-[a-f0-9-]+\.csv$/ : /^audit-[a-f0-9-]+\.jsonl$/);
  assert(headers["content-disposition"].includes(filename));
  assert(headers["content-type"].startsWith(format === "CSV" ? "text/csv" : "application/x-ndjson"));
  const params = new URL(response.url()).searchParams;
  for (const [key, value] of Object.entries(applied)) assert.equal(params.get(key), value);
  assert.equal(params.get("page"), null);
  assert.equal(params.get("maxRows"), "10000");
  const file = readFileSync(await download.path());
  const sha = createHash("sha256").update(file).digest("hex");
  const correlation = headers["x-correlation-id"].split(",")[0].trim();
  assert.match(correlation, /^[a-f0-9-]{36}$/);
  const audit = JSON.parse(sql(`SELECT after_state FROM banking.audit_log
    WHERE action='AUDIT_EXPORTED' AND correlation_id='${correlation}';`));
  assert.equal(audit.fileHash, sha);
  assert.equal(audit.format, format);
  const text = file.toString("utf8");
  assert(!/DB_SESSION|csrfToken|otpCode|password_hash/i.test(text));
  const rows = format === "JSONL" ? text.trim().split("\n").map(line => JSON.parse(line))
    : text.trim().split(/\r?\n/).slice(1);
  assert.equal(rows.length, 2);
  assert.equal(audit.rowCount, rows.length);
  assert(rows.every(row => format === "JSONL"
    ? row.entity.id === expectedReference && row.correlationId === applied.correlationId
    : row.includes(expectedReference) && row.includes(applied.correlationId)));
  report.actions.push({ format, status: 200, filename, sha, audit, correlation, filter: applied });
  writeFileSync(join(output, format.toLowerCase() + "-synthetic-sample." + format.toLowerCase()), file);
}

try {
  report.phase = "setup";
  assert.equal(sql("SELECT count(*) FROM banking.transfer;"), "0");
  const customer = await session("qa-sender", "0900000011");
  const receiver = await session("qa-receiver", "0900000012");
  const actor = await session("qa-auditor", "0900000024");
  const admin = await session("qa-admin", "0900000022");
  const source = (await customer.call("/accounts", 200)).body.items[0].accountId;
  const destination = (await receiver.call("/accounts", 200)).body.items[0].accountId;
  const sourceEvent = await customer.call("/transfers", 201, {
    sourceAccountId: source, destination: { accountId: destination }, amount: finance, currency: "VND",
  }, { "Idempotency-Key": randomUUID() });
  const reference = sourceEvent.body.reference;
  const correlationId = sourceEvent.body.correlationId;
  const from = new Date(Date.parse(sourceEvent.body.createdAt) + 7*3600000 - 600000).toISOString().slice(0,16);
  const to = new Date(Date.parse(sourceEvent.body.createdAt) + 7*3600000 + 600000).toISOString().slice(0,16);
  report.phase = "list detail and URL filters";
  const page = await actor.context.newPage();
  await page.goto(origin + "/staff/audit");
  for (const [label, value] of [["Reference", reference], ["Correlation ID", correlationId],
    ["Mã người thực hiện", customer.user.userId], ["Hành động", "TRANSFER_COMPLETED"],
    ["Từ thời điểm (giờ Việt Nam)", from], ["Đến thời điểm (giờ Việt Nam, không bao gồm)", to]]) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  const search = async () => {
    const expected = {};
    for (const [key, label] of [["reference", "Reference"], ["correlationId", "Correlation ID"],
      ["actorUserId", "Mã người thực hiện"], ["action", "Hành động"]]) {
      expected[key] = (await page.getByLabel(label, { exact: true }).inputValue()).trim();
    }
    return Promise.all([
      page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === prefix + "/audit" && response.request().method() === "GET"
          && Object.entries(expected).every(([key, value]) => (url.searchParams.get(key) ?? "") === value);
      }),
      page.getByRole("button", { name: "Tra cứu", exact: true }).click()
    ]);
  };
  const [list] = await search();
  assert.equal(list.status(), 200);
  const record = (await list.json()).items[0];
  assert.equal(record.action, "TRANSFER_COMPLETED");
  assert.equal(record.correlationId, correlationId);
  assert.equal(record.amount, finance);
  const searchUrl = new URL(page.url()).search;
  const [detail] = await Promise.all([wait(page, "/audit/" + record.auditId),
    page.getByRole("link", { name: "#" + record.auditId, exact: true }).click()]);
  assert.equal(detail.status(), 200);
  await page.getByText("Hash bản ghi", { exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: reference, exact: true }).getAttribute("href"), "/staff/transactions/" + reference);
  await photo(page, "01-audit-detail.png");
  await page.getByRole("button", { name: "Về danh sách", exact: true }).click();
  assert.equal(new URL(page.url()).search, searchUrl);
  await page.reload();
  assert.equal(await page.getByLabel("Correlation ID", { exact: true }).inputValue(), correlationId);
  await page.getByLabel("Hành động", { exact: true }).fill("");
  const [changed] = await search();
  const applied = Object.fromEntries([...new URL(changed.url()).searchParams].filter(([key]) => !["page","size"].includes(key)));
  assert.equal(applied.from, new Date(from + ":00+07:00").toISOString());
  assert.equal(applied.to, new Date(to + ":00+07:00").toISOString());
  assert.equal((await changed.json()).items.length, 2);

  report.phase = "downloads";
  // A draft change must never silently change the applied export filter.
  await page.getByLabel("Reference", { exact: true }).fill("draft-not-applied");
  await exportFile(page, "CSV", applied, reference);
  await exportFile(page, "JSONL", applied, reference);
  await photo(page, "02-export-complete.png");

  report.phase = "413 review";
  await page.getByRole("button", { name: "Xuất nhật ký" }).click();
  await modal(page).getByRole("spinbutton", { name: "Số dòng tối đa" }).fill("1");
  const [tooLarge] = await Promise.all([wait(page, "/audit/export"), modal(page).getByRole("button", { name: "Tải tệp" }).click()]);
  assert.equal(tooLarge.status(), 413);
  await modal(page).getByText(/thu hẹp bộ lọc/).waitFor();
  assert.equal(new URL(page.url()).searchParams.get("reference"), reference);
  await photo(page, "03-export-413.png");
  await modal(page).getByRole("button", { name: "Đóng", exact: true }).click();

  report.phase = "export audit failure";
  sql("ALTER TABLE banking.audit_log ADD CONSTRAINT vp19_export_fault CHECK (action <> 'AUDIT_EXPORTED') NOT VALID;");
  try {
    await page.getByRole("button", { name: "Xuất nhật ký" }).click();
    const [failed] = await Promise.all([wait(page, "/audit/export"), modal(page).getByRole("button", { name: "Tải tệp" }).click()]);
    assert.equal(failed.status(), 500);
    const problem = await failed.json();
    assert.equal(problem.code, "AUDIT_WRITE_FAILED");
    assert(!failed.headers()["content-disposition"]);
    await modal(page).getByText(/Mã hỗ trợ/).waitFor();
    await modal(page).getByRole("button", { name: "Đóng", exact: true }).click();
  } finally {
    sql("ALTER TABLE banking.audit_log DROP CONSTRAINT vp19_export_fault;");
  }
  // Fifth export consumes the last default quota token; the sixth is blocked.
  await exportFile(page, "CSV", applied, reference);
  report.phase = "quota and roles";
  await page.getByRole("button", { name: "Xuất nhật ký" }).click();
  const [rateLimited] = await Promise.all([wait(page, "/audit/export"), modal(page).getByRole("button", { name: "Tải tệp" }).click()]);
  assert.equal(rateLimited.status(), 429);
  const retryAfter = rateLimited.headers()["retry-after"];
  assert(Number(retryAfter) > 0);
  assert(await modal(page).getByRole("button", { name: "Tải tệp" }).isDisabled());
  report.quota = { status: 429, retryAfter };
  await photo(page, "04-export-429.png");
  const adminPage = await admin.context.newPage();
  await adminPage.goto(origin + "/staff/audit");
  await adminPage.getByText("Nhật ký kiểm toán", { exact: true }).last().waitFor();
  assert.equal(await adminPage.getByRole("button", { name: "Xuất nhật ký" }).count(), 0);
  await admin.call("/audit/export?format=CSV", 403);
  await customer.call("/audit", 403);
  await page.goto(origin + "/staff/audit?correlationId=vp19-no-result");
  await page.getByText("Không có bản ghi phù hợp.").waitFor();
  await page.goto(origin + "/staff/audit/999999999999");
  await page.getByText("Không tìm thấy dữ liệu trong phạm vi được phép.").waitFor();
  report.status = "PASS";
} finally {
  save("result.json", report);
  await browser.close();
}

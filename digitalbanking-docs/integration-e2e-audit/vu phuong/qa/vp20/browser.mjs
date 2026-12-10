import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const [state, output] = process.argv.slice(2);
assert(state && output && process.env.VP03_PLAYWRIGHT_MODULE);
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
assert.match(runtime.project, /^banking-qa-vp03-[0-9a-f]{8}$/);
const origin = "http://127.0.0.1:5189";
const backend = "http://127.0.0.1:18190";
const sms = runtime.project + "-sms-1";
const app = runtime.project + "-backend-1";
const sender = "0900000011";
const receiver = "0900000012";
mkdirSync(output);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { runtime, browser: browser.version(), status: "FAIL", timeline: [] };
let paused = false;

function milestone(step) {
  report.timeline.push({ step, at: new Date().toISOString() });
}
function docker(args, input) {
  return execFileSync("docker", args, { encoding: "utf8", input, timeout: 30000, stdio: ["pipe", "pipe", "pipe"] }).trim();
}
function sql(input, vars = {}) {
  return docker(["exec", "-i", runtime.project + "-postgres-1", "psql", "-qAtX", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", "digital_banking", ...Object.entries(vars).flatMap(([key, value]) => ["-v", key + "=" + value])], input);
}
async function waitFor(check, label, timeout = 35000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await delay(250);
  }
  throw new Error("Timed out waiting for " + label);
}
async function mailbox(phone, correlationId) {
  const res = await fetch("http://127.0.0.1:18191/messages?destination=" + phone, {
    headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN }, signal: AbortSignal.timeout(2500),
  });
  assert.equal(res.status, 200);
  return (await res.json()).filter(message => message.correlationId === correlationId);
}
async function otp(phone, correlationId) {
  const [message] = await waitFor(async () => {
    const messages = await mailbox(phone, correlationId);
    return messages.length && messages;
  }, "synthetic login OTP");
  assert.equal(message.type, "OTP");
  assert.match(message.otp, /^\d{6}$/);
  return message;
}
function correlation(response) {
  const value = response.headers()["x-correlation-id"].split(",")[0];
  assert.match(value, /^[0-9a-f-]{36}$/i);
  return value;
}
async function post(page, path, name, status) {
  const [response] = await Promise.all([
    page.waitForResponse(res => new URL(res.url()).pathname === "/api/v1" + path && res.request().method() === "POST"),
    page.getByRole("button", { name, exact: true }).click(),
  ]);
  assert.equal(response.status(), status, path);
  assert.equal(response.fromServiceWorker(), false);
  return response;
}
async function payForm(page, amount) {
  await page.goto(origin + "/customer/transfers/new");
  await page.locator("#transfer-source").click();
  await page.locator(".ant-select-dropdown:visible .ant-select-item-option-content").filter({ hasText: "0011" }).click();
  await page.getByLabel("Số tiền (VND)", { exact: true }).fill(amount);
  await page.getByLabel("Số tài khoản người nhận", { exact: true }).fill("000000000012");
  const [resolved] = await Promise.all([
    page.waitForResponse(res => new URL(res.url()).pathname === "/api/v1/transfer-recipients/resolve" && res.request().method() === "POST"),
    page.getByLabel("Số tài khoản người nhận", { exact: true }).blur(),
  ]);
  assert.equal(resolved.status(), 200);
  assert.equal(resolved.fromServiceWorker(), false);
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
}
async function apiPost(context, path, data, status) {
  const res = await context.request.post(origin + "/api/v1" + path, {
    headers: { "X-Correlation-ID": randomUUID(), Origin: origin },
    data,
  });
  assert.equal(res.status(), status, path);
  return res;
}
function outbox(ref) {
  const rows = JSON.parse(sql(`BEGIN READ ONLY;
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', notification_id, 'channel', channel, 'status', n.status, 'attempt', retry_count,
      'reason', n.failure_code, 'correlation', n.correlation_id, 'next', next_retry_at,
      'claimReleased', claim_token IS NULL AND locked_until IS NULL, 'claimVersion', claim_version,
      'sentAt', sent_at, 'updatedAt', n.updated_at,
      'payloadKeys', (SELECT jsonb_agg(key ORDER BY key) FROM jsonb_object_keys(payload_masked) AS keys(key)
    ))),'[]') FROM banking.notification n JOIN banking.transfer t USING (transfer_id)
    WHERE t.reference_no=:'ref'; COMMIT;`, { ref }));
  assert.equal(rows.length, 1);
  return rows[0];
}
function snapshot(ref) {
  const [source, destination] = sql(`BEGIN READ ONLY; SELECT account_id
    FROM banking.account WHERE account_no_last4 IN ('0011','0012') ORDER BY account_no_last4; COMMIT;`).split("\n");
  const query = readFileSync(new URL("../vp03/snapshot.sql", import.meta.url), "utf8");
  const { capturedAt, outbox: delivery, ...financial } = JSON.parse(sql(query, { source, destination, reference: ref }));
  const idempotencyCount = Number(sql("BEGIN READ ONLY; SELECT count(*) FROM banking.idempotency_record; COMMIT;"));
  return { financial: { ...financial, idempotencyCount }, delivery };
}
function challengeFacts(corr) {
  return JSON.parse(sql(`BEGIN READ ONLY;
    SELECT jsonb_build_object('id', challenge_id, 'status', status, 'purpose', purpose, 'channel', channel,
      'sent', sent_at IS NOT NULL, 'verified', verified_at IS NOT NULL, 'consumed', consumed_at IS NOT NULL)
    FROM banking.auth_challenge WHERE correlation_id=:'corr'; COMMIT;`, { corr }));
}
async function metrics(context) {
  const cookie = (await context.cookies()).find(entry => entry.name === "DB_SESSION");
  assert(cookie);
  const res = await fetch(backend + "/actuator/prometheus", {
    headers: { Cookie: cookie.name + "=" + cookie.value }, signal: AbortSignal.timeout(3500),
  });
  assert.equal(res.status, 200);
  return (await res.text()).split("\n").filter(line =>
    /^(banking_notification_outbox_(claimed|delivery|terminal_failure)_total|auth_otp_delivery_total)[ {]/.test(line));
}
function eventLogs(correlations) {
  const raw = docker(["logs", app]);
  const allowed = new Set(["ts", "timestamp", "level", "logger", "service", "environment", "event", "thread",
    "correlation_id", "request_id", "notification_id", "challenge_id", "attempt", "channel", "reason_code",
    "failure_code", "outcome"]);
  return raw.split("\n").flatMap(line => {
    if (!line.startsWith("{")) return [];
    const event = JSON.parse(line);
    if (!["NOTIFICATION_DELIVERY_FAILED", "OTP_DELIVERY_FAILED"].includes(event.event)
        || !correlations.includes(event.correlation_id)) return [];
    assert(Object.keys(event).every(key => allowed.has(key)), "delivery log key outside allowlist");
    return [event];
  });
}

try {
  milestone("Login from Chrome and verify the sender OTP");
  const customer = await browser.newContext({ locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh",
    viewport: { width: 1440, height: 900 } });
  const page = await customer.newPage();
  await page.goto(origin + "/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("qa-sender");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const login = await post(page, "/auth/login", "Đăng nhập", 202);
  const loginCorrelation = correlation(login);
  assert.equal((await mailbox(receiver, loginCorrelation)).length, 0);
  const loginMessage = await otp(sender, loginCorrelation);
  await page.screenshot({ path: join(output, "otp-empty.png"),
    mask: [page.getByLabel("Mật khẩu", { exact: true }), page.getByLabel("Mã OTP", { exact: true })] });
  await page.getByLabel("Mã OTP", { exact: true }).fill(loginMessage.otp);
  await post(page, "/auth/otp/verify", "Xác minh OTP", 200);
  await page.waitForURL(url => url.pathname === "/customer");
  const loginFacts = challengeFacts(loginCorrelation);
  assert.equal(loginFacts.status, "VERIFIED");
  report.login = { status: 200, wrongMailbox: 0, correlation: loginCorrelation, ...loginFacts,
    expiresAt: loginMessage.expiresAt };

  const admin = await browser.newContext();
  const admLogin = await apiPost(admin, "/auth/login", { username: "qa-admin", password: secrets.APP_QA_PASSWORD }, 202);
  await apiPost(admin, "/auth/otp/verify", { challengeId: (await admLogin.json()).challenge.challengeId,
    otp: (await otp("0900000022", correlation(admLogin))).otp }, 200);

  await payForm(page, "2000.01");
  docker(["pause", sms]);
  paused = true;
  milestone("Pause SMS process before the transfer is submitted");
  const completed = await post(page, "/transfers", "Xác nhận chuyển tiền", 201);
  const { reference } = await completed.json();
  assert.match(reference, /^TXN[0-9]{8}[A-Z0-9]{8,20}$/);
  await page.getByText(reference, { exact: true }).waitFor();
  await page.screenshot({ path: join(output, "terminal.png") });
  const before = snapshot(reference);
  assert.equal(before.financial.transfer.status, "COMPLETED");
  assert.equal(before.financial.ledger.length, 2);
  assert.equal(before.financial.usageEffects.length, 1);
  assert.equal(before.delivery.length, 1);
  assert.equal(before.delivery[0].channel, "SMS");
  assert.equal(before.delivery[0].correlationId, correlation(completed));
  assert.equal(before.delivery[0].reference, reference);
  assert.match(before.delivery[0].accountMasked, /^(?:[*•]{2,} *)+\d{4}$/u);
  report.before = before;
  const anonymous = await browser.newContext();
  await payForm(page, "10000000.00");
  const otpResponses = Promise.all([
    apiPost(anonymous, "/auth/login", { username: "qa-receiver", password: secrets.APP_QA_PASSWORD }, 503),
    post(page, "/transfers", "Xác nhận chuyển tiền", 503),
  ]);
  const [loginFailure, stepupFailure] = await otpResponses;
  const retry = await waitFor(() => {
    const row = outbox(reference);
    return row.status === "RETRYING" && row.claimReleased && row;
  }, "worker RETRYING");
  assert.equal(retry.attempt, 1);
  assert.equal(retry.reason, "GATEWAY_TIMEOUT");
  assert.equal(retry.claimReleased, true);
  const backoffMs = Date.parse(retry.next) - Date.parse(retry.updatedAt);
  assert(backoffMs >= 4500 && backoffMs < 6000);
  report.retry = retry;
  milestone("First worker attempt timed out and persisted retry schedule");

  report.failedOtp = await Promise.all([loginFailure, stepupFailure].map(async response => {
    const body = await response.json();
    assert.equal(body.code, "OTP_DISPATCH_FAILED");
    assert.equal(body.challenge, undefined);
    assert.equal(response.headers()["set-cookie"], undefined);
    const corr = correlation(response);
    const facts = challengeFacts(corr);
    assert.deepEqual([facts.status, facts.channel, facts.sent, facts.verified, facts.consumed],
      ["CANCELLED", "SMS", false, false, false]);
    return { correlation: corr, httpStatus: response.status(), code: body.code, ...facts };
  }));
  assert.equal((await anonymous.request.get(origin + "/api/v1/auth/session")).status(), 401);
  assert.deepEqual(snapshot(reference).financial, before.financial);
  report.metricsBeforeRestart = await metrics(admin);
  assert(report.metricsBeforeRestart.some(line => line.includes('failure="TIMEOUT",outcome="RETRYABLE"')));
  assert(report.metricsBeforeRestart.some(line => line.includes('banking_notification_outbox_delivery_total{outcome="failed"} 1')));
  assert(report.metricsBeforeRestart.some(line => line.startsWith("banking_notification_outbox_claimed_total ")));
  milestone("OTP failures returned 503 with cancelled generations and unchanged money");

  const firstProcess = docker(["inspect", "--format", "{{.State.StartedAt}}", app]);
  docker(["restart", "--timeout", "8", app]);
  const secondProcess = docker(["inspect", "--format", "{{.State.StartedAt}}", app]);
  assert.notEqual(firstProcess, secondProcess);
  report.process = { firstProcess, secondProcess };
  docker(["unpause", sms]);
  paused = false;
  milestone("Backend restarted and SMS unfrozen");
  await waitFor(async () => {
    try { return (await fetch(backend + "/actuator/health", { signal: AbortSignal.timeout(1500) })).ok; }
    catch { return false; }
  }, "backend health", 65000);
  const delivered = await waitFor(() => {
    const row = outbox(reference);
    return row.status === "SENT" && row;
  }, "worker recovers pending attempt");
  assert.equal(delivered.id, retry.id);
  assert.equal(delivered.correlation, retry.correlation);
  assert(delivered.attempt > retry.attempt && delivered.attempt <= 5);
  assert.equal(delivered.claimVersion, delivered.attempt);
  assert.equal(delivered.claimReleased, true);
  assert.equal(delivered.reason, null);
  assert.equal(delivered.next, null);
  report.delivered = delivered;
  const messages = await mailbox(sender, retry.correlation);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].type, "TRANSFER_RESULT");
  assert.equal(messages[0].payload.reference, reference);
  assert.equal(messages[0].payload.maskedAccount, before.delivery[0].accountMasked);
  assert.deepEqual(Object.keys(messages[0].payload).sort(), delivered.payloadKeys);
  assert.equal((await mailbox(receiver, retry.correlation)).length, 0);
  report.mailbox = { type: messages[0].type, count: messages.length, wrongMailbox: 0,
    masked: messages[0].payload.maskedAccount, payloadKeys: delivered.payloadKeys };
  const after = snapshot(reference);
  assert.deepEqual(after.financial, before.financial);
  assert.equal(after.delivery[0].status, "SENT");
  report.after = after;
  report.metricsAfterRestart = await metrics(admin);
  assert(report.metricsAfterRestart.some(line => line.includes('banking_notification_outbox_delivery_total{outcome="sent"} 1')));
  report.events = eventLogs([retry.correlation, ...report.failedOtp.map(item => item.correlation)]);
  const attempts = report.events.filter(event => event.event === "NOTIFICATION_DELIVERY_FAILED");
  assert.deepEqual(attempts.map(event => event.attempt), Array.from({ length: delivered.attempt - 1 }, (_, i) => i + 1));
  assert(attempts.every(event => event.notification_id === retry.id && event.channel === "SMS"
    && event.reason_code === "GATEWAY_TIMEOUT" && event.failure_code === "GATEWAY_TIMEOUT" && event.outcome === "RETRYING"));
  const otpEvents = report.events.filter(event => event.event === "OTP_DELIVERY_FAILED");
  assert.equal(otpEvents.length, 2);
  for (const item of report.failedOtp) {
    assert(otpEvents.some(event => event.challenge_id === item.id && event.correlation_id === item.correlation
      && event.channel === "SMS" && event.attempt === 1 && event.reason_code === "TIMEOUT" && event.outcome === "RETRYABLE"));
  }
  milestone("One masked SMS and unchanged financial snapshot after worker recovery");
  report.status = "PASS";
} finally {
  if (paused) docker(["unpause", sms]);
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

/** Real API smoke for the disposable advisory stack. Never logs credentials or response bodies. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://127.0.0.1:5184";
const mailbox = "http://127.0.0.1:28181/messages?destination=0900000011";
const fixtureFile = new URL("../build/advisory-llm/local-qa/runtime.env", import.meta.url);
const env = Object.fromEntries(readFileSync(fixtureFile, "utf8").trim().split(/\r?\n/).map((line) => {
  const separator = line.indexOf("=");
  return [line.slice(0, separator), line.slice(separator + 1)];
}));
assert.match(env.APP_QA_PASSWORD ?? "", /^[a-f0-9]{32}$/, "Local QA password must come from the disposable fixture");
assert.match(env.QA_SMS_TOKEN ?? "", /^[a-f0-9]{32}$/, "Local QA mailbox must come from the disposable fixture");

let cookie;
let csrf;

async function req(path, expected, body, extra = {}) {
  const start = performance.now();
  const response = await fetch(`${origin}/api/v1${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Origin: origin,
      "X-Correlation-ID": randomUUID(),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  for (const value of response.headers.getSetCookie()) {
    if (value.startsWith("DB_SESSION=")) cookie = value.split(";")[0];
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  const code = typeof data?.code === "string" && /^[A-Z_]+$/.test(data.code) ? data.code : "";
  assert.equal(response.status, expected, `${path} HTTP ${response.status} ${code}`);
  return { data, ms: Math.round(performance.now() - start) };
}

try {
  await req("/auth/session", 401);
  const marker = Date.now();
  const login = await req("/auth/login", 202, { username: "qa-sender", password: env.APP_QA_PASSWORD });
  let otp;
  for (let attempt = 0; attempt < 16 && !otp; attempt++) {
    const response = await fetch(mailbox, {
      headers: { "X-QA-SMS-Token": env.QA_SMS_TOKEN }, signal: AbortSignal.timeout(3000),
    });
    assert.equal(response.status, 200, "Expected the isolated SMS mailbox");
    const messages = await response.json();
    otp = messages.find((entry) => entry.type === "OTP" &&
      (entry.createdAt === undefined || Date.parse(entry.createdAt) >= marker - 1000))?.otp;
    if (!otp) await delay(250);
  }
  assert.equal(typeof otp === "string" && /^[0-9]{6}$/.test(otp), true, "No disposable QA OTP received");
  await req("/auth/otp/verify", 200, { challengeId: login.data.challenge.challengeId, otp });
  const session = await req("/auth/session", 200);
  csrf = session.data.session.csrfToken;
  assert.equal(session.data.user.userId, "9000000000000011", "Expected the synthetic QA sender");
  assert.equal(session.data.user.userType, "CUSTOMER");
  assert.equal(typeof csrf === "string" && csrf.length > 0, true, "No CSRF token returned");

  const { data: accounts } = await req("/accounts", 200);
  const source = accounts.items.find((item) => item.accountNumberMasked.endsWith("0011"));
  assert.ok(source, "Expected the fixture source account");
  await req(`/limits?accountId=${source.accountId}`, 200);
  for (const last4 of ["0012", "0014"]) {
    const resolved = await req("/transfer-recipients/resolve", 200, { accountNumber: `00000000${last4}` });
    assert.equal(resolved.data.accountNumberLast4, last4);
  }

  const draft = (last4, amount) => ({
    sourceAccountId: source.accountId,
    destination: { accountNumber: `00000000${last4}` },
    amount,
    currency: "VND",
  });
  for (const amount of ["80000.00", "90000.00", "100000.00", "110000.00", "120000.00"]) {
    const created = await req("/transfers", 201, draft("0012", amount), {
      "Idempotency-Key": `qa-advisory-llm-history-${amount.split(".")[0]}`,
    });
    assert.equal(created.data.status, "COMPLETED");
  }
  const purposeKey = "qa-advisory-v2-purpose-invoice";
  const invoice = { ...draft("0012", "100000.00"), purposeCategory: "INVOICE" };
  const receipt = await req("/transfers", 201, invoice, { "Idempotency-Key": purposeKey });
  assert.equal(receipt.data.purposeCategory, "INVOICE");
  await req("/transfers", 409, { ...invoice, purposeCategory: "SALARY" }, { "Idempotency-Key": purposeKey });
  const { data: page } = await req("/transactions?size=20", 200);
  assert.ok(page.items.some((item) => item.reference === receipt.data.reference && item.purposeCategory === "INVOICE"));
  console.log("Live Vite proxy: real login/OTP, cookie/CSRF, recipient resolution, transfer purpose/history and same-key conflict passed.");

  for (const [name, last4, amount, expected] of [
    ["high amount, new recipient", "0014", "350000.00", "WARNING"],
    ["edited amount, same recipient", "0014", "150000.00", "NO_WARNING"],
    ["cumulative amount, known recipient", "0012", "350000.00", "WARNING"],
  ]) {
    const { data, ms } = await req("/transfer-risk-assessment", 200, { ...draft(last4, amount), includeClassifier: false });
    assert.equal(data.status, expected);
    if (expected === "WARNING" && last4 === "0014") {
      assert.deepEqual([...data.reasons].sort(), ["AMOUNT_ABOVE_BASELINE", "NEW_RECIPIENT"]);
    }
    console.log(`${name}: ${data.status}, ${ms} ms HTTP through Vite`);
    await delay(400);
  }
  const combined = await req("/transfer-risk-assessment", 200, {
    ...draft("0014", "150000.00"), purposeCategory: "INVOICE", includeClassifier: true,
  });
  assert.ok(["WARNING", "NO_WARNING", "UNAVAILABLE"].includes(combined.data.status));
  console.log(`Combined assessment: ${combined.data.status}, ${combined.ms} ms HTTP through Vite`);
  await req("/auth/logout", 204, {});
} catch (failure) {
  console.error(failure instanceof assert.AssertionError ? failure.message : "Local QA request failed");
  process.exitCode = 1;
}

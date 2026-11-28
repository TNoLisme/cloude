// Loopback QA fixtures only. Report checks without printing credentials or audit rows.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => /^(APP_QA_PASSWORD|QA_SMS_TOKEN)=/.test(line))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
);
assert(env.APP_QA_PASSWORD && env.QA_SMS_TOKEN, "QA credentials missing");

const api = "http://127.0.0.1:5176/api/v1";
const origin = "http://127.0.0.1:5176";
const reference = process.argv[2];
assert(/^TXN[A-Z0-9]{16,28}$/.test(reference ?? ""), "Provide a QA transfer reference with audit records");

async function login(username, phone) {
  let cookie;
  let csrf;

  async function request(path, expected, body, options = {}) {
    const headers = new Headers({ Origin: origin, "X-Correlation-ID": randomUUID() });
    if (cookie) headers.set("Cookie", cookie);
    if (csrf) headers.set("X-CSRF-Token", csrf);
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (options.correlation) headers.set("X-Correlation-ID", options.correlation);

    const response = await fetch(api + path, {
      method: body === undefined ? "GET" : "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
      headers,
      signal: AbortSignal.timeout(20000),
    });
    assert.equal(response.status, expected, `${path} expected HTTP ${expected}`);
    const sessionCookie = response.headers.getSetCookie().find((entry) => entry.startsWith("DB_SESSION="));
    if (sessionCookie) cookie = sessionCookie.split(";", 1)[0];
    return response;
  }

  const challenge = await (await request("/auth/login", 202, {
    username,
    password: env.APP_QA_PASSWORD,
    deviceFingerprint: randomUUID(),
  })).json();
  const mailbox = await fetch(`http://127.0.0.1:18089/messages?destination=${phone}`, {
    headers: { "X-QA-SMS-Token": env.QA_SMS_TOKEN },
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(mailbox.status, 200);
  const otp = (await mailbox.json()).find(({ type }) => type === "OTP")?.otp;
  assert(otp, "QA login OTP missing");
  await request("/auth/otp/verify", 200, { challengeId: challenge.challenge.challengeId, otp });
  assert(cookie, "Session cookie missing");
  const session = await (await request("/auth/session", 200)).json();
  csrf = session.session.csrfToken;
  return request;
}

const auditor = await login("qa-auditor", "0900000024");
try {
  for (const [format, mime, suffix] of [["CSV", "text/csv", "csv"], ["JSONL", "application/x-ndjson", "jsonl"]]) {
    const correlation = randomUUID();
    const file = await auditor(`/audit/export?format=${format}&reference=${reference}`, 200, undefined, { correlation });
    assert.equal(file.headers.get("content-type")?.split(";", 1)[0], mime);
    assert.match(file.headers.get("content-disposition") ?? "", new RegExp(`^attachment; filename="audit-[a-f0-9-]+\\.${suffix}"$`));
    const bytes = Buffer.from(await file.arrayBuffer());
    const lines = bytes.toString("utf8").trimEnd().split(/\r?\n/);
    if (format === "CSV") assert.match(lines[0], /^auditId,occurredAt,recordedAt,/);
    else for (const line of lines) assert(JSON.parse(line).auditId, "Expected AuditSummary in JSONL");
    const rows = lines.length - (format === "CSV" ? 1 : 0);
    assert(rows > 0, "Expected audit rows for the QA reference");
    const audit = await (await auditor(`/audit?correlationId=${correlation}&action=AUDIT_EXPORTED`, 200)).json();
    assert.equal(audit.items.length, 1, "Expected one committed export audit record");
    const detail = await (await auditor(`/audit/${audit.items[0].auditId}`, 200)).json();
    assert.equal(detail.afterState.fileHash, createHash("sha256").update(bytes).digest("hex"));
    assert.equal(detail.afterState.rowCount, rows);
    assert.equal(detail.afterState.format, format);
    console.log(`${format} HTTP 200, attachment, ${rows} rows and C2 file hash verified`);
  }

  const tooLarge = await (await auditor("/audit/export?format=CSV&maxRows=1", 413)).json();
  assert.equal(tooLarge.code, "EXPORT_TOO_LARGE");
  const invalidRows = await (await auditor("/audit/export?maxRows=10001", 400)).json();
  assert.equal(invalidRows.code, "VALIDATION_ERROR");
  console.log("Row-limit HTTP 413 and invalid maxRows HTTP 400 verified");
} finally {
  await auditor("/auth/logout", 204, {});
}

const admin = await login("qa-admin", "0900000022");
try {
  await admin("/audit/export", 403);
  console.log("Admin is denied: HTTP 403");
} finally {
  await admin("/auth/logout", 204, {});
}

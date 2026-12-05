import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { get as httpGet } from "node:http";
import { request as httpsRequest } from "node:https";
import { join } from "node:path";
import { connect } from "node:tls";
import { pathToFileURL } from "node:url";

const [state, output, mode = "exercise"] = process.argv.slice(2);
assert(state && output && ["exercise", "marker", "restore-smoke"].includes(mode) && process.env.VP03_PLAYWRIGHT_MODULE);
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
assert.match(runtime.project, /^banking-qa-vp24-[a-f0-9]{8}$/);
assert.equal(runtime.origin, "https://localhost:18443");
const project = runtime.project + (mode === "restore-smoke" ? "-restore" : "");
const origin = runtime.origin;
const pem = readFileSync(join(state, "tls/cert.pem"));
const cert = new X509Certificate(pem);
const spki = createHash("sha256").update(cert.publicKey.export({ type: "spki", format: "der" })).digest("base64");
const { chromium } = await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--ignore-certificate-errors-spki-list=" + spki] });
const report = { runtime, mode, browser: browser.version(), status: "FAIL", checks: [] };
const privateValues = [secrets.APP_QA_PASSWORD, secrets.QA_SMS_TOKEN, secrets.APP_PII_AES_KEY_BASE64,
  secrets.APP_HMAC_KEY_BASE64, secrets.DB_APP_PASSWORD, secrets.DB_MIGRATION_PASSWORD];
const otpValues = [];
mkdirSync(output);

function docker(args, input) {
  return execFileSync("docker", args, { input, encoding: "utf8", timeout: 20000, maxBuffer: 4 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"] }).trim();
}
function sql(input, vars = {}) {
  return docker(["exec", "-i", project + "-postgres-1", "psql", "-qAtX", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", "digital_banking", ...Object.entries(vars).flatMap(([k, v]) => ["-v", k + "=" + v])], input);
}
function facts(trace, actions) {
  const observed = sql("SELECT action FROM banking.audit_log WHERE correlation_id=:'trace' ORDER BY audit_id;", { trace });
  assert.deepEqual(observed ? observed.split("\n") : [], actions);
}
function otp(phone, trace) {
  const code = docker(["exec", project + "-sms-1", "python", "-c", `
import json, os, sys, urllib.request
p = urllib.request.Request("http://127.0.0.1:8080/messages?destination=" + sys.argv[1],
                           headers={"X-QA-SMS-Token": os.environ["QA_SMS_TOKEN"]})
with urllib.request.urlopen(p, timeout=3) as response:
    print(next(m["otp"] for m in json.load(response) if m["type"] == "OTP" and m["correlationId"] == sys.argv[2]))
`, phone, trace]);
  assert.match(code, /^\d{6}$/);
  otpValues.push(code);
  return code;
}
function noLeak(text) {
  assert(!privateValues.some(value => text.includes(value)), "secret present");
  assert(!otpValues.some(value => text.includes('"' + value + '"')), "OTP present");
  assert(!/(?<!\d)(?:00000000001[12]|09000000(?:1[12]|2[1-4]))(?!\d)/.test(text), "full account or phone present");
}
async function newActor() {
  const context = await browser.newContext({ locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", viewport: { width: 1440, height: 900 } });
  await context.exposeBinding("vp24CspViolation", (_source, violation) => {
    report.cspViolations ??= [];
    report.cspViolations.push(violation);
  });
  await context.addInitScript(() => document.addEventListener("securitypolicyviolation", event => {
    window.vp24CspViolation({ directive: event.effectiveDirective, blocked: event.blockedURI });
  }));
  const page = await context.newPage();
  await page.goto(origin + "/login");
  let csrf;
  const call = async (path, expected, { body, headers = {}, omitCsrf = false } = {}) => {
    const trace = randomUUID();
    const result = await page.evaluate(async ({ path, trace, body, headers, csrf }) => {
      const res = await fetch("/api/v1" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "X-Correlation-ID": trace,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(csrf ? { "X-CSRF-Token": csrf } : {}), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: res.status, headers: Object.fromEntries(res.headers.entries()), text: await res.text() };
    }, { path, trace, body, headers, csrf: omitCsrf ? undefined : csrf });
    if (expected !== undefined) assert.equal(result.status, expected, path);
    assert.equal(result.headers["x-correlation-id"], trace, path);
    if (result.status >= 400) noLeak(result.text);
    const parsed = result.headers["content-type"]?.includes("json") ? JSON.parse(result.text) : {};
    if (parsed.session?.csrfToken) {
      csrf = parsed.session.csrfToken;
      privateValues.push(csrf);
    }
    return { ...result, body: parsed, trace };
  };
  return { context, page, call };
}
async function credentials(username, phone) {
  const actor = await newActor();
  const login = await actor.call("/auth/login", 202, { body: { username, password: secrets.APP_QA_PASSWORD } });
  assert.equal((await actor.context.cookies()).some(cookie => cookie.name === "DB_SESSION"), false);
  const verified = await actor.call("/auth/otp/verify", 200, {
    body: { challengeId: login.body.challenge.challengeId, otp: otp(phone, login.trace) },
  });
  const sessionCookie = (await actor.context.cookies()).find(cookie => cookie.name === "DB_SESSION");
  assert(sessionCookie?.secure && sessionCookie.httpOnly && sessionCookie.sameSite === "Strict" && sessionCookie.path === "/");
  privateValues.push(sessionCookie.value);
  facts(verified.trace, ["AUTH_LOGIN_SUCCESS"]);
  return actor;
}
async function uiLogin() {
  const actor = await newActor();
  const { page } = actor;
  const submit = async (path, button, status) => {
    const [response] = await Promise.all([
      page.waitForResponse(res => new URL(res.url()).pathname === "/api/v1" + path && res.request().method() === "POST"),
      page.getByRole("button", { name: button, exact: true }).click(),
    ]);
    assert.equal(response.status(), status);
    assert.equal(response.fromServiceWorker(), false);
    return response;
  };
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("qa-sender");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(secrets.APP_QA_PASSWORD);
  const login = await submit("/auth/login", "Đăng nhập", 202);
  assert.equal(await login.headerValue("Set-Cookie"), null);
  await page.getByLabel("Mã OTP", { exact: true }).fill(otp("0900000011", await login.headerValue("X-Correlation-ID")));
  const verified = await submit("/auth/otp/verify", "Xác minh OTP", 200);
  const cookie = await verified.headerValue("Set-Cookie");
  assert(cookie?.startsWith("DB_SESSION="));
  for (const attribute of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", "Max-Age=28800"]) {
    assert(cookie.split(";").map(token => token.trim()).includes(attribute), attribute);
  }
  privateValues.push(cookie.split(";")[0].slice("DB_SESSION=".length));
  facts(await verified.headerValue("X-Correlation-ID"), ["AUTH_LOGIN_SUCCESS"]);
  await page.waitForURL(url => url.pathname === "/customer");
  assert(await page.evaluate(() => navigator.serviceWorker.getRegistrations().then(rows => rows.length === 0)));
  await actor.call("/auth/session", 200);
  return actor;
}
async function negotiate(version, ciphers) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: "127.0.0.1", port: 18443, servername: "localhost", ca: pem,
      minVersion: version, maxVersion: version, ...(ciphers ? { ciphers } : {}) });
    socket.setTimeout(3000, () => socket.destroy(new Error("TLS timeout")));
    socket.once("error", reject);
    socket.once("secureConnect", () => {
      const info = { protocol: socket.getProtocol(), authorized: socket.authorized };
      socket.end();
      resolve(info);
    });
  });
}
async function ingress(path, options) {
  return new Promise((resolve, reject) => {
    const config = { ...options, ca: pem, servername: "localhost", host: "127.0.0.1", port: 18443, path };
    const req = httpsRequest(config, res => {
      res.resume();
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers }));
    });
    req.setTimeout(5000, () => req.destroy(new Error("HTTPS timeout")));
    req.on("error", reject);
    req.end();
  });
}
function accountIds() {
  return JSON.parse(sql(`BEGIN READ ONLY;
    SELECT jsonb_object_agg(account_no_last4,account_id::text) FROM banking.account
    WHERE account_no_last4 IN ('0011','0012'); COMMIT;`));
}
function transferBody(amount) {
  const accounts = accountIds();
  return { sourceAccountId: accounts["0011"], destination: { accountId: accounts["0012"] }, amount, currency: "VND" };
}
async function verifyStepup(actor, pending, phone) {
  assert.equal(pending.body.code, "STEP_UP_REQUIRED");
  const challengeId = pending.body.challenge.challengeId;
  await actor.call("/auth/step-up/verify", 200, { body: { challengeId, method: "OTP", otp: otp(phone, pending.trace) } });
  return challengeId;
}
function record(name, info) {
  report.checks.push({ name, ...info });
}

try {
  if (mode === "marker") {
    const actor = await credentials("qa-sender", "0900000011");
    const transfer = await actor.call("/transfers", 201, { body: transferBody("2000.02"),
      headers: { "Idempotency-Key": randomUUID() } });
    report.transfer = { reference: transfer.body.reference, correlation: transfer.trace };
  } else if (mode === "restore-smoke") {
    assert.equal((await ingress("/api/v1/auth/session", {})).status, 401);
    const actor = await credentials("qa-auditor", "0900000024");
    const health = await actor.call("/health", 200);
    assert.equal(health.body.status, "UP");
    const rows = await actor.call("/audit?page=0&size=5", 200);
    assert(rows.body.items.length);
    report.smoke = { health: health.body.status, auditCount: rows.body.items.length };
  } else {
    for (const version of ["TLSv1.2", "TLSv1.3"]) {
      assert.deepEqual(await negotiate(version), { protocol: version, authorized: true });
    }
    await assert.rejects(negotiate("TLSv1.1"));
    await assert.rejects(negotiate("TLSv1", "ALL:@SECLEVEL=0"));
    await assert.rejects(negotiate("TLSv1.2", "ECDHE-RSA-AES128-SHA256"));
    const redirect = await new Promise((resolve, reject) => {
      httpGet({ host: "127.0.0.1", port: 18089, path: "/customer/accounts" }, response => {
        response.resume();
        resolve({ status: response.statusCode, location: response.headers.location });
      }).on("error", reject);
    });
    assert.deepEqual(redirect, { status: 308, location: origin + "/customer/accounts" });
    for (const service of ["backend", "postgres", "sms"]) {
      assert.equal(docker(["port", project + "-" + service + "-1"]), "", service);
    }
    for (const path of ["/login", "/customer/accounts", "/api/v1/auth/session"]) {
      const { headers } = await ingress(path, {});
      assert.equal(headers["strict-transport-security"], "max-age=31536000; includeSubDomains");
      assert.match(headers["content-security-policy"], /^default-src 'self'; style-src 'self' 'nonce-[a-f0-9]{32}'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'$/);
      assert.equal(headers["x-frame-options"], "DENY");
      assert.equal(headers["x-content-type-options"], "nosniff");
      if (path.startsWith("/api/")) assert.equal(headers["cache-control"], "no-store, no-cache, must-revalidate, max-age=0");
    }
    const preflight = { "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "Content-Type, X-CSRF-Token, Idempotency-Key" };
    const trusted = await ingress("/api/v1/transfers", { method: "OPTIONS", headers: { ...preflight, Origin: origin } });
    assert.equal(trusted.status, 200);
    assert.equal(trusted.headers["access-control-allow-origin"], origin);
    assert.equal(trusted.headers["access-control-allow-credentials"], "true");
    const foreign = await ingress("/api/v1/transfers", { method: "OPTIONS",
      headers: { ...preflight, Origin: "https://untrusted.example" } });
    assert.equal(foreign.status, 403);
    assert.equal(foreign.headers["access-control-allow-origin"], undefined);
    const nginx = docker(["exec", project + "-ingress-1", "cat", "/etc/nginx/conf.d/default.conf"]);
    for (const header of ["proxy_set_header X-Forwarded-For $remote_addr", "proxy_set_header X-Forwarded-Proto https",
      'proxy_set_header Forwarded ""']) assert(nginx.includes(header));
    const envKeys = JSON.parse(docker(["inspect", "--format", "{{json .Config.Env}}", project + "-backend-1"]));
    assert(envKeys.includes("SERVER_FORWARD_HEADERS_STRATEGY=none"));
    assert(envKeys.includes("SPRING_PROFILES_ACTIVE=demo") && envKeys.includes("APP_QA_SEED=false"));
    report.database = JSON.parse(sql(`BEGIN READ ONLY;
      SELECT jsonb_build_object('primary',NOT pg_is_in_recovery(),'timezone',current_setting('TimeZone'),
        'version',current_setting('server_version'),
        'flyway',(SELECT max(version::int) FROM banking.flyway_schema_history WHERE success),
        'successfulMigrations',(SELECT count(*) FROM banking.flyway_schema_history WHERE success AND version IS NOT NULL),
        'emailFixtures',(SELECT count(email_enc) FROM banking.customer),
        'nationalIdColumnPresent',EXISTS(SELECT 1 FROM information_schema.columns
          WHERE table_schema='banking' AND table_name='customer' AND column_name='national_id_enc'),
        'accountStatusVersionColumnPresent',EXISTS(SELECT 1 FROM information_schema.columns
          WHERE table_schema='banking' AND table_name='account' AND column_name='status_version'));
      COMMIT;`));
    assert(report.database.primary && report.database.flyway === 33 && report.database.successfulMigrations === 33);
    assert(report.database.nationalIdColumnPresent && report.database.accountStatusVersionColumnPresent);
    record("HTTPS ingress", { protocols: ["TLSv1.2", "TLSv1.3"], redirectStatus: 308, privatePorts: true,
      proxyOverwritesForwarded: true, appForwardingDisabled: true, cors: [200, 403], leafFingerprint: cert.fingerprint256,
      rejectedProtocols: ["TLSv1", "TLSv1.1"], rejectedCipher: "ECDHE-RSA-AES128-SHA256", securityHeaders: true });

    const customer = await uiLogin();
    const nonces = await customer.page.evaluate(() => ({
      meta: document.querySelector('meta[name="csp-nonce"]').content,
      styles: Array.from(document.querySelectorAll("style")).map(style => style.nonce),
    }));
    assert.match(nonces.meta, /^[a-f0-9]{32}$/);
    assert(nonces.styles.length > 0 && nonces.styles.every(nonce => nonce === nonces.meta));
    assert.deepEqual(report.cspViolations ?? [], []);
    record("CSP style nonce", { styles: nonces.styles.length, violations: 0, evalEnabled: false });
    const accounts = accountIds();
    await customer.page.goto(origin + "/customer/accounts/" + accounts["0011"]);
    await customer.page.getByText("**** **** 0011", { exact: true }).first().waitFor();
    await customer.page.screenshot({ path: join(output, "account-mask.png") });
    await customer.call("/auth/session", 200);
    const hashes = JSON.parse(sql(`BEGIN READ ONLY;
      SELECT jsonb_build_object('passwordArgon2', u.password_hash LIKE '$argon2id$%',
        'otpArgon2',(SELECT bool_and(otp_hash LIKE '$argon2id$%') FROM banking.auth_challenge h WHERE h.user_id=u.user_id),
        'piiCiphertext',NOT (convert_to('QA-SENDER','UTF8')=c.full_name_enc OR convert_to('0900000011','UTF8')=c.phone_enc
            OR convert_to('000000000011','UTF8')=a.account_no_enc),
        'blindIndex',a.account_no_hash ~ '^[0-9a-f]{64}$',
        'fullNameEncrypted',octet_length(c.full_name_enc)>28,
        'phoneEncrypted',octet_length(c.phone_enc)>28,'accountEncrypted',octet_length(a.account_no_enc)>28)
        FROM banking.app_user u JOIN banking.customer c USING(user_id) JOIN banking.account a USING(customer_id)
        WHERE u.username='qa-sender'; COMMIT;`));
    assert(Object.values(hashes).every(Boolean));
    const fault = await newActor();
    const lockStatuses = [];
    for (let i = 1; i <= 5; i++) {
      const result = await fault.call("/auth/login", i === 5 ? 423 : 401,
        { body: { username: "qa-receiver", password: "WrongSyntheticCredential" } });
      lockStatuses.push(result.status);
      if (i === 5) {
        facts(result.trace, ["AUTH_LOGIN_FAILED", "AUTH_ACCOUNT_LOCKED"]);
        assert(Math.abs(Date.parse(result.body.lockedUntil) - Date.now() - 600000) < 10000);
      }
    }
    record("01 credential hashing and temporary lock", { hashes, lockStatuses });
    const low = transferBody("2000.01");
    await customer.call("/transfers", 403, { body: low, omitCsrf: true, headers: { "Idempotency-Key": randomUUID() } });
    await customer.call("/transfers", 403, { body: low,
      headers: { "Idempotency-Key": randomUUID(), "X-CSRF-Token": "synthetic-invalid" } });
    assert.equal(sql("SELECT count(*) FROM banking.transfer;"), "0");
    record("02 cookie and CSRF", { flags: ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", "Max-Age=28800"],
      statusWithoutToken: 403, statusWithWrongToken: 403, apiTransfersBeforeStepUp: 0 });

    const body = transferBody("10000000.00");
    const headers = { "Idempotency-Key": randomUUID() };
    const pending = await customer.call("/transfers", 428, { body, headers });
    assert.equal(sql("SELECT count(*) FROM banking.transfer;"), "0");
    const challengeId = await verifyStepup(customer, pending, "0900000011");
    headers["X-Step-Up-Challenge"] = challengeId;
    const created = await customer.call("/transfers", 201, { body, headers });
    assert.equal(created.body.status, "COMPLETED");
    const replay = await customer.call("/transfers", 201, { body, headers });
    assert.equal(replay.headers["idempotent-replayed"], "true");
    assert.equal(replay.text, created.text);
    assert.equal(sql(`SELECT count(*) FROM banking.transfer t JOIN banking.auth_challenge h ON h.challenge_id=t.step_up_challenge_id
      WHERE t.reference_no=:'reference' AND h.consumed_at IS NOT NULL;`, { reference: created.body.reference }), "1");
    report.transfer = { reference: created.body.reference, correlation: created.trace };
    // Transfer locates VERIFIED proof by actor/key/hash; the header is for Admin
    // SENSITIVE_ACTION. A new binding must receive its own unverified challenge.
    const reused = await customer.call("/transfers", 428, { body: { ...body, amount: "10000000.01" },
      headers: { ...headers, "Idempotency-Key": randomUUID() } });
    assert.equal(reused.body.code, "STEP_UP_REQUIRED");
    assert.notEqual(reused.body.challenge.challengeId, challengeId);
    assert.equal(sql("SELECT count(*) FROM banking.transfer;"), "1");
    record("03 step-up and exact replay", { status: [428, 200, 201, 201, 428], consumed: true, transferCount: 1 });

    for (const path of ["/accounts/" + accounts["0012"], "/admin/approvals"]) {
      const denied = await customer.call(path, 403);
      assert.equal(denied.body.code, "AUTH_FORBIDDEN");
      facts(denied.trace, ["SECURITY_ACCESS_DENIED"]);
      record(path.startsWith("/accounts") ? "04 ownership denial" : "05 staff boundary", { status: 403, correlation: denied.trace });
    }

    const checker = await credentials("qa-checker", "0900000023");
    const makerHeaders = { "Idempotency-Key": randomUUID() };
    const change = { customerId: (await customer.call("/limits", 200)).body.customerId,
      perTransactionLimit: "21000000.00", dailyLimit: "51000000.00", currency: "VND", reason: "VP-24 QA proposal" };
    const step = await checker.call("/admin/limits", 428, { body: change, headers: makerHeaders });
    makerHeaders["X-Step-Up-Challenge"] = await verifyStepup(checker, step, "0900000023");
    const proposal = await checker.call("/admin/limits", 201, { body: change, headers: makerHeaders });
    const denySelf = await checker.call("/admin/limits/" + proposal.body.approvalId + "/approve", 409,
      { body: { decision: "APPROVE" }, headers: { "Idempotency-Key": randomUUID() } });
    assert.equal(denySelf.body.code, "ROLE_CONFLICT");
    facts(denySelf.trace, ["SECURITY_ACCESS_DENIED"]);
    assert.equal(sql("SELECT status FROM banking.approval_request WHERE approval_id=:'id';",
      { id: proposal.body.approvalId }), "PENDING");
    record("05 same actor cannot approve", { status: 409, approvalStatus: "PENDING", correlation: denySelf.trace });

    const auditor = await credentials("qa-auditor", "0900000024");
    const audit = await auditor.call("/audit?correlationId=" + created.trace, 200);
    assert(audit.body.items.some(item => item.action === "TRANSFER_COMPLETED"));
    const exported = await auditor.call("/audit/export?format=CSV&correlationId=" + created.trace, 200);
    assert.match(exported.headers["content-disposition"], /attachment/);
    noLeak(exported.text);
    facts(exported.trace, ["AUDIT_EXPORTED"]);
    record("06 masked API and CSV", { ...hashes, csvSha256: createHash("sha256").update(exported.text).digest("hex") });
    // Spoofed forwarding headers must not buy a fresh login/IP quota bucket.
    let rateLimited;
    for (let attempt = 0; attempt < 11; attempt++) {
      const result = await fault.call("/auth/login", undefined, { body: {
        username: "vp24-missing-" + attempt, password: "WrongSyntheticCredential" },
        headers: { "X-Forwarded-For": "203.0.113." + (attempt + 1), Forwarded: "for=198.51.100." + (attempt + 1) } });
      if (result.status === 429) { rateLimited = result; break; }
      assert.equal(result.status, 401);
    }
    assert(rateLimited && rateLimited.body.code === "RATE_LIMITED");
    assert(Number(rateLimited.headers["retry-after"]) > 0);
    record("rate limit and forwarded-header spoof", { status: 429, retryAfter: Number(rateLimited.headers["retry-after"]) });
    await customer.call("/auth/logout", 204, { body: {} });
    await customer.call("/auth/session", 401);
    for (const service of ["backend", "ingress"]) {
      const logs = spawnSync("docker", ["logs", project + "-" + service + "-1"], { encoding: "utf8", timeout: 20000 });
      assert.equal(logs.status, 0, service);
      noLeak(logs.stdout + logs.stderr);
    }
    record("07 secret and log scan", { application: true, ingress: true, problems: true });
  }
  assert.deepEqual(report.cspViolations ?? [], []);
  report.status = "PASS";
} finally {
  report.finishedAt = new Date().toISOString();
  writeFileSync(join(output, "result.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

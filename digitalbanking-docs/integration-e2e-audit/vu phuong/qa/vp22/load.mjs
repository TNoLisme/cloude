import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createCipheriv, createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";

const [mode, state, output] = process.argv.slice(2);
assert(["target", "mixed", "shakeout"].includes(mode) && state && output);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
assert.match(runtime.project, /^banking-qa-vp03-[0-9a-f]{8}$/);
assert.equal(runtime.ports.backend, 18190);
const api = "http://127.0.0.1:18190";
const mailbox = "http://127.0.0.1:18191/messages?destination=";
const common = { agentCount: 100, providerSmsConsent: 20, maxInFlight: 80, timeoutMs: 10000,
  amount: "2000.01", openingBalance: "50000000.00", warmupCount: 100,
  rps: 20, seconds: mode === "target" ? 600 : 20 };
const report = { mode, runtime, node: process.version, config: common, status: "FAIL", stages: {} };
mkdirSync(output);

function pgArgs(extra = []) {
  return ["exec", "-i", runtime.project + "-postgres-1", "psql", "-qAtX", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", "digital_banking", ...extra];
}
function database(query) {
  return execFileSync("docker", pgArgs(), { encoding: "utf8", input: query, timeout: 35000,
    maxBuffer: 8 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"] }).trim();
}
function databaseAsync(query) {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", pgArgs(), { stdio: ["pipe", "pipe", "ignore"] });
    let output = "";
    child.stdout.on("data", chunk => { output += chunk.toString(); });
    child.on("error", reject);
    child.stdin.on("error", reject);
    child.on("close", status => status === 0 ? resolve(output.trim()) : reject(new Error("QA SQL failed: " + status)));
    child.stdin.end(query);
  });
}
function sha(value) {
  return createHash("sha256").update(value).digest("hex");
}
function cipherText(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(secrets.APP_PII_AES_KEY_BASE64, "base64"), iv);
  return Buffer.concat([iv, cipher.update(plain, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("hex");
}
function blindIndex(plain) {
  return createHmac("sha256", Buffer.from(secrets.APP_HMAC_KEY_BASE64, "base64")).update(plain).digest("hex");
}
function seed() {
  assert.equal(database("SELECT count(*) FROM banking.transfer;"), "0", "D5 requires a fresh database");
  assert.equal(database("SELECT count(*) FROM banking.app_user WHERE username LIKE 'd5-customer-%';"), "0");
  const actors = Array.from({ length: common.agentCount }, (_, i) => ({
    name: "d5-customer-" + String(i + 1).padStart(3, "0"), highLimit: i < 20,
    number: "88000000" + String(i + 1).padStart(4, "0"), phone: "0900000011",
    token: randomBytes(32).toString("base64url"), csrf: randomBytes(32).toString("base64url"),
  }));
  const values = actors.map(actor => `('${actor.name}',decode('${cipherText(actor.name)}','hex'),
    decode('${cipherText(actor.phone)}','hex'),decode('${cipherText(actor.number)}','hex'),'${blindIndex(actor.number)}',
    '${actor.number.slice(-4)}','${sha(actor.token)}','${sha(actor.csrf)}',${actor.highLimit})`).join(",\n");
  const rows = database(`
    BEGIN;
    CREATE TEMP TABLE d5_input(name text, full_name bytea, phone bytea, account_number bytea, account_hash text,
      last4 text, token_hash text, csrf_hash text, high_limit boolean);
    INSERT INTO d5_input VALUES ${values};
    INSERT INTO banking.app_user(username,password_hash,user_type)
        SELECT i.name,existing.password_hash,'CUSTOMER' FROM d5_input i
        CROSS JOIN (SELECT password_hash FROM banking.app_user WHERE username='qa-sender') existing;
    INSERT INTO banking.user_role(user_id,role_id)
        SELECT u.user_id,r.role_id FROM d5_input i JOIN banking.app_user u ON u.username=i.name
        CROSS JOIN (SELECT role_id FROM banking.role WHERE role_code='CUSTOMER') r;
    INSERT INTO banking.customer(user_id,full_name_enc,phone_enc,transfer_sms_allowed)
        SELECT u.user_id,i.full_name,i.phone,i.high_limit FROM d5_input i JOIN banking.app_user u ON u.username=i.name;
    INSERT INTO banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4,available_balance,ledger_balance)
        SELECT c.customer_id,i.account_number,i.account_hash,i.last4,${common.openingBalance},${common.openingBalance}
        FROM d5_input i JOIN banking.app_user u ON u.username=i.name JOIN banking.customer c USING(user_id);
    INSERT INTO banking.limit_config(customer_id,per_transaction_limit,daily_limit,effective_from,status,version,
        created_by,approved_by,approved_at)
        SELECT c.customer_id,CASE WHEN i.high_limit THEN 20000000 ELSE 5000000 END,
        CASE WHEN i.high_limit THEN 50000000 ELSE 20000000 END,clock_timestamp(),'ACTIVE',1,m.user_id,a.user_id,clock_timestamp()
        FROM d5_input i JOIN banking.app_user u ON u.username=i.name JOIN banking.customer c USING(user_id)
        CROSS JOIN (SELECT user_id FROM banking.app_user WHERE username='qa-maker') m
        CROSS JOIN (SELECT user_id FROM banking.app_user WHERE username='qa-checker') a;
    INSERT INTO banking.session(user_id,session_token_hash,csrf_token_hash,idle_expires_at,absolute_expires_at)
        SELECT u.user_id,i.token_hash,i.csrf_hash,clock_timestamp()+interval '30 minutes',clock_timestamp()+interval '8 hours'
        FROM d5_input i JOIN banking.app_user u ON u.username=i.name;
    SELECT jsonb_agg(jsonb_build_object('accountId',a.account_id::text,'customerId',c.customer_id::text,
        'userId',u.user_id::text) ORDER BY i.name)
        FROM d5_input i JOIN banking.app_user u ON u.username=i.name JOIN banking.customer c USING(user_id)
        JOIN banking.account a USING(customer_id);
    COMMIT;`);
  const found = JSON.parse(rows);
  assert.equal(found.length, actors.length);
  return actors.map((actor, i) => ({ ...actor, ...found[i] }));
}
async function call(path, { actor, body, method = body === undefined ? "GET" : "POST", key, challenge,
  trace = randomUUID() } = {}) {
  const start = performance.now();
  try {
    const response = await fetch(api + path, {
      method, signal: AbortSignal.timeout(common.timeoutMs),
      headers: { "X-Correlation-ID": trace,
        ...(actor?.token ? { Cookie: "DB_SESSION=" + actor.token } : {}),
        ...(actor?.csrf && method !== "GET" ? { "X-CSRF-Token": actor.csrf } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(key ? { "Idempotency-Key": key } : {}),
        ...(challenge ? { "X-Step-Up-Challenge": challenge } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const value = await response.json();
    return { status: response.status, value, trace, ms: performance.now() - start,
      replayed: response.headers.get("Idempotent-Replayed") === "true",
      traceMatches: response.headers.get("X-Correlation-ID") === trace,
      cookie: response.headers.getSetCookie().find(header => header.startsWith("DB_SESSION=")) };
  } catch (error) {
    return { status: error.name === "TimeoutError" ? "timeout" : "transport_error", trace, ms: performance.now() - start };
  }
}
async function findOtp(phone, trace) {
  const response = await fetch(mailbox + phone, {
    headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN }, signal: AbortSignal.timeout(3000),
  });
  assert.equal(response.status, 200);
  const message = (await response.json()).find(row => row.type === "OTP" && row.correlationId === trace);
  assert(message?.otp, "Missing synthetic delivery");
  return message.otp;
}
async function loginAdmin() {
  const login = await call("/api/v1/auth/login", { body: { username: "qa-auditor", password: secrets.APP_QA_PASSWORD } });
  assert.equal(login.status, 202);
  const verified = await call("/api/v1/auth/otp/verify", { body: { challengeId: login.value.challenge.challengeId,
    otp: await findOtp("0900000024", login.trace) } });
  assert.equal(verified.status, 200);
  assert(verified.cookie);
  return verified.cookie.split(";")[0];
}
function transfer(body, actor, { key = randomUUID(), challenge } = {}) {
  return call("/api/v1/transfers", { actor, body, key, challenge });
}
function payload(actors, idx, amount = common.amount) {
  return { sourceAccountId: actors[idx].accountId, destination: { accountId: actors[(idx + 1) % actors.length].accountId },
    amount, currency: "VND" };
}
function summarize(rows) {
  const values = rows.map(row => row.ms).sort((a, b) => a - b);
  const percentile = p => values.length ? Math.round(values[Math.ceil(values.length * p) - 1] * 100) / 100 : null;
  return { requests: rows.length, passed: rows.filter(row => row.pass).length,
    codes: rows.reduce((map, row) => { map[row.status] = (map[row.status] ?? 0) + 1; return map; }, {}),
    p50Ms: percentile(.50), p95Ms: percentile(.95), p99Ms: percentile(.99) };
}
function fact(result, expected, extra, test = true) {
  return { status: result.status, code: result.value?.code, correlation: result.trace,
    reference: result.value?.reference, ms: Math.round(result.ms * 100) / 100, expected, ...extra,
    pass: result.status === expected && result.traceMatches && test };
}
async function schedule(total, rps, job) {
  const start = performance.now() + 200;
  const active = new Set();
  const rows = [];
  let maxActive = 0;
  for (let i = 0; i < total; i++) {
    const due = start + 1000 * i / rps;
    await delay(Math.max(0, due - performance.now()));
    const lateness = performance.now() - due;
    if (active.size >= common.maxInFlight) {
      rows.push({ index: i, status: "missed", pass: false, ms: 0, startDelayMs: Math.round(lateness) });
      continue;
    }
    const task = job(i).catch(() => ({ status: "dependency_error", pass: false, ms: 0 }))
      .then(row => rows.push({ index: i, startDelayMs: Math.round(lateness), ...row }));
    active.add(task);
    task.finally(() => active.delete(task));
    maxActive = Math.max(maxActive, active.size);
  }
  const dispatchedAt = performance.now();
  await Promise.all(active);
  return { rows: rows.sort((a, b) => a.index - b.index), maxActive,
    dispatchSpanMs: Math.round(dispatchedAt - start), durationMs: Math.round(performance.now() - start) };
}
function store(stage, samples) {
  writeFileSync(join(output, stage + ".jsonl.gz"), gzipSync(samples.map(item => JSON.stringify(item)).join("\n") + "\n"));
}
const sampleSql = `
  SELECT jsonb_build_object('lockWaiters',count(*) FILTER (WHERE wait_event_type='Lock'),
    'lockMaxObservedMs',round(coalesce(max(extract(epoch from (clock_timestamp()-query_start))*1000)
        FILTER (WHERE wait_event_type='Lock'),0)),
    'auditLockWaiters',count(*) FILTER (WHERE wait_event='advisory' AND query LIKE '%pg_advisory%'),
    'auditLockMaxObservedMs',round(coalesce(max(extract(epoch from (clock_timestamp()-query_start))*1000)
        FILTER (WHERE wait_event='advisory' AND query LIKE '%pg_advisory%'),0)),
    'pending',(SELECT count(*) FROM banking.transfer WHERE status='PENDING'),
    'pendingOldestMs',(SELECT round(extract(epoch from (clock_timestamp()-min(created_at)))*1000)
        FROM banking.transfer WHERE status='PENDING'),
    'outbox',(SELECT count(*) FROM banking.notification WHERE status IN ('PENDING','RETRYING')))
  FROM pg_stat_activity WHERE datname=current_database() AND usename='banking_app';`;
async function measure(cookie, samples, done) {
  while (!done()) {
    const started = new Date().toISOString();
    try {
      const [databaseMetrics, response] = await Promise.all([databaseAsync(sampleSql), fetch(api + "/actuator/prometheus",
        { headers: { Cookie: cookie }, signal: AbortSignal.timeout(3000) })]);
      assert.equal(response.status, 200);
      const hikari = Object.fromEntries((await response.text()).split("\n").filter(line => /^hikaricp_connections_(?:active|idle|pending|max)\{/.test(line))
        .map(line => line.match(/^([^{}]+)\{[^}]+\} ([\d.]+)$/)).filter(Boolean).map(match => [match[1], Number(match[2])]));
      assert(Object.hasOwn(hikari, "hikaricp_connections_active"));
      samples.push({ started, hikari, ...JSON.parse(databaseMetrics) });
    } catch (error) {
      samples.push({ started, error: error.name });
    }
    if (!done()) await delay(2000);
  }
}
async function target(actors, auditCookie) {
  const job = async i => {
    const idx = i % actors.length;
    const result = await transfer(payload(actors, idx), actors[idx]);
    return fact(result, 201, { group: "transfer-create", actor: idx + 1 },
      result.value?.status === "COMPLETED" && result.value?.correlationId === result.trace);
  };
  const warmup = await schedule(common.warmupCount, 10, job);
  report.stages.warmup = summarize(warmup.rows);
  store("warmup", warmup.rows);
  assert.equal(report.stages.warmup.passed, common.warmupCount);
  await delay(1500);
  const samples = [];
  let done = false;
  const monitor = measure(auditCookie, samples, () => done);
  let run;
  try {
    run = await schedule(common.rps * common.seconds, common.rps, job);
  } finally {
    done = true;
    await monitor;
    store("monitor", samples);
  }
  const { rows, ...profile } = run;
  store("requests", rows);
  report.stages.target = { ...summarize(rows), ...profile, requestedRps: common.rps,
    unexpectedRate: rows.filter(row => !row.pass).length / rows.length,
    maxStartDelayMs: Math.max(...rows.map(row => row.startDelayMs)),
    sampleCount: samples.length, sampleErrors: samples.filter(item => item.error).length,
    atEnd: JSON.parse(database(sampleSql)) };
  const stats = report.stages.target;
  assert.equal(stats.requests, common.rps * common.seconds);
  assert(!Object.hasOwn(stats.codes, "missed"));
  assert(stats.dispatchSpanMs >= common.seconds * 1000 - 200 && stats.dispatchSpanMs < common.seconds * 1000 + 1000);
  assert(stats.p95Ms <= 2000 && stats.p99Ms <= 5000 && stats.unexpectedRate < .01);
  assert(stats.sampleCount > stats.sampleErrors, "no monitoring data");
}
async function mixed(actors, auditCookie) {
  const warmupKeys = actors.map(() => randomUUID());
  const warmup = await schedule(actors.length, 10, async idx => {
    const result = await transfer(payload(actors, idx), actors[idx], { key: warmupKeys[idx] });
    return fact(result, 201, { group: "transfer-create", actor: idx + 1 }, result.value?.status === "COMPLETED");
  });
  store("warmup", warmup.rows);
  report.stages.warmup = summarize(warmup.rows);
  assert.equal(report.stages.warmup.passed, actors.length);
  const samples = [];
  let done = false;
  const monitor = measure(auditCookie, samples, () => done);
  const combined = [];
  const setup = [];
  const waveProfile = [];
  try {
    for (let wave = 0; wave < 2; wave++) {
      const prepared = [];
      for (let j = 0; j < 18; j += 3) {
        await Promise.all(Array.from({ length: 3 }, async (_, slot) => {
          const idx = (wave * 9 + j + slot) % 20;
          const actor = actors[idx];
          const key = randomUUID();
          const body = payload(actors, idx, "10000000.00");
          const issued = await transfer(body, actor, { key });
          setup.push(fact(issued, 428, { actor: idx + 1, group: "step-up-preparation" },
            issued.value?.code === "STEP_UP_REQUIRED" && issued.value?.challenge?.purpose === "TRANSFER_STEP_UP"));
          assert(setup.at(-1).pass, "step-up challenge must be issued before measured verify");
          const otp = await findOtp(actor.phone, issued.trace);
          prepared[j + slot] = { actor, key, body, challenge: issued.value.challenge.challengeId, otp, idx };
        }));
      }
      const loginRequests = [];
      const verification = [];
      const jobs = [];
      const queue = (group, expected, execute, oracle = () => true) => {
        jobs.push(async () => {
          try {
            const result = await execute();
            return fact(result, expected, { group, wave: wave + 1 }, oracle(result));
          } catch {
            return { group, wave: wave + 1, expected, status: "dependency_error", pass: false, ms: 0 };
          }
        });
      };
      for (let i = 0; i < 2; i++) {
        const actor = actors[40 + wave * 2 + i];
        queue("auth-session", 202, () => {
          const login = call("/api/v1/auth/login", { body: { username: actor.name, password: secrets.APP_QA_PASSWORD } });
          loginRequests[i] = login;
          return login;
        });
        queue("otp-step-up-verify", 200, async () => {
          const login = await loginRequests[i];
          assert.equal(login.status, 202);
          const otp = await findOtp(actor.phone, login.trace);
          return call("/api/v1/auth/otp/verify", { body: { challengeId: login.value.challenge.challengeId, otp } });
        });
      }
      for (let i = 0; i < 25; i++) {
        if (i < 8) {
          const actor = actors[50 + wave * 8 + i];
          queue("auth-session", 200, () => call("/api/v1/auth/session", { actor }),
            result => result.value?.user?.customerId === actor.customerId);
        }
        if (i < prepared.length) {
          const item = prepared[i];
          queue("otp-step-up-verify", 200, () => {
            const verified = call("/api/v1/auth/step-up/verify", { actor: item.actor,
              body: { challengeId: item.challenge, method: "OTP", otp: item.otp } });
            verification[i] = verified;
            return verified;
          });
          queue("transfer-create", 201, async () => {
            assert.equal((await verification[i]).status, 200);
            return transfer(item.body, item.actor, item);
          }, result => result.value?.status === "COMPLETED");
        }
        if (i < 12) {
          const idx = 80 + (wave * 12 + i) % 20;
          queue("transfer-create", 201, () => transfer(payload(actors, idx), actors[idx]),
            result => result.value?.status === "COMPLETED");
        }
        const actor = actors[i];
        if (i % 2 === 0) {
          queue("status-history", 200, () => call("/api/v1/transfers/" + warmup.rows[i].reference, { actor }),
            result => result.value?.status === "COMPLETED");
        } else {
          queue("status-history", 200, () => call("/api/v1/transactions?page=0&size=10", { actor }),
            result => Array.isArray(result.value?.items));
        }
        if (i < 10) {
          queue("account-balance", 200, () => call("/api/v1/accounts", { actor }),
            result => result.value?.items?.[0]?.accountId === actor.accountId
              && result.value?.items?.[0]?.accountNumberMasked?.endsWith(actor.number.slice(-4))
              && !JSON.stringify(result.value).includes(actor.number));
        }
      }
      queue("invalid-replay", 403, () => call("/api/v1/accounts/" + actors[82].accountId, { actor: actors[83] }),
        result => result.value?.code === "AUTH_FORBIDDEN");
      queue("invalid-replay", 400, () => transfer(payload(actors, 84, "0.00"), actors[84]),
        result => result.value?.code === "VALIDATION_ERROR");
      queue("invalid-replay", 404, () => call("/api/v1/transfers/TXN20261204ZZZZZZZZZZZZZZZZZZZZ", { actor: actors[85] }),
        result => result.value?.code === "TRANSFER_NOT_FOUND");
      for (const idx of [86, 87]) {
        queue("invalid-replay", 201, () => transfer(payload(actors, idx), actors[idx], { key: warmupKeys[idx] }),
          result => result.replayed && result.value?.reference === warmup.rows[idx].reference
            && result.value?.correlationId === warmup.rows[idx].correlation);
      }
      assert.equal(jobs.length, 100);
      const { rows, ...profile } = await schedule(jobs.length, common.rps, index => jobs[index]());
      combined.push(...rows);
      waveProfile.push(profile);
    }
  } finally {
    done = true;
    await monitor;
    store("monitor", samples);
    store("preparation", setup);
    store("requests", combined);
  }
  const groups = Object.fromEntries([...new Set(combined.map(row => row.group))]
    .map(group => [group, summarize(combined.filter(row => row.group === group))]));
  report.stages.mixed = { ...summarize(combined), groups, waveProfile,
    unexpectedRate: combined.filter(row => !row.pass).length / combined.length,
    sampleCount: samples.length, sampleErrors: samples.filter(item => item.error).length,
    atEnd: JSON.parse(database(sampleSql)) };
  assert.deepEqual(Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, value.requests])),
    { "auth-session": 20, "otp-step-up-verify": 40, "transfer-create": 60,
      "status-history": 50, "account-balance": 20, "invalid-replay": 10 });
  assert.equal(report.stages.mixed.passed, 200);
  assert(report.stages.mixed.sampleCount > report.stages.mixed.sampleErrors, "no monitoring data");
}

try {
  report.environment = JSON.parse(database(`SELECT jsonb_build_object(
      'version',current_setting('server_version'),'sharedBuffers',current_setting('shared_buffers'),
      'maxConnections',current_setting('max_connections'),'zone',current_setting('TimeZone'),
      'flyway',(SELECT max(version::integer) FROM banking.flyway_schema_history),
      'fraudRules',(SELECT jsonb_agg(jsonb_build_object('rule',rule_code,'version',version,'amount',threshold_amount,
         'frequency',threshold_count,'window',window_seconds,'autoBlock',auto_block) ORDER BY rule_code)
        FROM banking.fraud_rule_config WHERE effective_to IS NULL AND enabled));`));
  const actors = seed();
  const admin = await loginAdmin();
  if (mode === "mixed") await mixed(actors, admin);
  else await target(actors, admin);
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "load.json"), JSON.stringify(report, null, 2) + "\n");
}

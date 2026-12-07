import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";

const [state, output] = process.argv.slice(2);
assert(state && output);
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
assert.match(runtime.project, /^banking-qa-vp03-[0-9a-f]{8}$/);
const load = JSON.parse(readFileSync(join(output, "load.json")));
const report = { mode: load.mode, status: "FAIL", loadStatus: load.status };
const shell = (command, args, options = {}) => execFileSync(command, args, {
  encoding: "utf8", timeout: 60000, maxBuffer: 12 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"], ...options,
});
const sql = input => shell("docker", ["exec", "-i", runtime.project + "-postgres-1", "psql", "-qAtX",
  "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "digital_banking"], { input }).trim();
function readRows(name) {
  return gunzipSync(readFileSync(join(output, name + ".jsonl.gz"))).toString().trim().split("\n").filter(Boolean)
    .map(line => JSON.parse(line));
}
function fixtureRow(row, forceNoTransfer) {
  if (!row.correlation) return null;
  assert.match(row.correlation, /^[a-z0-9-]{36}$/);
  if (row.reference) assert.match(row.reference, /^TXN[0-9]{8}[A-Z0-9]{8,20}$/);
  return [row.correlation, !forceNoTransfer && row.group === "transfer-create", row.pass, row.reference ?? ""].join(",");
}
try {
  const requests = readRows("requests");
  const rows = [...readRows("warmup"), ...requests].map(row => fixtureRow(row, false));
  if (load.mode === "mixed") rows.push(...readRows("preparation").map(row => fixtureRow(row, true)));
  const contacts = rows.filter(Boolean);
  assert(contacts.length >= 100);
  const samples = readRows("monitor").filter(sample => !sample.error);
  const maximum = getValue => Math.max(0, ...samples.map(getValue));
  report.monitor = { samples: samples.length,
    maxPoolActive: maximum(sample => sample.hikari.hikaricp_connections_active),
    maxPoolPending: maximum(sample => sample.hikari.hikaricp_connections_pending),
    configuredPoolMax: maximum(sample => sample.hikari.hikaricp_connections_max),
    maxDatabaseLockWaiters: maximum(sample => sample.lockWaiters),
    maxObservedDatabaseLockMs: maximum(sample => sample.lockMaxObservedMs),
    maxObservedAuditLockMs: maximum(sample => sample.auditLockMaxObservedMs),
    maxAuditLockWaiters: maximum(sample => sample.auditLockWaiters),
    maxTransferPending: maximum(sample => sample.pending),
    oldestObservedPendingMs: maximum(sample => sample.pendingOldestMs ?? 0),
    maxQueuedOutbox: maximum(sample => sample.outbox) };
  if (load.mode === "target") {
    const windows = Array.from({ length: load.config.seconds }, () => 0);
    let outsideWindow = 0;
    for (const row of requests) {
      const second = Math.floor(Math.max(0, row.index * 1000 / load.config.rps + row.startDelayMs) / 1000);
      if (second < windows.length) windows[second]++;
      else outsideWindow++;
    }
    report.arrivals = { windows: windows.length, minPerSecond: Math.min(...windows), maxPerSecond: Math.max(...windows),
      outsideWindow, dispatchedInWindow: windows.reduce((total, n) => total + n, 0) };
    assert.equal(report.arrivals.dispatchedInWindow + outsideWindow, load.config.seconds * load.config.rps);
  }
  const drainDeadline = Date.now() + 45000;
  do {
    report.remainingOutbox = Number(sql("SELECT count(*) FROM banking.notification WHERE status IN ('PENDING','RETRYING');"));
    if (report.remainingOutbox === 0) break;
    await delay(2000);
  } while (Date.now() < drainDeadline);

  const query = readFileSync(new URL("./reconcile.sql", import.meta.url), "utf8");
  report.database = JSON.parse(sql("CREATE TEMP TABLE d5_http(trace text PRIMARY KEY, expects_transfer boolean, " +
    "is_success boolean, reference text);\nCOPY d5_http FROM stdin WITH (FORMAT CSV);\n" +
    contacts.join("\n") + "\n\\.\n" + query));
  const expanded = mkdtempSync(join(tmpdir(), "d5-audit-verify-"));
  try {
    shell("unzip", ["-q", join(state, "app.jar"), "BOOT-INF/classes/*", "BOOT-INF/lib/*", "-d", expanded]);
    const verifier = fileURLToPath(new URL("./AuditVerify.java", import.meta.url));
    report.chain = JSON.parse(shell("java", ["--class-path", join(expanded, "BOOT-INF/classes") + ":" +
      join(expanded, "BOOT-INF/lib/*"), verifier, state]).trim());
  } finally {
    rmSync(expanded, { recursive: true, force: true });
  }
  assert.equal(report.database.fixtureAccounts, 100);
  assert.equal(report.database.negativeBalance, 0);
  assert.equal(report.database.pending, 0);
  assert.equal(report.database.ledgerEntries, report.database.completed * 2);
  assert.equal(report.database.usageEffects, report.database.completed);
  assert(report.database.smsNotices > 0);
  assert.equal(report.remainingOutbox, 0);
  Object.entries(report.database).filter(([key]) => key.endsWith("Mismatch"))
    .forEach(([key, value]) => assert.equal(value, 0, key));
  assert.equal(report.database.unattributedTransfer, 0);
  assert.equal(report.chain.status, "PASS");
  assert.equal(load.status, "PASS");
  report.status = "PASS";
} finally {
  writeFileSync(join(output, "reconciliation.json"), JSON.stringify(report, null, 2) + "\n");
}

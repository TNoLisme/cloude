// Disposable local QA only: two FE controllers, one cookie jar, real v1 API.
// This is API/controller evidence, not a browser/Web Locks implementation test.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const frontend = new URL("../../../../../digitalbanking-frontend/", import.meta.url);
const backend = new URL("../../../../../digitalbanking-backend/", import.meta.url);
const require = createRequire(new URL("package.json", frontend));
const { build } = createRequire(require.resolve("vite/package.json"))("esbuild");
const base = "http://127.0.0.1:18090/api/v1";
const mailbox = "http://127.0.0.1:18091";
const env = Object.fromEntries(readFileSync(new URL(".env", backend), "utf8").split(/\r?\n/).filter((line) => /^[A-Z_]+=/.test(line)).map((line) => {
  const index = line.indexOf("="); return [line.slice(0, index), line.slice(index + 1)];
}));
const password = process.env.APP_QA_PASSWORD || env.APP_QA_PASSWORD;
const smsToken = process.env.QA_SMS_TOKEN || env.QA_SMS_TOKEN;
assert.ok(password && smsToken, "Local QA credentials required");
const bundle = await build({ entryPoints: [fileURLToPath(new URL("src/shared/auth/session.ts", frontend))], bundle: true, format: "esm", platform: "node", write: false, logLevel: "silent" });
const { createV1Session } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);

let tail = Promise.resolve();
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { locks: { request(_name, _options, action) {
  const result = tail.then(action); tail = result.then(() => {}, () => {}); return result;
} } } });
const cookies = new Map();
const steps = [];
let held;
let holdNextSession = false;
let holdRelease;
let signalHeld;
async function cookieFetch(input, init = {}) {
  const path = String(input).replace(/^\/api\/v1/, "");
  const headers = new Headers(init.headers);
  headers.set("Cookie", [...cookies].map(([key, value]) => `${key}=${value}`).join("; "));
  const response = await fetch(base + path, { ...init, headers });
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(";", 1)[0]; const split = pair.indexOf("=");
    if (cookie.includes("Max-Age=0") || !pair.slice(split + 1)) cookies.delete(pair.slice(0, split));
    else cookies.set(pair.slice(0, split), pair.slice(split + 1));
  }
  steps.push({ path, method: init.method || "GET", status: response.status, correlationId: response.headers.get("X-Correlation-ID") });
  if (holdNextSession && path === "/auth/session") {
    holdNextSession = false; signalHeld(); await held;
  }
  return response;
}
const subscribers = [new Set(), new Set()];
const sync = (index) => ({ publish() { for (const listener of subscribers[1 - index]) listener(); }, subscribe(listener) { subscribers[index].add(listener); return () => subscribers[index].delete(listener); }, close() { subscribers[index].clear(); } });
const tabs = [0, 1].map((index) => createV1Session({ baseUrl: "/api/v1", fetch: cookieFetch, sync: sync(index), onSessionCleared() {} }));
const checks = [];
let phase = "login";
async function login() {
  const result = await tabs[0].login({ username: "qa-sender", password });
  assert.equal(result.kind, "challenge", "QA password login must require OTP");
  const correlation = result.data.correlationId;
  let otp;
  for (let attempt = 0; attempt < 20 && !otp; attempt++) {
    const response = await fetch(mailbox + "/messages?destination=0900000011", { headers: { "X-QA-SMS-Token": smsToken } });
    assert.equal(response.status, 200, "QA mailbox must be available");
    const item = (await response.json()).find((entry) => entry.type === "OTP" && entry.correlationId === correlation);
    otp = item && (Array.isArray(item.otp) ? item.otp.join("") : item.otp);
    if (!otp) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.ok(otp, "QA mailbox OTP must arrive");
  await tabs[0].verifyOtp({ challengeId: result.data.challenge.challengeId, otp });
  otp = undefined;
}
let passed = false;
let failure;
try {
  await login();
  phase = "stale-tab reproduction";
  const originalToken = tabs[0].getSnapshot().auth.session.csrfToken;
  await tabs[1].bootstrap();
  assert.ok(originalToken !== tabs[1].getSnapshot().auth.session.csrfToken, "QA must rotate CSRF across controllers");
  const stale = await cookieFetch("/api/v1/auth/logout", { method: "POST", headers: { "X-CSRF-Token": originalToken } });
  assert.equal(stale.status, 403, "Stale CSRF logout should reproduce the audit failure");
  assert.equal((await cookieFetch("/api/v1/auth/session")).status, 200, "Stale logout must leave the server session active");
  checks.push("Baseline reproduced: stale CSRF POST 403; session remains 200");
  phase = "fixed stale-tab logout";
  assert.equal((await tabs[0].logout()).serverConfirmed, true, "Fixed controller must confirm logout");
  assert.ok(tabs.every((tab) => tab.getSnapshot().auth === null), "Both controllers must clear local authentication");
  assert.equal((await cookieFetch("/api/v1/auth/session")).status, 401, "Revoked server session must be 401");
  checks.push("Fixed stale controller: fresh GET -> POST 204, both cleared, server GET 401");

  phase = "concurrent bootstrap and duplicate logout";
  await login();
  const heldReady = new Promise((resolve) => { signalHeld = resolve; });
  held = new Promise((resolve) => { holdRelease = resolve; });
  holdNextSession = true;
  const bootstrap = tabs[1].bootstrap();
  await heldReady;
  const beforeLogout = steps.length;
  const first = tabs[0].logout(); const duplicate = tabs[0].logout();
  assert.equal(first, duplicate, "Duplicate logout must share the in-flight result");
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(steps.length, beforeLogout, "Logout must wait for the peer session request to complete");
  holdRelease();
  await bootstrap;
  assert.equal((await first).serverConfirmed, true, "Concurrent logout must succeed");
  const slice = steps.slice(beforeLogout);
  assert.equal(slice.filter((step) => step.path === "/auth/logout").length, 1, "Only one logout POST is allowed");
  assert.ok(tabs.every((tab) => tab.getSnapshot().auth === null), "Concurrent logout must clear both controllers");
  assert.equal((await cookieFetch("/api/v1/auth/session")).status, 401, "Concurrent logout must revoke server session");
  checks.push("Concurrent bootstrap serialized; duplicate logout one POST 204; both cleared; server 401");
  passed = true;
} catch (error) {
  failure = { phase, name: error.name, message: error.message };
} finally {
  holdRelease?.();
  tabs.forEach((tab) => tab.dispose());
  // Remove only the disposable session issued by this script, if a failure left it active.
  if (cookies.has("DB_SESSION")) {
    try {
      const response = await cookieFetch("/api/v1/auth/session");
      if (response.status === 200) {
        const auth = await response.json();
        if (auth.user?.userId) await cookieFetch("/api/v1/auth/logout", { method: "POST", headers: { "X-CSRF-Token": auth.session.csrfToken } });
      }
    } catch { checks.push("Cleanup could not confirm server revocation"); }
  }
  cookies.clear();
  const report = { time: new Date().toISOString(), level: "Real API and two FE controllers; shared cookie jar and emulated lock/signal; not browser E2E", base, actor: "qa-sender (synthetic)", passed, checks, failure, steps };
  writeFileSync(new URL("qa-api.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify({ passed, checks, failure, requests: steps.length }) + "\n");
  if (!passed) process.exitCode = 1;
}

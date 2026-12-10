import { isDeepStrictEqual } from "node:util";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";

const [mode, state, output] = process.argv.slice(2);
assert(["before", "after"].includes(mode) && state && output);
const root = new URL("../../../../..", import.meta.url);
const require = createRequire(new URL("digitalbanking-frontend/package.json", root));
const yaml = require("js-yaml");
const definition = readFileSync(new URL("digitalbanking-docs/openapi/digital-banking-v1.yaml", root));
const contract = yaml.load(definition);
const { secrets } = JSON.parse(readFileSync(join(state, "config.json")));
const runtime = JSON.parse(readFileSync(join(state, "runtime.json")));
assert.match(runtime.project, /^banking-qa-vp03-[0-9a-f]{8}$/);
const report = { mode, runtime, status: "FAIL", http: [], contractSha256: digest(definition) };
const api = "http://127.0.0.1:18190";
const prefix = "/api/v1";
const problemSchema = contract.components.schemas.Problem;
const tracePattern = /^[A-Za-z0-9._:-]{1,64}$/;

function digest(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}
async function http(path, { headers, body, method = body === undefined ? "GET" : "POST" } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(path, api);
    const payload = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
    const req = request(target, {
      method,
      headers: { ...headers, ...(payload ? { "Content-Type": "application/json", "Content-Length": payload.length } : {}) },
      timeout: 10000,
    }, res => {
      const parts = [];
      res.on("data", chunk => parts.push(chunk));
      res.on("end", () => {
        const bytes = Buffer.concat(parts);
        resolve({ status: res.statusCode, headers: res.headersDistinct, bytes, json: () => JSON.parse(bytes) });
      });
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("QA HTTP timeout")));
    req.on("error", reject);
    req.end(payload);
  });
}
function operations(spec, base) {
  return new Map(Object.entries(spec.paths).flatMap(([path, methods]) =>
    Object.entries(methods).filter(([method]) => ["get", "post", "put", "patch", "delete"].includes(method))
      .map(([method, operation]) => [method.toUpperCase() + " " + base + path, operation])));
}
function describe(observed) {
  const expected = operations(contract, prefix);
  const normalize = route => route.replace(/\{[^/{}]+\}/g, "{}");
  const byShape = new Map([...observed].map(([route, operation]) => [normalize(route), { route, operation }]));
  assert.equal(byShape.size, observed.size, "ambiguous route templates");
  const shapes = new Set([...expected.keys()].map(normalize));
  const diff = { routeCount: observed.size, expected: expected.size, missing: [], extra: [], pathParameters: [],
    operationIds: [], responses: [] };
  for (const [key, operation] of expected) {
    const found = byShape.get(normalize(key));
    if (!found) {
      diff.missing.push(key);
      continue;
    }
    const generated = found.operation;
    if (found.route !== key) diff.pathParameters.push({ expected: key, actual: found.route });
    if (generated.operationId !== operation.operationId) {
      diff.operationIds.push({ route: key, declared: operation.operationId, generated: generated.operationId });
    }
    const declared = Object.keys(operation.responses).sort();
    const actual = Object.keys(generated.responses ?? {}).sort();
    if (JSON.stringify(declared) !== JSON.stringify(actual)) diff.responses.push({ route: key, declared, generated: actual });
  }
  diff.extra = [...observed.keys()].filter(key => !shapes.has(normalize(key)));
  return diff;
}
function actor() {
  let session;
  let csrf;
  return async (path, body, extra = {}, corr = randomUUID()) => {
    const res = await http(prefix + path, { body, headers: { "X-Correlation-ID": corr,
      ...(session ? { Cookie: session } : {}), ...(csrf ? { "X-CSRF-Token": csrf } : {}), ...extra } });
    const cookie = res.headers["set-cookie"]?.find(value => value.startsWith("DB_SESSION="));
    if (cookie) session = cookie.split(";")[0];
    const value = res.headers["content-type"]?.some(type => /^application\/(?:problem\+)?json\b/.test(type))
      ? res.json() : {};
    if (value.session?.csrfToken) csrf = value.session.csrfToken;
    return { ...res, body: value, corr };
  };
}
async function login(username, phone) {
  const call = actor();
  const challenge = await call("/auth/login", { username, password: secrets.APP_QA_PASSWORD });
  assert.equal(challenge.status, 202);
  if (mode === "after" && username === "qa-sender") {
    const corr = randomUUID();
    const cooldown = await http(prefix + "/auth/challenges/" + challenge.body.challenge.challengeId + "/resend", {
      method: "POST", headers: { "X-Correlation-ID": corr },
    });
    record("OTP resend cooldown", { ...cooldown, body: cooldown.json(), corr }, 429, "RATE_LIMITED");
    assert.equal(cooldown.headers["retry-after"].length, 1);
    const retryAfter = Number(cooldown.headers["retry-after"][0]);
    assert(retryAfter > 0 && retryAfter <= 60);
  }
  const response = await fetch("http://127.0.0.1:18191/messages?destination=" + phone, {
    headers: { "X-QA-SMS-Token": secrets.QA_SMS_TOKEN }, signal: AbortSignal.timeout(3000),
  });
  assert.equal(response.status, 200);
  const message = (await response.json()).find(item => item.type === "OTP" && item.correlationId === challenge.corr);
  assert(message?.otp);
  assert.equal((await call("/auth/otp/verify", { challengeId: challenge.body.challenge.challengeId, otp: message.otp })).status, 200);
  assert.equal((await call("/auth/session")).status, 200);
  return call;
}
function record(label, response, status, code) {
  assert.equal(response.status, status, label);
  const headers = response.headers["x-correlation-id"];
  assert(headers?.length && headers.every(value => value === response.corr && tracePattern.test(value)));
  if (mode === "after") assert.deepEqual(headers, [response.corr], label);
  if (code) {
    assert.equal(response.body.code, code);
    assert.equal(response.body.status, status);
    assert.equal(response.body.correlationId, response.corr);
    assert.match(response.headers["content-type"][0], /^application\/problem\+json/);
    assert(problemSchema.required.every(key => Object.hasOwn(response.body, key)));
    assert(!/SQLException|SELECT |stackTrace|jdbc:postgresql|password|\b09000000\d{2}\b/.test(response.bytes.toString()));
  }
  report.http.push({ label, status, code, traceHeaders: headers, bodyTrace: response.body.correlationId,
    requestId: response.headers["x-request-id"]?.[0], replayed: response.headers["idempotent-replayed"]?.[0],
    retryAfter: response.headers["retry-after"]?.[0] });
}
try {
  const published = await http("/v3/api-docs");
  assert.equal(published.status, 200);
  const runtimeDoc = published.json();
  const generatedDoc = mode === "after" ? (await http("/v3/runtime-api-docs")).json() : runtimeDoc;
  report.generated = { version: generatedDoc.info.version, diff: describe(operations(generatedDoc, "")) };
  assert.deepEqual(report.generated.diff.missing, []);
  assert.deepEqual(report.generated.diff.extra, []);
  report.published = { version: runtimeDoc.info.version, openapi: runtimeDoc.openapi,
    diff: describe(operations(runtimeDoc, mode === "after" ? prefix : "")) };
  if (mode === "after") {
    assert(isDeepStrictEqual(runtimeDoc, contract), "Published JSON must match the canonical YAML contract");
    assert.equal(runtimeDoc.servers[0].url, prefix);
    const yamlResponse = await http("/v3/api-docs.yaml");
    assert.equal(yamlResponse.status, 200);
    // Git normalizes text to LF. A JAR built from a Windows checkout can retain CRLF.
    const normalizedYaml = Buffer.from(yamlResponse.bytes.toString("utf8").replaceAll("\r\n", "\n"));
    const normalizedDefinition = Buffer.from(definition.toString("utf8").replaceAll("\r\n", "\n"));
    assert(normalizedYaml.equals(normalizedDefinition), "Published YAML content must match canonical contract");
    report.published.yamlCanonicalSha256 = digest(normalizedYaml);
    report.published.yamlLineEndings = yamlResponse.bytes.includes(Buffer.from("\r\n")) ? "CRLF" : "LF";
    const config = await http("/v3/runtime-api-docs/swagger-config");
    assert.equal(config.status, 200);
    assert.equal(config.json().url, "/v3/api-docs");
    assert.equal((await http("/swagger-ui/index.html")).status, 200);
    report.published.yamlSha256 = digest(yamlResponse.bytes);
    report.published.swaggerUrl = config.json().url;
    report.published.defaultServer = runtimeDoc.servers[0].url;
  }
  const customer = await login("qa-sender", "0900000011");
  const receiver = await login("qa-receiver", "0900000012");
  const source = (await customer("/accounts")).body.items[0].accountId;
  const destination = (await receiver("/accounts")).body.items[0].accountId;
  record("limits customer account", await customer("/limits?accountId=" + source), 200);
  record("limits other account", await customer("/limits?accountId=" + destination), 403, "AUTH_FORBIDDEN");
  record("limits nonexistent account", await customer("/limits?accountId=9000000000000999"), 404, "ACCOUNT_NOT_FOUND");
  record("account nonexistent", await customer("/accounts/9000000000000999"), 404, "ACCOUNT_NOT_FOUND");
  record("security chain denies audit", await customer("/audit"), 403, "AUTH_FORBIDDEN");
  record("invalid account ID", await customer("/limits?accountId=invalid"), 400, "VALIDATION_ERROR");
  const unauthenticated = await actor()("/limits");
  record("no session", unauthenticated, 401, "AUTH_SESSION_EXPIRED");
  assert(unauthenticated.headers["www-authenticate"]?.length === 1);
  const transfer = { sourceAccountId: source, destination: { accountId: destination }, amount: "2000.01", currency: "VND" };
  const headers = { "Idempotency-Key": randomUUID() };
  const original = await customer("/transfers", transfer, headers);
  const replay = await customer("/transfers", transfer, headers);
  record("transfer original", original, 201);
  record("transfer replay", replay, 201);
  assert.notEqual(replay.corr, original.corr);
  assert.equal(original.body.correlationId, original.corr);
  assert.deepEqual(replay.bytes, original.bytes);
  assert.deepEqual(replay.headers["idempotent-replayed"], ["true"]);

  if (mode === "after") {
    const auditor = await login("qa-auditor", "0900000024");
    const exportResult = await auditor("/audit/export?format=CSV&correlationId=" + original.corr);
    record("audit CSV attachment", exportResult, 200);
    const contentType = exportResult.headers["content-type"]?.[0];
    const attachment = exportResult.headers["content-disposition"]?.[0];
    assert.match(contentType, /^text\/csv\b/);
    assert.match(attachment, /^attachment;.*\.csv\b/);
    assert.deepEqual(Object.keys(contract.paths["/audit/export"].get.responses["200"].headers).sort(),
      ["Content-Disposition", "X-Correlation-ID"]);
    assert(!Object.keys(exportResult.headers).some(name => name.startsWith("x-audit-")));
    report.auditExport = { contentType, attachment, sha256: digest(exportResult.bytes) };
  }

  const logs = execFileSync("docker", ["logs", runtime.project + "-backend-1"], { encoding: "utf8" });
  const access = logs.split("\n").flatMap(line => {
    if (!line.startsWith("{")) return [];
    const value = JSON.parse(line);
    return value.event === "HTTP_REQUEST_COMPLETED" ? [value] : [];
  });
  for (const row of report.http) {
    const matched = access.filter(event => event.request_id === row.requestId && event.correlation_id === row.traceHeaders[0]);
    assert.equal(matched.length, 1, row.label);
    row.logTrace = matched[0].correlation_id;
  }
  report.status = "PASS";
} finally {
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
}

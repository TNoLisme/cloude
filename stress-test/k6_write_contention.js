import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

const baseUrl = (__ENV.BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
const cookie = __ENV.SESSION_COOKIE || '';
const csrf = __ENV.CSRF_TOKEN || '';
const source = __ENV.SOURCE_ACCOUNT_ID || '';
const destination = __ENV.DESTINATION_ACCOUNT_ID || '';
const amount = __ENV.AMOUNT || '0.01';
const remoteOk = __ENV.ALLOW_REMOTE_TARGET === '1';
const enabled = __ENV.ENABLE_WRITE_TESTS === '1';
if (!loopback(baseUrl) && !remoteOk) throw new Error('Non-loopback target refused; set ALLOW_REMOTE_TARGET=1 only for an isolated authorized environment.');
const counters = {
  'write_2xx': new Counter('write_2xx'), 'write_409': new Counter('write_409'),
  'write_428': new Counter('write_428'), 'write_429': new Counter('write_429'),
  'write_3xx': new Counter('write_3xx'), 'write_4xx': new Counter('write_4xx'),
  'write_5xx': new Counter('write_5xx'), 'write_other': new Counter('write_other'),
};
const replayMismatch = new Counter('write_replay_mismatch');
const conflictMismatch = new Counter('write_conflict_mismatch');
function loopback(url) {
  try { return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(url).hostname); }
  catch (_) { return false; }
}
if (!enabled) throw new Error('POST tests can move money. Set ENABLE_WRITE_TESTS=1 only for an isolated synthetic-data environment.');
if (!cookie || cookie.includes('DB_SESSION=') || /[;\s]/.test(cookie) || !csrf || /[\r\n]/.test(csrf)) throw new Error('SESSION_COOKIE must be a cookie value and CSRF_TOKEN must be set.');
const validAccountId = (value) => /^[1-9][0-9]{0,18}$/.test(value) && (value.length < 19 || value <= '9223372036854775807');
if (!validAccountId(source) || !validAccountId(destination)) throw new Error('SOURCE_ACCOUNT_ID and DESTINATION_ACCOUNT_ID must be positive BIGINT IDs.');
if (source === destination) throw new Error('SOURCE_ACCOUNT_ID and DESTINATION_ACCOUNT_ID must differ.');

const body = (value, description = 'synthetic stress-test fixture') => JSON.stringify({ sourceAccountId: source, destination: { accountId: destination }, amount: value, currency: 'VND', description });
const commonKey = (kind) => `stress:${kind}:${__VU}:${__ITER}:${Date.now()}`;
export const options = {
  scenarios: {
    same_key_replay: { executor: 'per-vu-iterations', exec: 'replay', vus: 1, iterations: 1, maxDuration: '15s' },
    same_key_conflict: { executor: 'per-vu-iterations', exec: 'conflict', startTime: '15s', vus: 1, iterations: 1, maxDuration: '15s' },
    source_contention: { executor: 'constant-arrival-rate', exec: 'contend', startTime: '30s', rate: 1, timeUnit: '1s', duration: '30s', preAllocatedVUs: 1, maxVUs: 1 },
  },
};
function send(payload, key, label) {
  const response = http.post(`${baseUrl}/api/v1/transfers`, payload, { headers: {
    'Content-Type': 'application/json', Accept: 'application/json', Cookie: `DB_SESSION=${cookie}`,
    'X-CSRF-Token': csrf, 'Idempotency-Key': key,
  }, tags: { case: label } });
  countResponse(response);
  return response;
}
function countResponse(response) {
  if (response.status >= 200 && response.status < 300) counters.write_2xx.add(1);
  else if (response.status >= 300 && response.status < 400) counters.write_3xx.add(1);
  else if (response.status === 409) counters.write_409.add(1);
  else if (response.status === 428) counters.write_428.add(1);
  else if (response.status === 429) counters.write_429.add(1);
  else if (response.status >= 400 && response.status < 500) counters.write_4xx.add(1);
  else if (response.status >= 500 && response.status < 600) counters.write_5xx.add(1);
  else counters.write_other.add(1);
}
export function replay() {
  const key = commonKey('replay');
  const payload = body(amount);
  const first = send(payload, key, 'same-key-same-payload-first');
  const second = send(payload, key, 'same-key-same-payload-replay');
  const firstBody = safeJson(first);
  const secondBody = safeJson(second);
  const terminal = first.status === 201 || first.status === 422;
  const replayed = (second.headers['Idempotent-Replayed'] || second.headers['idempotent-replayed']) === 'true';
  const sameBody = JSON.stringify(firstBody) === JSON.stringify(secondBody);
  const ok = check(second, { 'same key replay returned original terminal response': () => terminal && second.status === first.status && replayed && sameBody });
  if (!ok) replayMismatch.add(1);
}
export function conflict() {
  const key = commonKey('conflict');
  const first = send(body(amount), key, 'same-key-different-payload-first');
  if (first.status !== 201 && first.status !== 422) {
    conflictMismatch.add(1);
    return;
  }
  const second = send(body(amount, 'different synthetic stress-test fixture'), key, 'same-key-different-payload');
  const ok = check(second, { 'same key with different payload returns 409': (r) => r.status === 409 });
  if (!ok) conflictMismatch.add(1);
}
function safeJson(response) {
  try { return response.json(); } catch (_) { return null; }
}
export function contend() {
  const requests = Array.from({ length: 4 }, (_, index) => ({
    method: 'POST', url: `${baseUrl}/api/v1/transfers`, body: body(amount),
    params: { headers: { 'Content-Type': 'application/json', Accept: 'application/json', Cookie: `DB_SESSION=${cookie}`, 'X-CSRF-Token': csrf, 'Idempotency-Key': commonKey(`contend-${index}`) }, tags: { case: 'same-source-account-contention' } },
  }));
  const responses = http.batch(requests);
  for (const response of responses) countResponse(response);
}
export function handleSummary(data) {
  return { 'stress-test/raw/k6_write_summary.json': JSON.stringify(data, null, 2) };
}

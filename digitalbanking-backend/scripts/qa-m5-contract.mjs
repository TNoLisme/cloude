/** Disposable loopback QA only. Never prints passwords, OTPs, cookies or payloads. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const env = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/).filter(Boolean).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)]; }));
const base = 'http://127.0.0.1:18088/api/v1';
const sms = 'http://127.0.0.1:18089';
const phone = '0900000011';
let cookie = '', csrf = '';
async function req(path, status, body, extra = {}) {
  const response = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), 'X-Correlation-ID': randomUUID(), ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000) });
  for (const value of response.headers.getSetCookie()) if (value.startsWith('DB_SESSION=')) cookie = value.split(';')[0];
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  assert.equal(response.status, status, `${path}: expected ${status}, got ${response.status} ${data?.code ?? ''}`);
  return { data, headers: response.headers };
}
async function otp() {
  const response = await fetch(sms + '/messages?destination=' + phone, { headers: { 'X-QA-SMS-Token': env.QA_SMS_TOKEN }, signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, 200);
  return (await response.json()).find(m => m.type === 'OTP').otp;
}
const login = await req('/auth/login', 202, { username: 'qa-sender', password: env.APP_QA_PASSWORD, deviceFingerprint: randomUUID() });
await req('/auth/otp/verify', 200, { challengeId: login.data.challenge.challengeId, otp: await otp() });
const session = await req('/auth/session', 200); csrf = session.data.session.csrfToken;
assert(cookie.startsWith('DB_SESSION='));
const accounts = await req('/accounts', 200);
const source = accounts.data.items[0];
await req('/limits?accountId=' + source.accountId, 200);
const recipient = await req('/transfer-recipients/resolve', 200, { accountNumber: '000000000012' });
assert(recipient.data.recipientName && recipient.data.accountNumberLast4 === '0012');
const payload = { sourceAccountId: source.accountId, destination: { accountNumber: '000000000012' }, amount: '2000.00', currency: 'VND', description: 'M5 disposable QA' };
const key = randomUUID();
const created = await req('/transfers', 201, payload, { 'Idempotency-Key': key });
assert.equal(created.data.status, 'COMPLETED');
const replay = await req('/transfers', 201, payload, { 'Idempotency-Key': key });
assert.deepEqual(replay.data, created.data); assert.equal(replay.headers.get('Idempotent-Replayed'), 'true');
assert.notEqual(replay.headers.get('X-Correlation-ID'), created.headers.get('X-Correlation-ID'));
await req('/transfers', 409, { ...payload, amount: '2001.00' }, { 'Idempotency-Key': key });
const read = await req('/transfers/' + created.data.reference, 200); assert.equal(read.data.status, 'COMPLETED');
const bigKey = randomUUID(); const big = { ...payload, amount: '10000000.00' };
const challenge = await req('/transfers', 428, big, { 'Idempotency-Key': bigKey });
assert.equal(challenge.data.challenge.purpose, 'TRANSFER_STEP_UP');
const code = await otp();
const wrong = code[0] === '0' ? '1' + code.slice(1) : '0' + code.slice(1);
await req('/auth/step-up/verify', 401, { challengeId: challenge.data.challenge.challengeId, method: 'OTP', otp: wrong });
await req('/auth/step-up/verify', 200, { challengeId: challenge.data.challenge.challengeId, method: 'OTP', otp: code });
const bigCreated = await req('/transfers', 201, big, { 'Idempotency-Key': bigKey });
const bigReplay = await req('/transfers', 201, big, { 'Idempotency-Key': bigKey });
assert.deepEqual(bigReplay.data, bigCreated.data); assert.equal(bigReplay.headers.get('Idempotent-Replayed'), 'true');
await req('/auth/logout', 204, {});
console.log('PASS M5 live API: DB_SESSION login/session/CSRF, recipient, limits, 201/exact replay/current correlation, changed-body 409, reference GET, 428/wrong OTP/correct OTP/same-key 201 replay, logout. Terminal 422 and ledger invariant proof belong to PostgreSQL integration tests, not this HTTP script.');

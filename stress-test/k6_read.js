import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';

const baseUrl = (__ENV.BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
const cookie = __ENV.SESSION_COOKIE || '';
if (!cookie || cookie.includes('DB_SESSION=') || /[;\s]/.test(cookie)) throw new Error('SESSION_COOKIE must contain only the isolated DB_SESSION cookie value.');
const scale = Number(__ENV.DURATION_SCALE || '1');
const remoteOk = __ENV.ALLOW_REMOTE_TARGET === '1';
const failedChecks = new Rate('read_check_failed');
const readStatus = {
  read_http_2xx: new Counter('read_http_2xx'),
  read_http_3xx: new Counter('read_http_3xx'),
  read_http_4xx: new Counter('read_http_4xx'),
  read_http_409: new Counter('read_http_409'),
  read_http_5xx: new Counter('read_http_5xx'),
  read_http_other: new Counter('read_http_other'),
};

function isLoopback(url) {
  try {
    const host = new URL(url).hostname;
    return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host);
  } catch (_) { return false; }
}
if (!Number.isFinite(scale) || scale <= 0 || scale > 10) {
  throw new Error('DURATION_SCALE must be in (0, 10]; maximum run is 10 minutes.');
}
if (!isLoopback(baseUrl) && !remoteOk) {
  throw new Error('Non-loopback target refused; set ALLOW_REMOTE_TARGET=1 only for an isolated authorized environment.');
}
const stages = [
  { target: 4, duration: `${12 * scale}s` },
  { target: 8, duration: `${12 * scale}s` },
  { target: 12, duration: `${12 * scale}s` },
  { target: 16, duration: `${12 * scale}s` },
  { target: 20, duration: `${12 * scale}s` },
];
export const options = {
  scenarios: { read_load: { executor: 'ramping-arrival-rate', startRate: 1, timeUnit: '1s', stages, preAllocatedVUs: 8, maxVUs: 24 } },
  thresholds: { read_check_failed: ['rate<0.01'] },
};

const endpoints = ['/api/v1/accounts', '/api/v1/transactions', '/api/v1/customers/me'];
export default function () {
  const path = endpoints[(__ITER + __VU) % endpoints.length];
  const headers = { Accept: 'application/json' };
  if (cookie) headers.Cookie = `DB_SESSION=${cookie}`;
  const response = http.get(`${baseUrl}${path}`, { headers, tags: { endpoint: path } });
  if (response.status >= 200 && response.status < 300) readStatus.read_http_2xx.add(1);
  else if (response.status >= 300 && response.status < 400) readStatus.read_http_3xx.add(1);
  else if (response.status === 409) readStatus.read_http_409.add(1);
  else if (response.status >= 400 && response.status < 500) readStatus.read_http_4xx.add(1);
  else if (response.status >= 500 && response.status < 600) readStatus.read_http_5xx.add(1);
  else readStatus.read_http_other.add(1);
  const ok = check(response, { 'GET returned 2xx': (r) => r.status >= 200 && r.status < 300 });
  failedChecks.add(!ok, { endpoint: path });
  sleep(0.1);
}

export function handleSummary(data) {
  return { 'stress-test/raw/k6_read_summary.json': JSON.stringify(data, null, 2) };
}

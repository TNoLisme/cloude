import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

export const options = {
  stages: [
    { duration: '12s', target: 4 },
    { duration: '12s', target: 8 },
    { duration: '12s', target: 12 },
    { duration: '12s', target: 16 },
    { duration: '12s', target: 0 },
  ],
};

const BASE = __ENV.BASE_URL;
const COOKIES = (__ENV.SESSION_COOKIES || '')
  .split(',')
  .map((c) => c.trim())
  .filter(Boolean);

const ENDPOINTS = [
  '/api/v1/accounts',
  '/api/v1/transactions?page=0&size=20',
  '/api/v1/customers/me',
];

const readStatus = {
  read_http_2xx: new Counter('read_http_2xx'),
  read_http_3xx: new Counter('read_http_3xx'),
  read_http_4xx: new Counter('read_http_4xx'),
  read_http_409: new Counter('read_http_409'),
  read_http_5xx: new Counter('read_http_5xx'),
  read_http_other: new Counter('read_http_other'),
};

export default function () {
  const cookie = COOKIES[(__VU + __ITER) % COOKIES.length];
  const path = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
  const res = http.get(`${BASE}${path}`, {
    headers: {
      Cookie: `DB_SESSION=${cookie}`,
      Accept: 'application/json',
    },
  });
  if (res.status >= 200 && res.status < 300) readStatus.read_http_2xx.add(1);
  else if (res.status >= 300 && res.status < 400) readStatus.read_http_3xx.add(1);
  else if (res.status === 409) readStatus.read_http_409.add(1);
  else if (res.status >= 400 && res.status < 500) readStatus.read_http_4xx.add(1);
  else if (res.status >= 500 && res.status < 600) readStatus.read_http_5xx.add(1);
  else readStatus.read_http_other.add(1);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(0.2);
}

export function handleSummary(data) {
  return { 'stress-test/raw/k6_read_summary.json': JSON.stringify(data, null, 2) };
}
